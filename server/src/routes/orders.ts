import { type Request, Router } from 'express';
import { z } from 'zod';
import { env, razorpayLive } from '../config/env.js';
import { Location } from '../models/Location.js';
import { Order } from '../models/Order.js';
import { getSettings } from '../models/Settings.js';
import { invoicePdf } from '../services/invoice.js';
import { cancelOrder, markPaid, nextOrderNumber, onOrderPlaced, pushTimeline } from '../services/orders.js';
import { buildQuote } from '../services/pricing.js';
import { createRazorpayOrder, fetchPayment, verifyPaymentSignature } from '../services/razorpay.js';
import { onlineLocation, takeStock } from '../services/stock.js';
import { HttpError } from '../utils/httpError.js';
import { addressInput } from './account.js';

const r = Router();

const checkoutInput = z.object({
  items: z.array(z.object({ sku: z.string(), qty: z.number().int().min(1).max(100) })).min(1).max(50),
  addressId: z.string().optional(),
  address: addressInput.omit({ isDefault: true, label: true }).optional(),
  saveAddress: z.boolean().default(false),
  couponCode: z.string().trim().optional(),
  paymentMethod: z.enum(['razorpay', 'cod']),
  note: z.string().trim().max(500).default(''),
});

r.post('/', async (req, res) => {
  const body = checkoutInput.parse(req.body);
  const user = req.user;
  const picked = body.addressId ? user.addresses.id(body.addressId)?.toObject() : body.address;
  if (!picked) throw new HttpError(400, 'Choose a delivery address');
  if (body.address && body.saveAddress) {
    user.addresses.push({ ...body.address, label: 'Home', isDefault: !user.addresses.length });
    await user.save();
  }
  const address = { name: picked.name, phone: picked.phone, line1: picked.line1, line2: picked.line2 || '', landmark: picked.landmark || '', city: picked.city, state: picked.state, pincode: picked.pincode, country: 'India' };
  const s = await getSettings();
  if (body.paymentMethod === 'razorpay' && !(s.razorpayEnabled && (razorpayLive() || env.demoMode))) throw new HttpError(400, 'Online payment is currently unavailable');
  const quote = await buildQuote(body.items, { channel: 'online', settings: s, couponCode: body.couponCode, userId: user._id, shipState: address.state, paymentMethod: body.paymentMethod, strictCoupon: true });
  if (body.paymentMethod === 'cod' && !quote.codAvailable) throw new HttpError(400, quote.codReason);
  const loc = await onlineLocation();
  const number = await nextOrderNumber('online');
  await takeStock(loc._id, quote.lines, { reason: 'online_order', ref: number, by: user._id });
  const order = await Order.create({
    number,
    channel: 'online',
    user: user._id,
    customer: { name: user.name, email: user.email, mobile: user.mobile },
    location: loc._id,
    items: quote.lines,
    subtotal: quote.subtotal,
    discount: quote.discount,
    couponCode: quote.couponCode,
    shippingCharge: quote.shippingCharge,
    codCharge: quote.codCharge,
    taxTotal: quote.taxTotal,
    interState: quote.interState,
    total: quote.total,
    paymentMethod: body.paymentMethod,
    paymentStatus: 'pending',
    status: body.paymentMethod === 'cod' ? 'placed' : 'pending_payment',
    shippingAddress: address,
    shipment: { weightKg: quote.weightKg },
    note: body.note,
    timeline: [{ status: body.paymentMethod === 'cod' ? 'placed' : 'pending_payment', note: body.paymentMethod === 'cod' ? 'Cash on Delivery order placed' : 'Awaiting online payment', by: user._id }],
  });
  if (body.paymentMethod === 'cod') {
    await onOrderPlaced(order);
    return res.status(201).json({ order });
  }
  try {
    const rz = await createRazorpayOrder(order.total, order.number, { order: order.number });
    order.razorpay = { orderId: rz.id };
    await order.save();
    res.status(201).json({ order, razorpay: { keyId: env.razorpay.keyId, orderId: rz.id, amount: rz.amount, currency: rz.currency, demo: !razorpayLive(), name: s.storeName, prefill: { name: user.name, email: user.email, contact: user.mobile } } });
  } catch (e) {
    await cancelOrder(order, 'Payment could not be started');
    throw e;
  }
});

r.get('/', async (req, res) => {
  const orders = await Order.find({ user: req.user._id, channel: 'online' }).sort({ createdAt: -1 }).limit(100).select('number status paymentStatus paymentMethod total items.name items.image items.qty createdAt shipment.awb shipment.courier').lean();
  res.json({ orders });
});

const own = async (req: Request) => {
  const order = await Order.findOne({ _id: String(req.params.id), user: req.user._id });
  if (!order) throw new HttpError(404, 'Order not found');
  return order;
};

r.get('/:id', async (req, res) => {
  const order = await own(req);
  const s = await getSettings();
  const deliveredDaysAgo = order.deliveredAt ? (Date.now() - order.deliveredAt.getTime()) / 86400000 : Infinity;
  res.json({
    order,
    canCancel: ['pending_payment', 'placed', 'confirmed'].includes(order.status) && !order.shipment?.awb,
    canReturn:
      order.status === 'delivered' &&
      order.paymentMethod !== 'cod' &&
      deliveredDaysAgo <= (s.returnWindowDays || 0),
    canRetryPayment: order.status === 'pending_payment',
  });
});

r.post('/:id/pay', async (req, res) => {
  const order = await own(req);
  if (order.status !== 'pending_payment') throw new HttpError(400, 'This order does not need payment');
  const s = await getSettings();
  const rz = await createRazorpayOrder(order.total, order.number, { order: order.number });
  order.razorpay = { orderId: rz.id };
  await order.save();
  res.json({ razorpay: { keyId: env.razorpay.keyId, orderId: rz.id, amount: rz.amount, currency: rz.currency, demo: !razorpayLive(), name: s.storeName, prefill: { name: req.user.name, email: req.user.email, contact: req.user.mobile } } });
});

r.post('/:id/verify-payment', async (req, res) => {
  const body = z.object({ razorpay_order_id: z.string(), razorpay_payment_id: z.string(), razorpay_signature: z.string() }).parse(req.body);
  const order = await own(req);
  if (order.razorpay?.orderId !== body.razorpay_order_id) throw new HttpError(400, 'Payment does not belong to this order');
  if (!verifyPaymentSignature(body.razorpay_order_id, body.razorpay_payment_id, body.razorpay_signature)) throw new HttpError(400, 'Payment verification failed');
  const p = await fetchPayment(body.razorpay_payment_id).catch(() => null);
  if (p && (p.order_id !== body.razorpay_order_id || !['captured', 'authorized'].includes(p.status))) throw new HttpError(400, `Payment is ${p.status}`);
  await markPaid(order, { paymentId: body.razorpay_payment_id, signature: body.razorpay_signature });
  res.json({ order });
});

/** Demo mode only (no Razorpay keys): simulates a successful payment. */
r.post('/:id/demo-pay', async (req, res) => {
  if (razorpayLive() || !env.demoMode) throw new HttpError(404, 'Not available');
  const order = await own(req);
  if (order.status !== 'pending_payment') throw new HttpError(400, 'This order does not need payment');
  await markPaid(order, { paymentId: `pay_demo_${Date.now()}` });
  res.json({ order });
});

r.post('/:id/payment-failed', async (req, res) => {
  const order = await own(req);
  const { reason } = z.object({ reason: z.string().max(300).default('Payment failed or cancelled') }).parse(req.body);
  if (order.status === 'pending_payment') {
    pushTimeline(order, 'payment_failed', reason);
    await order.save();
  }
  res.json({ ok: true });
});

r.post('/:id/cancel', async (req, res) => {
  const order = await own(req);
  const { reason } = z.object({ reason: z.string().trim().min(3).max(300) }).parse(req.body);
  if (!['pending_payment', 'placed', 'confirmed'].includes(order.status)) throw new HttpError(400, 'This order can no longer be cancelled; request a return after delivery');
  await cancelOrder(order, `Cancelled by customer: ${reason}`, req.user._id, { byCustomer: true });
  res.json({ order });
});

r.post('/:id/return', async (req, res) => {
  const order = await own(req);
  const { reason } = z.object({ reason: z.string().trim().min(3).max(500) }).parse(req.body);
  const s = await getSettings();
  if (order.status !== 'delivered') throw new HttpError(400, 'Only delivered orders can be returned');
  if (!order.deliveredAt || (Date.now() - order.deliveredAt.getTime()) / 86400000 > (s.returnWindowDays || 0)) throw new HttpError(400, 'The return window for this order has closed');
  order.status = 'return_requested';
  order.returnRequest = { reason, requestedAt: new Date() };
  pushTimeline(order, 'return_requested', reason, req.user._id);
  await order.save();
  res.json({ order });
});

r.get('/:id/invoice', async (req, res) => {
  const order = await own(req);
  if (['pending_payment', 'cancelled'].includes(order.status)) throw new HttpError(400, 'Invoice is available once the order is confirmed');
  const pdf = await invoicePdf(order, await getSettings(), await Location.findById(order.location).lean());
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="invoice-${order.number}.pdf"`);
  res.send(pdf);
});

export default r;
