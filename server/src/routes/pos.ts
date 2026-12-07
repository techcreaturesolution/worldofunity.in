import { Router } from 'express';
import { z } from 'zod';
import { canUseLocation, requirePerm } from '../middleware/auth.js';
import { PERMISSIONS } from '../models/constants.js';
import { Coupon } from '../models/Coupon.js';
import { Inventory } from '../models/Inventory.js';
import { Location } from '../models/Location.js';
import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { getSettings } from '../models/Settings.js';
import { User } from '../models/User.js';
import { audit } from '../services/audit.js';
import { completeReturn, nextOrderNumber, refundOrder } from '../services/orders.js';
import { buildQuote } from '../services/pricing.js';
import { takeStock } from '../services/stock.js';
import { HttpError } from '../utils/httpError.js';
import { escapeRegex, istDayRange, round2 } from '../utils/money.js';

const r = Router();
r.use(requirePerm(PERMISSIONS.POS));

async function storeFor(req: Parameters<typeof canUseLocation>[0], id: string) {
  if (!canUseLocation(req, id)) throw new HttpError(403, 'You are not assigned to this store');
  const loc = await Location.findOne({ _id: id, isActive: true });
  if (!loc) throw new HttpError(404, 'Store not found');
  return loc;
}

/** Barcode / SKU exact match first, then name search. */
r.get('/products', async (req, res) => {
  const q = z.object({ location: z.string(), q: z.string().trim().min(1).max(60) }).parse(req.query);
  const loc = await storeFor(req, q.location);
  const code = q.q.toUpperCase();
  let products = await Product.find({ isActive: true, $or: [{ 'variants.sku': code }, { 'variants.barcode': q.q }] }).limit(5).lean();
  const exact = products.length > 0;
  if (!exact) products = await Product.find({ isActive: true, name: new RegExp(escapeRegex(q.q), 'i') }).limit(20).lean();
  const stock = await Inventory.find({ location: loc._id, sku: { $in: products.flatMap((p) => p.variants.map((v) => v.sku)) } }).lean();
  const qty = new Map(stock.map((s) => [s.sku, s.qty]));
  const items = products.flatMap((p) =>
    p.variants
      .filter((v) => v.isActive && (!exact || v.sku === code || v.barcode === q.q))
      .map((v) => ({ product: p._id, name: p.name, image: p.images?.[0] || '', sku: v.sku, barcode: v.barcode, options: v.options, mrp: v.mrp, price: v.price, gstRate: p.gstRate, stock: qty.get(v.sku) || 0 })),
  );
  res.json({ items, exact });
});

const saleInput = z.object({
  location: z.string(),
  items: z.array(z.object({ sku: z.string(), qty: z.number().int().min(1).max(1000) })).min(1).max(200),
  customer: z.object({ name: z.string().trim().max(80).default(''), mobile: z.string().trim().max(15).default(''), gstin: z.string().trim().max(20).default('') }).default({ name: '', mobile: '', gstin: '' }),
  couponCode: z.string().trim().optional(),
  discount: z.number().min(0).default(0),
  payments: z.array(z.object({ method: z.enum(['cash', 'upi', 'card']), amount: z.number().min(0), ref: z.string().max(60).default('') })).min(1).max(3),
  note: z.string().max(300).default(''),
});

r.post('/quote', async (req, res) => {
  const body = saleInput.partial({ payments: true }).parse(req.body);
  await storeFor(req, body.location);
  const quote = await buildQuote(body.items, { channel: 'pos', settings: await getSettings(), couponCode: body.couponCode, manualDiscount: body.discount });
  res.json({ quote });
});

r.post('/sales', async (req, res) => {
  const body = saleInput.parse(req.body);
  const loc = await storeFor(req, body.location);
  const s = await getSettings();
  const quote = await buildQuote(body.items, { channel: 'pos', settings: s, couponCode: body.couponCode, manualDiscount: body.discount, strictCoupon: true });
  const paid = round2(body.payments.reduce((sum, p) => sum + p.amount, 0));
  const cash = round2(body.payments.filter((p) => p.method === 'cash').reduce((sum, p) => sum + p.amount, 0));
  if (paid < quote.total) throw new HttpError(400, `Payment short by ₹${round2(quote.total - paid)}`);
  const changeDue = round2(paid - quote.total);
  if (changeDue > cash) throw new HttpError(400, 'Only cash can be over-tendered; reduce the UPI/card amount');
  const payments = body.payments.filter((p) => p.amount > 0).map((p) => ({ ...p }));
  const cashLine = payments.find((p) => p.method === 'cash');
  if (cashLine) cashLine.amount = round2(cashLine.amount - changeDue);
  const methods = [...new Set(payments.filter((p) => p.amount > 0).map((p) => p.method))];
  const number = await nextOrderNumber('pos');
  await takeStock(loc._id, quote.lines, { reason: 'pos_sale', ref: number, by: req.user._id });
  const customer = body.customer.mobile ? await User.findOne({ mobile: body.customer.mobile, kind: 'customer' }, '_id name email').lean() : null;
  const order = await Order.create({
    number,
    channel: 'pos',
    user: customer?._id,
    customer: { name: body.customer.name || customer?.name || 'Walk-in customer', mobile: body.customer.mobile, email: customer?.email, gstin: body.customer.gstin },
    location: loc._id,
    items: quote.lines,
    subtotal: quote.subtotal,
    discount: quote.discount,
    couponCode: quote.couponCode,
    taxTotal: quote.taxTotal,
    interState: false,
    total: quote.total,
    paymentMethod: methods.length === 1 ? methods[0] : (methods[0] ?? 'cash'),
    payments,
    cashTendered: cash,
    changeDue,
    paymentStatus: 'paid',
    status: 'completed',
    cashier: req.user._id,
    note: body.note,
    couponCounted: Boolean(quote.couponCode),
    timeline: [{ status: 'completed', note: `Billed at ${loc.name}`, by: req.user._id }],
  });
  if (quote.couponCode) {
    await Coupon.updateOne({ code: quote.couponCode }, { $inc: { usedCount: 1 } });
  }
  for (const l of quote.lines) await Product.updateOne({ _id: l.product }, { $inc: { soldCount: l.qty } });
  res.status(201).json({ order, store: { name: loc.name, address: loc.address, phone: loc.phone, gstin: loc.gstin || s.gstin }, storeName: s.storeName });
});

r.get('/sales', async (req, res) => {
  const q = z.object({ location: z.string(), from: z.string().optional(), to: z.string().optional(), q: z.string().optional() }).parse(req.query);
  await storeFor(req, q.location);
  const { start, end } = istDayRange(q.from, q.to);
  const f: Record<string, unknown> = { channel: 'pos', location: q.location, createdAt: { $gte: start, $lte: end } };
  if (q.q) f.$or = [{ number: new RegExp(escapeRegex(q.q), 'i') }, { 'customer.mobile': q.q }];
  const items = await Order.find(f).sort({ createdAt: -1 }).limit(500).populate('cashier', 'name').select('-timeline').lean();
  res.json({ items });
});

r.get('/sales/:id', async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, channel: 'pos' }).populate('cashier', 'name');
  if (!order) throw new HttpError(404, 'Sale not found');
  const loc = await storeFor(req, String(order.location));
  const s = await getSettings();
  res.json({ order, store: { name: loc.name, address: loc.address, phone: loc.phone, gstin: loc.gstin || s.gstin }, storeName: s.storeName });
});

r.post('/sales/:id/return', async (req, res) => {
  const body = z.object({ items: z.array(z.object({ sku: z.string(), qty: z.number().int().min(1) })).min(1), refundMethod: z.enum(['cash', 'upi', 'card']).default('cash'), reason: z.string().trim().min(3).max(300) }).parse(req.body);
  const order = await Order.findOne({ _id: req.params.id, channel: 'pos' });
  if (!order) throw new HttpError(404, 'Sale not found');
  await storeFor(req, String(order.location));
  await completeReturn(order, body.items, { refundAmount: 0, by: req.user._id });
  const value = round2(body.items.reduce((sum, it) => {
    const line = order.items.find((i) => i.sku === it.sku.toUpperCase() || i.sku === it.sku);
    return sum + (line ? (line.total / line.qty) * it.qty : 0);
  }, 0));
  await refundOrder(order, value, body.reason, req.user._id, body.refundMethod);
  await audit(req, 'pos.return', 'Order', order._id, `${order.number}: ₹${value} refunded by ${body.refundMethod}`);
  res.json({ order });
});

/** Day-end register summary for a store. */
r.get('/summary', async (req, res) => {
  const q = z.object({ location: z.string(), date: z.string().optional() }).parse(req.query);
  await storeFor(req, q.location);
  const { start, end } = istDayRange(q.date, q.date);
  const sales = await Order.find({ channel: 'pos', location: q.location, createdAt: { $gte: start, $lte: end } }).lean();
  const byMethod: Record<string, number> = { cash: 0, upi: 0, card: 0 };
  let refunds = 0;
  const refundByMethod: Record<string, number> = { cash: 0, upi: 0, card: 0 };
  for (const o of sales) {
    for (const p of o.payments || []) byMethod[p.method!] = round2((byMethod[p.method!] || 0) + (p.amount || 0));
    for (const rf of o.refunds || []) {
      refunds = round2(refunds + (rf.amount || 0));
      const m = rf.ref && ['cash', 'upi', 'card'].includes(rf.ref) ? rf.ref : 'cash';
      refundByMethod[m] = round2(refundByMethod[m] + (rf.amount || 0));
    }
  }
  const gross = round2(sales.reduce((sum, o) => sum + o.total, 0));
  res.json({
    date: q.date || start.toISOString().slice(0, 10),
    bills: sales.length,
    units: sales.reduce((sum, o) => sum + o.items.reduce((a, i) => a + i.qty, 0), 0),
    gross,
    discount: round2(sales.reduce((sum, o) => sum + (o.discount || 0), 0)),
    tax: round2(sales.reduce((sum, o) => sum + (o.taxTotal || 0), 0)),
    refunds,
    net: round2(gross - refunds),
    byMethod,
    refundByMethod,
    expectedCash: round2(byMethod.cash - refundByMethod.cash),
  });
});

export default r;
