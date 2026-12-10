import { Router } from 'express';
import type { PipelineStage, Types } from 'mongoose';
import { z } from 'zod';
import { env, razorpayLive, shiprocketLive } from '../config/env.js';
import { optionalAuth } from '../middleware/auth.js';
import { Brand } from '../models/Brand.js';
import { Category } from '../models/Category.js';
import { Coupon } from '../models/Coupon.js';
import { Location } from '../models/Location.js';
import { Inventory } from '../models/Inventory.js';
import { Product } from '../models/Product.js';
import { Review } from '../models/Review.js';
import { getSettings } from '../models/Settings.js';
import { buildQuote } from '../services/pricing.js';
import { serviceability } from '../services/shiprocket.js';
import { onlineLocation, optionalOnlineLocation } from '../services/stock.js';
import { HttpError } from '../utils/httpError.js';
import { escapeRegex } from '../utils/money.js';

const r = Router();

r.get('/settings', async (_req, res) => {
  const s = await getSettings();
  res.json({
    storeName: s.storeName,
    tagline: s.tagline,
    email: s.email,
    phone: s.phone,
    address: s.address,
    logo: s.logo,
    banners: s.banners,
    shipping: s.shipping,
    cod: { enabled: s.cod?.enabled, charge: s.cod?.charge, maxOrder: s.cod?.maxOrder, minOrder: s.cod?.minOrder },
    razorpay: { enabled: s.razorpayEnabled && (razorpayLive() || env.demoMode), keyId: env.razorpay.keyId, demo: !razorpayLive() },
    courierDemo: !shiprocketLive(),
    returnWindowDays: s.returnWindowDays,
    policies: s.policies,
    social: s.social,
  });
});

/** Active category ids under (and including) a category. */
export async function descendantIds(rootId: Types.ObjectId | string): Promise<Types.ObjectId[]> {
  const all = await Category.find({ isActive: true }, { _id: 1, parent: 1 }).lean();
  const out: Types.ObjectId[] = [];
  const walk = (id: string) => {
    const hit = all.find((c) => String(c._id) === id);
    if (hit) out.push(hit._id);
    all.filter((c) => String(c.parent) === id).forEach((c) => walk(String(c._id)));
  };
  walk(String(rootId));
  return out;
}

r.get('/categories', async (_req, res) => {
  const cats = await Category.find({ isActive: true }).sort({ sortOrder: 1, name: 1 }).lean();
  const counts = await Product.aggregate([{ $match: { isActive: true, onlineVisible: true } }, { $group: { _id: '$category', n: { $sum: 1 } } }]);
  const byId = new Map(counts.map((c) => [String(c._id), c.n]));
  res.json({ categories: cats.map((c) => ({ ...c, productCount: byId.get(String(c._id)) || 0 })) });
});

r.get('/stores', async (_req, res) => {
  res.json({ stores: await Location.find({ type: 'store', isActive: true }, 'name code phone address').sort({ name: 1 }).lean() });
});

/** Active website coupons for the offers strip (codes are public by design). */
r.get('/offers', async (_req, res) => {
  const now = new Date();
  const items = await Coupon.find({ isActive: true, channels: 'online', $and: [{ $or: [{ startsAt: null }, { startsAt: { $lte: now } }] }, { $or: [{ endsAt: null }, { endsAt: { $gte: now } }] }] }, 'code description type value maxDiscount minOrder firstOrderOnly usageLimit usedCount').sort({ createdAt: -1 }).limit(10).lean();
  res.json({ offers: items.filter((c) => !c.usageLimit || c.usedCount < c.usageLimit).map(({ usageLimit: _l, usedCount: _u, ...c }) => c) });
});

r.get('/brands', async (_req, res) => {
  res.json({ brands: await Brand.find({ isActive: true }).sort({ name: 1 }).lean() });
});

const SORTS: Record<string, Record<string, 1 | -1>> = {
  newest: { createdAt: -1 },
  price_asc: { minPrice: 1 },
  price_desc: { minPrice: -1 },
  popular: { soldCount: -1 },
  rating: { ratingAvg: -1, ratingCount: -1 },
  name: { name: 1 },
};

r.get('/products', async (req, res) => {
  const q = z
    .object({
      q: z.string().trim().max(100).optional(),
      category: z.string().optional(),
      brand: z.string().optional(),
      minPrice: z.coerce.number().optional(),
      maxPrice: z.coerce.number().optional(),
      featured: z.string().optional(),
      inStock: z.string().optional(),
      sort: z.enum(Object.keys(SORTS) as [string, ...string[]]).default('newest'),
      page: z.coerce.number().int().min(1).default(1),
      limit: z.coerce.number().int().min(1).max(60).default(24),
    })
    .parse(req.query);
  const match: Record<string, unknown> = { isActive: true, onlineVisible: true };
  let category = null;
  if (q.category) {
    category = await Category.findOne({ slug: q.category, isActive: true }).lean();
    if (!category) throw new HttpError(404, 'Category not found');
    match.category = { $in: await descendantIds(category._id) };
  }
  if (q.brand) {
    const brands = await Brand.find({ slug: { $in: q.brand.split(',') } }, { _id: 1 }).lean();
    match.brand = { $in: brands.map((b) => b._id) };
  }
  if (q.q) {
    const rx = new RegExp(escapeRegex(q.q), 'i');
    match.$or = [{ name: rx }, { tags: rx }, { 'variants.sku': q.q.toUpperCase() }, { shortDescription: rx }];
  }
  if (q.featured) match.isFeatured = true;
  const pipeline: PipelineStage[] = [{ $match: match }, { $addFields: { minPrice: { $min: '$variants.price' }, maxMrp: { $max: '$variants.mrp' } } }];
  const price: Record<string, number> = {};
  if (q.minPrice !== undefined) price.$gte = q.minPrice;
  if (q.maxPrice !== undefined) price.$lte = q.maxPrice;
  if (Object.keys(price).length) pipeline.push({ $match: { minPrice: price } } as PipelineStage);
  if (q.inStock) {
    const loc = await onlineLocation();
    pipeline.push({ $lookup: { from: 'inventories', let: { skus: '$variants.sku' }, pipeline: [{ $match: { $expr: { $and: [{ $in: ['$sku', '$$skus'] }, { $eq: ['$location', loc._id] }, { $gt: ['$qty', 0] }] } } }, { $limit: 1 }], as: 'stockHit' } }, { $match: { 'stockHit.0': { $exists: true } } });
  }
  const [result] = await Product.aggregate([
    ...pipeline,
    {
      $facet: {
        items: [{ $sort: { ...SORTS[q.sort], _id: 1 } }, { $skip: (q.page - 1) * q.limit }, { $limit: q.limit }, { $project: { description: 0, seo: 0, 'variants.costPrice': 0 } }],
        total: [{ $count: 'n' }],
        priceRange: [{ $group: { _id: null, min: { $min: '$minPrice' }, max: { $max: '$minPrice' } } }],
      },
    },
  ]);
  const items = result.items as { variants: { sku: string; mrp: number; price: number }[] }[];
  const loc = await optionalOnlineLocation();
  const stock = loc ? await Inventory.find({ location: loc._id, sku: { $in: items.flatMap((p) => p.variants.map((v) => v.sku)) } }).lean() : [];
  const qty = new Map(stock.map((s) => [s.sku, s.qty]));
  res.json({
    category,
    items: items.map((p) => ({ ...p, inStock: p.variants.some((v) => (qty.get(v.sku) || 0) > 0) })),
    total: result.total[0]?.n || 0,
    page: q.page,
    pages: Math.ceil((result.total[0]?.n || 0) / q.limit),
    priceRange: result.priceRange[0] || { min: 0, max: 0 },
  });
});

r.get('/products/:slug', async (req, res) => {
  const p = await Product.findOne({ slug: req.params.slug, isActive: true, onlineVisible: true }).populate('category', 'name slug parent').populate('brand', 'name slug').select('-variants.costPrice');
  if (!p) throw new HttpError(404, 'Product not found');
  const loc = await optionalOnlineLocation();
  const stock = loc ? await Inventory.find({ location: loc._id, sku: { $in: p.variants.map((v) => v.sku) } }).lean() : [];
  const qty = new Map(stock.map((s) => [s.sku, s.qty]));
  const reviews = await Review.find({ product: p._id, status: 'approved' }).sort({ createdAt: -1 }).limit(20).lean();
  const selectRel = 'name slug images variants.price variants.mrp ratingAvg ratingCount';
  const sameCat = await Product.find({ category: p.category, _id: { $ne: p._id }, isActive: true, onlineVisible: true })
    .sort({ soldCount: -1 })
    .limit(8)
    .select(selectRel)
    .lean();
  let related = sameCat;
  if (related.length < 8) {
    const exclude = [p._id, ...related.map((x) => x._id)];
    const catObj = p.category as unknown as { parent?: Types.ObjectId | null } | null;
    if (catObj?.parent) {
      const siblingIds = await Category.find({ parent: catObj.parent, isActive: true }).distinct('_id');
      const fromSiblings = await Product.find({ category: { $in: siblingIds }, _id: { $nin: exclude }, isActive: true, onlineVisible: true })
        .sort({ soldCount: -1 })
        .limit(8 - related.length)
        .select(selectRel)
        .lean();
      related = [...related, ...fromSiblings];
      exclude.push(...fromSiblings.map((x) => x._id));
    }
    if (related.length < 8) {
      const more = await Product.find({ _id: { $nin: exclude }, isActive: true, onlineVisible: true })
        .sort({ soldCount: -1, createdAt: -1 })
        .limit(8 - related.length)
        .select(selectRel)
        .lean();
      related = [...related, ...more];
    }
  }
  const crumbs = [];
  let cur = p.category as unknown as { _id: Types.ObjectId; name: string; slug: string; parent?: Types.ObjectId | null } | null;
  while (cur) {
    crumbs.unshift({ name: cur.name, slug: cur.slug });
    cur = cur.parent ? await Category.findById(cur.parent, 'name slug parent').lean() : null;
  }
  res.json({
    product: { ...p.toJSON(), variants: p.variants.filter((v) => v.isActive).map((v) => ({ ...v.toJSON(), stock: qty.get(v.sku) || 0 })) },
    breadcrumbs: crumbs,
    reviews,
    related,
  });
});

r.get('/pincode/:pin', async (req, res) => {
  const pin = String(req.params.pin);
  if (!/^[1-9]\d{5}$/.test(pin)) throw new HttpError(400, 'Enter a valid 6-digit pincode');
  const loc = await onlineLocation();
  const s = await getSettings();
  const r2 = await serviceability(loc.address?.pincode || '380001', pin, Number(req.query.weight) || 0.5, true);
  const fastest = [...r2.couriers].sort((a, b) => a.estimatedDays - b.estimatedDays)[0];
  res.json({ pincode: pin, serviceable: r2.serviceable, cod: r2.couriers.some((c) => c.cod) && Boolean(s.cod?.enabled), estimatedDays: fastest?.estimatedDays || null, etd: fastest?.etd || '' });
});

r.post('/cart/quote', optionalAuth, async (req, res) => {
  const body = z
    .object({ items: z.array(z.object({ sku: z.string(), qty: z.number().int().min(1).max(100) })).max(50), couponCode: z.string().optional(), shipState: z.string().optional(), paymentMethod: z.enum(['razorpay', 'cod']).optional() })
    .parse(req.body);
  if (!body.items.length) return res.json({ quote: null });
  const s = await getSettings();
  const quote = await buildQuote(body.items, { channel: 'online', settings: s, couponCode: body.couponCode, userId: req.user?._id, shipState: body.shipState, paymentMethod: body.paymentMethod });
  const loc = await onlineLocation();
  const stock = await Inventory.find({ location: loc._id, sku: { $in: quote.lines.map((l) => l.sku) } }).lean();
  const qty = new Map(stock.map((x) => [x.sku, x.qty]));
  res.json({ quote: { ...quote, lines: quote.lines.map((l) => ({ ...l, available: qty.get(l.sku) || 0 })) } });
});

export default r;
