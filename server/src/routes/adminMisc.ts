import bcrypt from 'bcryptjs';
import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { env, razorpayLive, shiprocketLive } from '../config/env.js';
import { requirePerm } from '../middleware/auth.js';
import { AuditLog } from '../models/AuditLog.js';
import { ALL_PERMISSIONS, PERMISSION_LABELS, PERMISSIONS, type Permission } from '../models/constants.js';
import { Coupon } from '../models/Coupon.js';
import { Inventory } from '../models/Inventory.js';
import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { Review } from '../models/Review.js';
import { Role } from '../models/Role.js';
import { getSettings, Settings } from '../models/Settings.js';
import { User } from '../models/User.js';
import { audit } from '../services/audit.js';
import { toCsv } from '../utils/csv.js';
import { HttpError } from '../utils/httpError.js';
import { escapeRegex, istDayRange, round2 } from '../utils/money.js';

const r = Router();
const SALE = { status: { $nin: ['cancelled', 'pending_payment'] } };

/* ---------- dashboard & reports ---------- */
r.get('/dashboard', requirePerm(PERMISSIONS.DASHBOARD), async (req, res) => {
  const { start: todayStart, end: todayEnd } = istDayRange();
  const monthStart = new Date(todayStart.getTime() - 29 * 86400000);
  const scope = !req.user.isOwner && req.user.locations?.length ? { location: { $in: req.user.locations } } : {};
  const agg = (from: Date, to: Date) =>
    Order.aggregate([{ $match: { ...SALE, ...scope, createdAt: { $gte: from, $lte: to } } }, { $group: { _id: '$channel', revenue: { $sum: { $subtract: ['$total', { $ifNull: ['$refundedTotal', 0] }] } }, orders: { $sum: 1 } } }]);
  const [today, month, daily, pending, lowStock, topProducts, recent, pendingReviews, returns, customers] = await Promise.all([
    agg(todayStart, todayEnd),
    agg(monthStart, todayEnd),
    Order.aggregate([
      { $match: { ...SALE, ...scope, createdAt: { $gte: monthStart } } },
      { $group: { _id: { day: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: '+05:30' } }, channel: '$channel' }, revenue: { $sum: '$total' } } },
      { $sort: { '_id.day': 1 } },
    ]),
    Order.countDocuments({ channel: 'online', status: { $in: ['placed', 'confirmed', 'packed'] } }),
    Inventory.countDocuments({ ...(scope.location ? { location: scope.location } : {}), $expr: { $lte: ['$qty', '$lowStockAt'] } }),
    Order.aggregate([{ $match: { ...SALE, ...scope, createdAt: { $gte: monthStart } } }, { $unwind: '$items' }, { $group: { _id: '$items.product', name: { $first: '$items.name' }, units: { $sum: '$items.qty' }, revenue: { $sum: '$items.total' } } }, { $sort: { units: -1 } }, { $limit: 8 }]),
    Order.find(scope).sort({ createdAt: -1 }).limit(8).select('number channel customer.name total status paymentMethod createdAt').lean(),
    Review.countDocuments({ status: 'pending' }),
    Order.countDocuments({ status: 'return_requested' }),
    User.countDocuments({ kind: 'customer' }),
  ]);
  const sum = (rows: { _id: string; revenue: number; orders: number }[]) => ({
    online: rows.find((x) => x._id === 'online') || { revenue: 0, orders: 0 },
    pos: rows.find((x) => x._id === 'pos') || { revenue: 0, orders: 0 },
  });
  res.json({ today: sum(today), month: sum(month), daily, pendingShipments: pending, lowStock, topProducts, recent, pendingReviews, returns, customers, providers: { razorpay: razorpayLive() ? 'live' : 'demo', shiprocket: shiprocketLive() ? 'live' : 'demo', email: env.smtp.host ? 'smtp' : 'console' } });
});

r.get('/reports/sales', requirePerm(PERMISSIONS.REPORTS), async (req, res) => {
  const q = z.object({ from: z.string().optional(), to: z.string().optional(), location: z.string().optional(), groupBy: z.enum(['day', 'month']).default('day'), format: z.enum(['json', 'csv']).default('json') }).parse(req.query);
  const { start, end } = istDayRange(q.from, q.to);
  const match: Record<string, unknown> = { ...SALE, createdAt: { $gte: start, $lte: end } };
  if (q.location) match.location = new mongoose.Types.ObjectId(q.location);
  else if (!req.user.isOwner && req.user.locations?.length) match.location = { $in: req.user.locations };
  const fmt = q.groupBy === 'day' ? '%Y-%m-%d' : '%Y-%m';
  const [rows, byPayment, byCategory, byLocation] = await Promise.all([
    Order.aggregate([
      { $match: match },
      { $group: { _id: { period: { $dateToString: { format: fmt, date: '$createdAt', timezone: '+05:30' } }, channel: '$channel' }, orders: { $sum: 1 }, gross: { $sum: '$total' }, discount: { $sum: '$discount' }, tax: { $sum: '$taxTotal' }, shipping: { $sum: '$shippingCharge' }, refunds: { $sum: { $ifNull: ['$refundedTotal', 0] } } } },
      { $sort: { '_id.period': 1 } },
    ]),
    Order.aggregate([{ $match: match }, { $group: { _id: '$paymentMethod', orders: { $sum: 1 }, amount: { $sum: '$total' } } }]),
    Order.aggregate([
      { $match: match },
      { $unwind: '$items' },
      { $lookup: { from: 'products', localField: 'items.product', foreignField: '_id', as: 'p' } },
      { $lookup: { from: 'categories', localField: 'p.category', foreignField: '_id', as: 'c' } },
      { $group: { _id: { $ifNull: [{ $first: '$c.name' }, 'Unknown'] }, units: { $sum: '$items.qty' }, revenue: { $sum: '$items.total' } } },
      { $sort: { revenue: -1 } },
    ]),
    Order.aggregate([{ $match: match }, { $lookup: { from: 'locations', localField: 'location', foreignField: '_id', as: 'l' } }, { $group: { _id: { $first: '$l.name' }, orders: { $sum: 1 }, amount: { $sum: '$total' } } }]),
  ]);
  const flat = rows.map((x) => ({ period: x._id.period, channel: x._id.channel, orders: x.orders, gross: round2(x.gross), discount: round2(x.discount), tax: round2(x.tax), shipping: round2(x.shipping), refunds: round2(x.refunds), net: round2(x.gross - x.refunds) }));
  if (q.format === 'csv') {
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="sales-report.csv"');
    return res.send(toCsv(['period', 'channel', 'orders', 'gross', 'discount', 'gst', 'shipping', 'refunds', 'net'], flat.map((x) => Object.values(x))));
  }
  res.json({ rows: flat, byPayment, byCategory, byLocation });
});

r.get('/reports/gst', requirePerm(PERMISSIONS.REPORTS), async (req, res) => {
  const q = z.object({ from: z.string().optional(), to: z.string().optional() }).parse(req.query);
  const { start, end } = istDayRange(q.from, q.to);
  const rows = await Order.aggregate([
    { $match: { ...SALE, createdAt: { $gte: start, $lte: end } } },
    { $unwind: '$items' },
    { $group: { _id: { rate: '$items.gstRate', hsn: '$items.hsn', inter: '$interState' }, qty: { $sum: '$items.qty' }, taxable: { $sum: '$items.taxable' }, tax: { $sum: '$items.tax' }, total: { $sum: '$items.total' } } },
    { $sort: { '_id.rate': 1, '_id.hsn': 1 } },
  ]);
  res.json({
    rows: rows.map((x) => ({ hsn: x._id.hsn || '-', gstRate: x._id.rate, qty: x.qty, taxable: round2(x.taxable), igst: x._id.inter ? round2(x.tax) : 0, cgst: x._id.inter ? 0 : round2(x.tax / 2), sgst: x._id.inter ? 0 : round2(x.tax - round2(x.tax / 2)), total: round2(x.total) })),
  });
});

/* ---------- customers ---------- */
r.get('/customers', requirePerm(PERMISSIONS.CUSTOMERS), async (req, res) => {
  const q = z.object({ q: z.string().optional(), page: z.coerce.number().int().min(1).default(1) }).parse(req.query);
  const f: Record<string, unknown> = { kind: 'customer' };
  if (q.q) {
    const rx = new RegExp(escapeRegex(q.q), 'i');
    f.$or = [{ name: rx }, { email: rx }, { mobile: rx }];
  }
  const [items, total] = await Promise.all([User.find(f).sort({ createdAt: -1 }).skip((q.page - 1) * 50).limit(50).select('name email mobile status createdAt lastLoginAt').lean(), User.countDocuments(f)]);
  const stats = await Order.aggregate([{ $match: { ...SALE, user: { $in: items.map((u) => u._id) } } }, { $group: { _id: '$user', orders: { $sum: 1 }, spent: { $sum: '$total' } } }]);
  const by = new Map(stats.map((x) => [String(x._id), x]));
  res.json({ items: items.map((u) => ({ ...u, orders: by.get(String(u._id))?.orders || 0, spent: round2(by.get(String(u._id))?.spent || 0) })), total, pages: Math.ceil(total / 50) });
});

r.get('/customers/:id', requirePerm(PERMISSIONS.CUSTOMERS), async (req, res) => {
  const user = await User.findOne({ _id: req.params.id, kind: 'customer' }).lean();
  if (!user) throw new HttpError(404, 'Customer not found');
  const orders = await Order.find({ user: user._id }).sort({ createdAt: -1 }).limit(100).select('number channel total status paymentMethod createdAt').lean();
  res.json({ customer: user, orders });
});

r.post('/customers/:id/status', requirePerm(PERMISSIONS.CUSTOMERS), async (req, res) => {
  const { status } = z.object({ status: z.enum(['active', 'disabled']) }).parse(req.body);
  const u = await User.findOneAndUpdate({ _id: req.params.id, kind: 'customer' }, { status }, { returnDocument: 'after' });
  if (!u) throw new HttpError(404, 'Customer not found');
  await audit(req, 'customer.status', 'User', u._id, `${u.email}: ${status}`);
  res.json({ ok: true });
});

/* ---------- coupons ---------- */
const couponInput = z.object({
  code: z.string().trim().min(3).max(20).regex(/^[A-Za-z0-9_-]+$/),
  description: z.string().max(200).default(''),
  type: z.enum(['percent', 'flat', 'free_shipping']),
  value: z.number().min(0).default(0),
  maxDiscount: z.number().min(0).default(0),
  minOrder: z.number().min(0).default(0),
  startsAt: z.coerce.date().nullable().optional(),
  endsAt: z.coerce.date().nullable().optional(),
  usageLimit: z.number().int().min(0).default(0),
  perUserLimit: z.number().int().min(0).default(1),
  categories: z.array(z.string()).default([]),
  firstOrderOnly: z.boolean().default(false),
  channels: z.array(z.enum(['online', 'pos'])).min(1).default(['online']),
  isActive: z.boolean().default(true),
}).refine((c) => c.type !== 'percent' || c.value <= 100, { message: 'Percent cannot exceed 100', path: ['value'] });

r.get('/coupons', requirePerm(PERMISSIONS.COUPONS, PERMISSIONS.POS), async (_req, res) => {
  res.json({ items: await Coupon.find().sort({ createdAt: -1 }).lean() });
});
r.post('/coupons', requirePerm(PERMISSIONS.COUPONS), async (req, res) => {
  const c = await Coupon.create(couponInput.parse(req.body));
  await audit(req, 'coupon.create', 'Coupon', c._id, c.code);
  res.status(201).json({ coupon: c });
});
r.put('/coupons/:id', requirePerm(PERMISSIONS.COUPONS), async (req, res) => {
  const c = await Coupon.findByIdAndUpdate(req.params.id, couponInput.parse(req.body), { returnDocument: 'after', runValidators: true });
  if (!c) throw new HttpError(404, 'Coupon not found');
  await audit(req, 'coupon.update', 'Coupon', c._id, c.code);
  res.json({ coupon: c });
});
r.delete('/coupons/:id', requirePerm(PERMISSIONS.COUPONS), async (req, res) => {
  const c = await Coupon.findByIdAndDelete(req.params.id);
  await audit(req, 'coupon.delete', 'Coupon', req.params.id, c?.code);
  res.json({ ok: true });
});

/* ---------- reviews ---------- */
async function refreshRating(productId: mongoose.Types.ObjectId) {
  const [a] = await Review.aggregate([{ $match: { product: productId, status: 'approved' } }, { $group: { _id: null, avg: { $avg: '$rating' }, n: { $sum: 1 } } }]);
  await Product.updateOne({ _id: productId }, { ratingAvg: a ? round2(a.avg) : 0, ratingCount: a?.n || 0 });
}
r.get('/reviews', requirePerm(PERMISSIONS.REVIEWS), async (req, res) => {
  const { status } = z.object({ status: z.enum(['pending', 'approved', 'rejected']).default('pending') }).parse(req.query);
  res.json({ items: await Review.find({ status }).sort({ createdAt: -1 }).limit(200).populate('product', 'name slug').lean() });
});
r.post('/reviews/:id', requirePerm(PERMISSIONS.REVIEWS), async (req, res) => {
  const { status } = z.object({ status: z.enum(['approved', 'rejected']) }).parse(req.body);
  const rev = await Review.findByIdAndUpdate(req.params.id, { status }, { returnDocument: 'after' });
  if (!rev) throw new HttpError(404, 'Review not found');
  await refreshRating(rev.product);
  await audit(req, `review.${status}`, 'Review', rev._id);
  res.json({ review: rev });
});

/* ---------- staff & roles ---------- */
r.get('/roles', requirePerm(PERMISSIONS.STAFF), async (_req, res) => {
  const roles = await Role.find().sort({ system: -1, name: 1 }).lean();
  const counts = await User.aggregate([{ $match: { kind: 'staff' } }, { $group: { _id: '$role', n: { $sum: 1 } } }]);
  const by = new Map(counts.map((c) => [String(c._id), c.n]));
  res.json({ roles: roles.map((x) => ({ ...x, users: by.get(String(x._id)) || 0 })), permissions: ALL_PERMISSIONS.map((p) => ({ key: p, label: PERMISSION_LABELS[p] })) });
});
const roleInput = z.object({ name: z.string().trim().min(2).max(40), description: z.string().max(200).default(''), permissions: z.array(z.enum(ALL_PERMISSIONS as [Permission, ...Permission[]])).min(1) });
r.post('/roles', requirePerm(PERMISSIONS.STAFF), async (req, res) => {
  const role = await Role.create(roleInput.parse(req.body));
  await audit(req, 'role.create', 'Role', role._id, role.name);
  res.status(201).json({ role });
});
r.put('/roles/:id', requirePerm(PERMISSIONS.STAFF), async (req, res) => {
  const role = await Role.findById(req.params.id);
  if (!role) throw new HttpError(404, 'Role not found');
  role.set(roleInput.parse(req.body));
  await role.save();
  await audit(req, 'role.update', 'Role', role._id, `${role.name}: ${role.permissions.join(', ')}`);
  res.json({ role });
});
r.delete('/roles/:id', requirePerm(PERMISSIONS.STAFF), async (req, res) => {
  const role = await Role.findById(req.params.id);
  if (!role) throw new HttpError(404, 'Role not found');
  if (role.system) throw new HttpError(400, 'Built-in roles cannot be deleted');
  if (await User.exists({ role: role._id })) throw new HttpError(400, 'Reassign staff using this role first');
  await role.deleteOne();
  await audit(req, 'role.delete', 'Role', role._id, role.name);
  res.json({ ok: true });
});

r.get('/staff', requirePerm(PERMISSIONS.STAFF), async (_req, res) => {
  res.json({ items: await User.find({ kind: 'staff' }).sort({ isOwner: -1, name: 1 }).populate('role', 'name').populate('locations', 'name code').select('name email mobile status isOwner role locations lastLoginAt createdAt').lean() });
});
const staffInput = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.email().toLowerCase(),
  mobile: z.string().regex(/^[6-9]\d{9}$/).optional().or(z.literal('')),
  role: z.string(),
  locations: z.array(z.string()).default([]),
  status: z.enum(['active', 'disabled']).default('active'),
  password: z.string().min(8).max(100).optional(),
});
r.post('/staff', requirePerm(PERMISSIONS.STAFF), async (req, res) => {
  const body = staffInput.parse(req.body);
  if (!body.password) throw new HttpError(400, 'Set an initial password (min 8 characters)');
  if (!(await Role.exists({ _id: body.role }))) throw new HttpError(400, 'Role not found');
  if (await User.exists({ $or: [{ email: body.email }, ...(body.mobile ? [{ mobile: body.mobile }] : [])] })) throw new HttpError(409, 'Email or mobile already in use');
  const u = await User.create({ ...body, mobile: body.mobile || undefined, kind: 'staff', passwordHash: await bcrypt.hash(body.password, 10) });
  await audit(req, 'staff.create', 'User', u._id, `${u.email}`);
  res.status(201).json({ id: u._id });
});
r.put('/staff/:id', requirePerm(PERMISSIONS.STAFF), async (req, res) => {
  const body = staffInput.parse(req.body);
  const u = await User.findOne({ _id: req.params.id, kind: 'staff' });
  if (!u) throw new HttpError(404, 'Staff not found');
  if (u.isOwner && (body.status !== 'active' || String(u._id) !== String(req.user._id))) {
    if (body.status !== 'active') throw new HttpError(400, 'The owner account cannot be disabled');
  }
  if (!(await Role.exists({ _id: body.role }))) throw new HttpError(400, 'Role not found');
  u.set({ name: body.name, email: body.email, mobile: body.mobile || undefined, role: body.role, locations: body.locations, status: body.status });
  if (body.password) {
    u.passwordHash = await bcrypt.hash(body.password, 10);
    u.passwordChangedAt = new Date();
  }
  await u.save();
  await audit(req, 'staff.update', 'User', u._id, `${u.email}${body.password ? ' (password reset)' : ''}`);
  res.json({ ok: true });
});

/* ---------- settings ---------- */
const settingsInput = z.object({
  storeName: z.string().trim().min(2).max(80),
  tagline: z.string().max(200).default(''),
  legalName: z.string().max(120).default(''),
  gstin: z.string().max(20).default(''),
  email: z.string().max(100).default(''),
  phone: z.string().max(20).default(''),
  address: z.string().max(300).default(''),
  state: z.string().max(60).default(''),
  logo: z.string().max(500).default(''),
  banners: z.array(z.object({ image: z.string().max(500), title: z.string().max(120).default(''), subtitle: z.string().max(200).default(''), link: z.string().max(300).default('') })).max(10).default([]),
  invoicePrefix: z.string().trim().min(1).max(6).regex(/^[A-Z0-9]+$/),
  shipping: z.object({ flatCharge: z.number().min(0), freeAbove: z.number().min(0) }),
  cod: z.object({ enabled: z.boolean(), charge: z.number().min(0), minOrder: z.number().min(0), maxOrder: z.number().min(0) }),
  razorpayEnabled: z.boolean(),
  returnWindowDays: z.number().int().min(0).max(60),
  policies: z.object({ shipping: z.string().max(5000), returns: z.string().max(5000), privacy: z.string().max(5000), terms: z.string().max(5000) }),
  social: z.object({ instagram: z.string().max(200).default(''), facebook: z.string().max(200).default(''), whatsapp: z.string().max(20).default('') }),
});
r.get('/settings', requirePerm(PERMISSIONS.SETTINGS), async (_req, res) => {
  res.json({ settings: await getSettings(), providers: { razorpay: razorpayLive() ? 'live' : env.demoMode ? 'demo' : 'off', shiprocket: shiprocketLive() ? 'live' : env.demoMode ? 'demo' : 'off', razorpayWebhook: Boolean(env.razorpay.webhookSecret), shiprocketWebhook: Boolean(env.shiprocket.webhookToken) } });
});
r.put('/settings', requirePerm(PERMISSIONS.SETTINGS), async (req, res) => {
  const body = settingsInput.parse(req.body);
  await getSettings();
  const s = await Settings.findByIdAndUpdate('store', body, { returnDocument: 'after' });
  await audit(req, 'settings.update', 'Settings', 'store', 'Store settings updated');
  res.json({ settings: s });
});

r.get('/audit', requirePerm(PERMISSIONS.AUDIT), async (req, res) => {
  const q = z.object({ q: z.string().optional(), page: z.coerce.number().int().min(1).default(1) }).parse(req.query);
  const f = q.q ? { $or: [{ action: new RegExp(escapeRegex(q.q), 'i') }, { summary: new RegExp(escapeRegex(q.q), 'i') }, { actorName: new RegExp(escapeRegex(q.q), 'i') }] } : {};
  res.json({ items: await AuditLog.find(f).sort({ createdAt: -1 }).skip((q.page - 1) * 100).limit(100).lean() });
});

export default r;
