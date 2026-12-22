import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { shipwayLive } from '../config/env.js';
import { canUseLocation, requirePerm } from '../middleware/auth.js';
import { PERMISSIONS } from '../models/constants.js';
import { nextSeq } from '../models/Counter.js';
import { Inventory, StockMovement, StockTransfer } from '../models/Inventory.js';
import { Location } from '../models/Location.js';
import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { User } from '../models/User.js';
import { audit } from '../services/audit.js';
import { listWarehouses } from '../services/shipway.js';
import { addStock, setStock, takeStock } from '../services/stock.js';
import { toCsv } from '../utils/csv.js';
import { HttpError } from '../utils/httpError.js';
import { escapeRegex } from '../utils/money.js';

const r = Router();
const inv = requirePerm(PERMISSIONS.INVENTORY);
const settings = requirePerm(PERMISSIONS.SETTINGS, PERMISSIONS.INVENTORY);

const checkLoc = (req: Parameters<typeof canUseLocation>[0], id: unknown) => {
  if (!canUseLocation(req, id)) throw new HttpError(403, 'You are not assigned to this location');
};

/* ---------- locations (stores / warehouses) ---------- */
const locationInput = z.object({
  name: z.string().trim().min(2).max(80),
  code: z.string().trim().min(2).max(12).regex(/^[A-Za-z0-9-]+$/),
  type: z.enum(['warehouse', 'store']),
  phone: z.string().max(20).default(''),
  email: z.string().max(100).default(''),
  address: z.object({ line1: z.string().max(200).default(''), line2: z.string().max(200).default(''), city: z.string().max(80).default(''), state: z.string().max(80).default(''), pincode: z.string().max(10).default('') }).default({ line1: '', line2: '', city: '', state: '', pincode: '' }),
  gstin: z.string().max(20).default(''),
  image: z.string().max(500).default(''),
  fulfilsOnline: z.boolean().default(false),
  shipwayWarehouseId: z.string().max(60).default(''),
  isActive: z.boolean().default(true),
});

r.get('/shipway-warehouses', settings, async (_req, res) => {
  res.json({ warehouses: await listWarehouses(), demo: !shipwayLive() });
});

r.post('/shipway-warehouses/sync', settings, async (req, res) => {
  const warehouses = await listWarehouses();
  let created = 0;
  let updated = 0;
  let hasOnline = Boolean(await Location.exists({ fulfilsOnline: true }));
  for (const w of warehouses) {
    const existing = await Location.findOne({ shipwayWarehouseId: w.warehouseId });
    const fields = {
      name: w.name.slice(0, 80) || `Shipway ${w.warehouseId}`,
      phone: w.phone.slice(0, 20),
      email: w.email.slice(0, 100),
      gstin: w.gstin.slice(0, 20),
      address: {
        line1: w.address1.slice(0, 200),
        line2: w.address2.slice(0, 200),
        city: w.city.slice(0, 80),
        state: w.state.slice(0, 80),
        pincode: w.pincode.slice(0, 10),
      },
    };
    if (existing) {
      existing.set(fields);
      await existing.save();
      updated++;
    } else {
      const baseCode = `SW${w.warehouseId.replace(/[^A-Za-z0-9]/g, '').slice(-8) || String(created + 1)}`.toUpperCase();
      let code = baseCode;
      let n = 1;
      while (await Location.exists({ code })) {
        n++;
        code = `${baseCode.slice(0, 10)}${n}`;
      }
      const fulfilsOnline = !hasOnline && w.isDefault;
      if (fulfilsOnline) hasOnline = true;
      await Location.create({
        ...fields,
        code,
        type: 'warehouse',
        shipwayWarehouseId: w.warehouseId,
        fulfilsOnline,
        isActive: true,
      });
      created++;
    }
  }
  await audit(req, 'location.sync_shipway', 'Location', 'shipway', `Synced ${warehouses.length} Shipway warehouse(s): ${created} added, ${updated} updated`);
  const all = await Location.find().sort({ type: 1, name: 1 }).lean();
  res.json({
    created,
    updated,
    total: warehouses.length,
    demo: !shipwayLive(),
    locations: all.filter((l) => canUseLocation(req, l._id)),
  });
});

r.get('/locations', requirePerm(PERMISSIONS.INVENTORY, PERMISSIONS.POS, PERMISSIONS.SETTINGS, PERMISSIONS.ORDERS, PERMISSIONS.REPORTS, PERMISSIONS.STAFF), async (req, res) => {
  const all = await Location.find().sort({ type: 1, name: 1 }).lean();
  res.json({ locations: all.filter((l) => canUseLocation(req, l._id)) });
});

r.post('/locations', settings, async (req, res) => {
  const body = locationInput.parse(req.body);
  if (body.fulfilsOnline) await Location.updateMany({}, { fulfilsOnline: false });
  const loc = await Location.create(body);
  await audit(req, 'location.create', 'Location', loc._id, loc.name);
  res.status(201).json({ location: loc });
});

r.put('/locations/:id', settings, async (req, res) => {
  const body = locationInput.parse(req.body);
  const loc = await Location.findById(req.params.id);
  if (!loc) throw new HttpError(404, 'Location not found');
  if (loc.fulfilsOnline && !body.fulfilsOnline) throw new HttpError(400, 'Pick another location to ship online orders first');
  if (body.fulfilsOnline) await Location.updateMany({ _id: { $ne: loc._id } }, { fulfilsOnline: false });
  loc.set(body);
  await loc.save();
  await audit(req, 'location.update', 'Location', loc._id, loc.name);
  res.json({ location: loc });
});

r.delete('/locations/:id', settings, async (req, res) => {
  checkLoc(req, req.params.id);
  const loc = await Location.findById(req.params.id);
  if (!loc) throw new HttpError(404, 'Location not found');
  if (loc.fulfilsOnline) throw new HttpError(400, 'Select another location to ship online orders before deleting this one');
  if (await Inventory.exists({ location: loc._id, qty: { $gt: 0 } })) {
    throw new HttpError(400, 'Transfer or clear stock at this location before deleting');
  }
  const [hasOrders, hasTransfers] = await Promise.all([
    Order.exists({ location: loc._id }),
    StockTransfer.exists({ $or: [{ from: loc._id }, { to: loc._id }] }),
  ]);
  if (hasOrders || hasTransfers) {
    throw new HttpError(400, 'This location has existing orders or stock transfers — mark it inactive instead');
  }
  await Promise.all([
    Inventory.deleteMany({ location: loc._id }),
    User.updateMany({ locations: loc._id }, { $pull: { locations: loc._id } }),
    loc.deleteOne(),
  ]);
  await audit(req, 'location.delete', 'Location', loc._id, loc.name);
  res.json({ ok: true });
});

/* ---------- stock ---------- */
r.get('/stock', requirePerm(PERMISSIONS.INVENTORY, PERMISSIONS.POS, PERMISSIONS.REPORTS), async (req, res) => {
  const q = z.object({ location: z.string(), q: z.string().optional(), low: z.string().optional(), page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(500).default(100) }).parse(req.query);
  checkLoc(req, q.location);
  const pf: Record<string, unknown> = {};
  if (q.q) {
    const rx = new RegExp(escapeRegex(q.q), 'i');
    pf.$or = [{ name: rx }, { 'variants.sku': rx }, { 'variants.barcode': q.q }];
  }
  const products = await Product.find(pf, 'name images variants category').populate('category', 'name').sort({ name: 1 }).lean();
  const rows = await Inventory.find({ location: q.location }).lean();
  const bySku = new Map(rows.map((x) => [x.sku, x]));
  let lines = products.flatMap((p) =>
    p.variants.map((v) => {
      const row = bySku.get(v.sku);
      return { product: p._id, name: p.name, image: p.images?.[0] || '', category: (p.category as unknown as { name: string })?.name, sku: v.sku, barcode: v.barcode, options: v.options, price: v.price, costPrice: v.costPrice, qty: row?.qty || 0, lowStockAt: row?.lowStockAt ?? 5 };
    }),
  );
  if (q.low) lines = lines.filter((l) => l.qty <= l.lowStockAt);
  const total = lines.length;
  const value = lines.reduce((s, l) => s + l.qty * (l.costPrice || 0), 0);
  res.json({ items: lines.slice((q.page - 1) * q.limit, q.page * q.limit), total, pages: Math.ceil(total / q.limit), stockValue: Math.round(value) });
});

r.get('/stock/export', inv, async (req, res) => {
  const { location } = z.object({ location: z.string() }).parse(req.query);
  checkLoc(req, location);
  const rows = await Inventory.find({ location }).populate('product', 'name').lean();
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="stock.csv"');
  res.send(toCsv(['sku', 'product', 'qty', 'low_stock_at'], rows.map((x) => [x.sku, (x.product as unknown as { name: string })?.name, x.qty, x.lowStockAt])));
});

r.post('/stock/adjust', inv, async (req, res) => {
  const body = z
    .object({
      location: z.string(),
      mode: z.enum(['set', 'add', 'remove']),
      reason: z.enum(['purchase', 'adjustment', 'opening']).default('adjustment'),
      note: z.string().max(300).default(''),
      items: z.array(z.object({ sku: z.string(), qty: z.number().int().min(0), lowStockAt: z.number().int().min(0).optional() })).min(1).max(500),
    })
    .parse(req.body);
  checkLoc(req, body.location);
  if (!(await Location.exists({ _id: body.location }))) throw new HttpError(404, 'Location not found');
  const skus = body.items.map((i) => i.sku.toUpperCase());
  const products = await Product.find({ 'variants.sku': { $in: skus } }, 'variants.sku').lean();
  const productOf = (sku: string) => products.find((p) => p.variants.some((v) => v.sku === sku))?._id;
  for (const it of body.items) {
    const sku = it.sku.toUpperCase();
    const product = productOf(sku);
    if (!product) throw new HttpError(400, `Unknown SKU ${sku}`);
    const opts = { reason: body.reason, note: body.note, by: req.user._id, ref: 'manual' };
    if (body.mode === 'set') await setStock(body.location, { product, sku, qty: it.qty }, { ...opts, lowStockAt: it.lowStockAt });
    else if (body.mode === 'add') await addStock(body.location, [{ product, sku, qty: it.qty }], opts);
    else await takeStock(body.location, [{ product, sku, qty: it.qty }], opts);
    if (body.mode !== 'set' && it.lowStockAt !== undefined) await Inventory.updateOne({ sku, location: body.location }, { lowStockAt: it.lowStockAt });
  }
  await audit(req, 'stock.adjust', 'Location', body.location, `${body.mode} ${body.items.length} SKU(s): ${body.note}`);
  res.json({ ok: true });
});

r.get('/stock/movements', requirePerm(PERMISSIONS.INVENTORY, PERMISSIONS.REPORTS), async (req, res) => {
  const q = z.object({ location: z.string().optional(), sku: z.string().optional(), page: z.coerce.number().int().min(1).default(1) }).parse(req.query);
  const f: Record<string, unknown> = {};
  if (q.location) {
    checkLoc(req, q.location);
    f.location = q.location;
  } else if (!req.user.isOwner && req.user.locations?.length) f.location = { $in: req.user.locations };
  if (q.sku) f.sku = q.sku.toUpperCase();
  const items = await StockMovement.find(f).sort({ createdAt: -1 }).skip((q.page - 1) * 100).limit(100).populate('location', 'code').populate('by', 'name').populate('product', 'name').lean();
  res.json({ items });
});

/* ---------- transfers ---------- */
const transferItems = z.array(z.object({ sku: z.string(), qty: z.number().int().min(1) })).min(1).max(300);

r.get('/transfers', inv, async (_req, res) => {
  const items = await StockTransfer.find().sort({ createdAt: -1 }).limit(200).populate('from to', 'name code').populate('createdBy receivedBy', 'name').lean();
  res.json({ items });
});

r.post('/transfers', inv, async (req, res) => {
  const body = z.object({ from: z.string(), to: z.string(), note: z.string().max(300).default(''), items: transferItems }).parse(req.body);
  if (body.from === body.to) throw new HttpError(400, 'Choose two different locations');
  checkLoc(req, body.from);
  if (!mongoose.isValidObjectId(body.to) || !(await Location.exists({ _id: body.to }))) throw new HttpError(400, 'Destination not found');
  const products = await Product.find({ 'variants.sku': { $in: body.items.map((i) => i.sku.toUpperCase()) } }, 'name variants.sku').lean();
  const items = body.items.map((i) => {
    const sku = i.sku.toUpperCase();
    const p = products.find((x) => x.variants.some((v) => v.sku === sku));
    if (!p) throw new HttpError(400, `Unknown SKU ${sku}`);
    return { product: p._id, sku, name: p.name, qty: i.qty };
  });
  const number = `TR${String(await nextSeq('transfer')).padStart(5, '0')}`;
  await takeStock(body.from, items, { reason: 'transfer_out', ref: number, by: req.user._id });
  const t = await StockTransfer.create({ number, from: body.from, to: body.to, items, note: body.note, createdBy: req.user._id });
  await audit(req, 'transfer.create', 'StockTransfer', t._id, number);
  res.status(201).json({ transfer: t });
});

r.post('/transfers/:id/receive', inv, async (req, res) => {
  const t = await StockTransfer.findById(req.params.id);
  if (!t || t.status !== 'dispatched') throw new HttpError(400, 'Transfer is not in transit');
  checkLoc(req, t.to);
  await addStock(t.to, t.items.map((i) => ({ product: i.product!, sku: i.sku!, qty: i.qty! })), { reason: 'transfer_in', ref: t.number, by: req.user._id });
  t.status = 'received';
  t.receivedBy = req.user._id;
  t.receivedAt = new Date();
  await t.save();
  await audit(req, 'transfer.receive', 'StockTransfer', t._id, t.number);
  res.json({ transfer: t });
});

r.post('/transfers/:id/cancel', inv, async (req, res) => {
  const t = await StockTransfer.findById(req.params.id);
  if (!t || t.status !== 'dispatched') throw new HttpError(400, 'Transfer is not in transit');
  checkLoc(req, t.from);
  await addStock(t.from, t.items.map((i) => ({ product: i.product!, sku: i.sku!, qty: i.qty! })), { reason: 'transfer_in', ref: `${t.number} cancelled`, by: req.user._id });
  t.status = 'cancelled';
  await t.save();
  await audit(req, 'transfer.cancel', 'StockTransfer', t._id, t.number);
  res.json({ transfer: t });
});

export default r;
