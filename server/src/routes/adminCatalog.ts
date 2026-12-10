import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { requirePerm } from '../middleware/auth.js';
import { csvUpload, imageUpload, storeUploadedImages } from '../middleware/upload.js';
import { Brand } from '../models/Brand.js';
import { Category } from '../models/Category.js';
import { PERMISSIONS } from '../models/constants.js';
import { Inventory } from '../models/Inventory.js';
import { Location } from '../models/Location.js';
import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { audit } from '../services/audit.js';
import { setStock } from '../services/stock.js';
import { parseCsv, toCsv } from '../utils/csv.js';
import { HttpError } from '../utils/httpError.js';
import { escapeRegex, slugify } from '../utils/money.js';

const r = Router();
r.use(requirePerm(PERMISSIONS.CATALOG, PERMISSIONS.INVENTORY, PERMISSIONS.POS));
const manage = requirePerm(PERMISSIONS.CATALOG);

async function uniqueSlug(model: mongoose.Model<{ slug: string }>, base: string, exceptId?: unknown): Promise<string> {
  const root = slugify(base);
  let slug = root;
  for (let i = 2; await model.exists({ slug, ...(exceptId ? { _id: { $ne: exceptId } } : {}) }); i += 1) slug = `${root}-${i}`;
  return slug;
}

r.post('/uploads', manage, imageUpload.array('files', 10), async (req, res) => {
  const files = (req.files as Express.Multer.File[]) || [];
  if (!files.length) throw new HttpError(400, 'Choose at least one image');
  const urls = await storeUploadedImages(files);
  res.status(201).json({ urls });
});

/* ---------- categories ---------- */
const categoryInput = z.object({
  name: z.string().trim().min(2).max(80),
  slug: z.string().trim().max(100).optional(),
  parent: z.string().nullable().optional(),
  description: z.string().max(2000).default(''),
  image: z.string().max(500).default(''),
  sortOrder: z.number().int().default(0),
  isActive: z.boolean().default(true),
  showInMenu: z.boolean().default(true),
});

r.get('/categories', async (_req, res) => {
  const cats = await Category.find().sort({ sortOrder: 1, name: 1 }).lean();
  const counts = await Product.aggregate([{ $group: { _id: '$category', n: { $sum: 1 } } }]);
  const byId = new Map(counts.map((c) => [String(c._id), c.n]));
  res.json({ categories: cats.map((c) => ({ ...c, productCount: byId.get(String(c._id)) || 0 })) });
});

async function checkParent(parent: string | null | undefined, selfId?: string) {
  if (!parent) return null;
  let cur = await Category.findById(parent).lean();
  if (!cur) throw new HttpError(400, 'Parent category not found');
  for (let depth = 0; cur; depth += 1) {
    if (selfId && String(cur._id) === selfId) throw new HttpError(400, 'A category cannot be placed under itself');
    if (depth > 4) throw new HttpError(400, 'Categories can be nested at most 5 levels deep');
    cur = cur.parent ? await Category.findById(cur.parent).lean() : null;
  }
  return parent;
}

r.post('/categories', manage, async (req, res) => {
  const body = categoryInput.parse(req.body);
  const cat = await Category.create({ ...body, parent: await checkParent(body.parent), slug: await uniqueSlug(Category as never, body.slug || body.name) });
  await audit(req, 'category.create', 'Category', cat._id, cat.name);
  res.status(201).json({ category: cat });
});

r.put('/categories/:id', manage, async (req, res) => {
  const body = categoryInput.parse(req.body);
  const cat = await Category.findById(req.params.id);
  if (!cat) throw new HttpError(404, 'Category not found');
  cat.set({ ...body, parent: await checkParent(body.parent, String(cat._id)), slug: await uniqueSlug(Category as never, body.slug || body.name, cat._id) });
  await cat.save();
  await audit(req, 'category.update', 'Category', cat._id, cat.name);
  res.json({ category: cat });
});

r.delete('/categories/:id', manage, async (req, res) => {
  if (await Product.exists({ category: req.params.id })) throw new HttpError(400, 'Move or delete the products in this category first');
  if (await Category.exists({ parent: req.params.id })) throw new HttpError(400, 'Delete or move its sub-categories first');
  const cat = await Category.findByIdAndDelete(req.params.id);
  await audit(req, 'category.delete', 'Category', req.params.id, cat?.name);
  res.json({ ok: true });
});

/* ---------- brands ---------- */
const brandInput = z.object({ name: z.string().trim().min(1).max(80), logo: z.string().max(500).default(''), isActive: z.boolean().default(true) });

r.get('/brands', async (_req, res) => {
  res.json({ brands: await Brand.find().sort({ name: 1 }).lean() });
});
r.post('/brands', manage, async (req, res) => {
  const body = brandInput.parse(req.body);
  const brand = await Brand.create({ ...body, slug: await uniqueSlug(Brand as never, body.name) });
  await audit(req, 'brand.create', 'Brand', brand._id, brand.name);
  res.status(201).json({ brand });
});
r.put('/brands/:id', manage, async (req, res) => {
  const body = brandInput.parse(req.body);
  const brand = await Brand.findByIdAndUpdate(req.params.id, { ...body, slug: await uniqueSlug(Brand as never, body.name, req.params.id) }, { returnDocument: 'after' });
  if (!brand) throw new HttpError(404, 'Brand not found');
  await audit(req, 'brand.update', 'Brand', brand._id, brand.name);
  res.json({ brand });
});
r.delete('/brands/:id', manage, async (req, res) => {
  if (await Product.exists({ brand: req.params.id })) throw new HttpError(400, 'This brand is used by products');
  await Brand.findByIdAndDelete(req.params.id);
  await audit(req, 'brand.delete', 'Brand', req.params.id);
  res.json({ ok: true });
});

/* ---------- products ---------- */
const variantInput = z.object({
  sku: z.string().trim().min(2).max(40).regex(/^[A-Za-z0-9._-]+$/, 'SKU may contain letters, digits, dot, dash and underscore'),
  barcode: z.string().trim().max(40).default(''),
  options: z.record(z.string(), z.string()).default({}),
  mrp: z.number().min(0),
  price: z.number().min(0),
  costPrice: z.number().min(0).default(0),
  weightGrams: z.number().min(0).default(500),
  isActive: z.boolean().default(true),
});

const productInput = z
  .object({
    name: z.string().trim().min(2).max(200),
    slug: z.string().trim().max(200).optional(),
    shortDescription: z.string().max(500).default(''),
    description: z.string().max(20000).default(''),
    category: z.string(),
    brand: z.string().nullable().optional(),
    images: z.array(z.string().max(500)).max(15).default([]),
    tags: z.array(z.string().trim().max(40)).max(30).default([]),
    hsn: z.string().trim().max(10).default(''),
    gstRate: z.union([z.literal(0), z.literal(3), z.literal(5), z.literal(12), z.literal(18), z.literal(28)]).default(18),
    optionNames: z.array(z.string().trim().max(30)).max(3).default([]),
    variants: z.array(variantInput).min(1).max(100),
    dimensions: z.object({ length: z.number().min(0.5), breadth: z.number().min(0.5), height: z.number().min(0.5) }).default({ length: 20, breadth: 15, height: 5 }),
    isActive: z.boolean().default(true),
    isFeatured: z.boolean().default(false),
    onlineVisible: z.boolean().default(true),
    codAllowed: z.boolean().default(true),
    returnable: z.boolean().default(true),
    seo: z.object({ title: z.string().max(200).default(''), description: z.string().max(500).default('') }).default({ title: '', description: '' }),
    /** Optional opening stock per location id (create only). */
    openingStock: z.record(z.string(), z.number().int().min(0)).optional(),
  })
  .superRefine((p, ctx) => {
    const skus = p.variants.map((v) => v.sku.toUpperCase());
    if (new Set(skus).size !== skus.length) ctx.addIssue({ code: 'custom', path: ['variants'], message: 'SKUs must be unique' });
    p.variants.forEach((v, i) => v.price > v.mrp && ctx.addIssue({ code: 'custom', path: ['variants', i, 'price'], message: 'Selling price cannot exceed MRP' }));
  });

async function assertSkusFree(skus: string[], exceptId?: unknown) {
  const clash = await Product.findOne({ 'variants.sku': { $in: skus.map((s) => s.toUpperCase()) }, ...(exceptId ? { _id: { $ne: exceptId } } : {}) }, 'name variants.sku').lean();
  if (clash) throw new HttpError(409, `SKU already used by "${clash.name}"`);
}

r.get('/products', async (req, res) => {
  const q = z.object({ q: z.string().optional(), category: z.string().optional(), status: z.enum(['active', 'inactive', 'all']).default('all'), page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(200).default(50) }).parse(req.query);
  const filter: Record<string, unknown> = {};
  if (q.q) {
    const rx = new RegExp(escapeRegex(q.q), 'i');
    filter.$or = [{ name: rx }, { 'variants.sku': rx }, { 'variants.barcode': q.q }];
  }
  if (q.category) {
    const allCats = await Category.find({}, { _id: 1, parent: 1 }).lean();
    const ids: unknown[] = [];
    const walk = (id: string) => {
      const hit = allCats.find((c) => String(c._id) === id);
      if (hit) ids.push(hit._id);
      allCats.filter((c) => String(c.parent) === id).forEach((c) => walk(String(c._id)));
    };
    walk(q.category);
    filter.category = { $in: ids.length ? ids : [q.category] };
  }
  if (q.status !== 'all') filter.isActive = q.status === 'active';
  const [items, total] = await Promise.all([
    Product.find(filter).populate('category', 'name').populate('brand', 'name').sort({ updatedAt: -1 }).skip((q.page - 1) * q.limit).limit(q.limit).lean(),
    Product.countDocuments(filter),
  ]);
  const stock = await Inventory.aggregate([{ $match: { product: { $in: items.map((p) => p._id) } } }, { $group: { _id: '$product', qty: { $sum: '$qty' } } }]);
  const byId = new Map(stock.map((s) => [String(s._id), s.qty]));
  res.json({ items: items.map((p) => ({ ...p, totalStock: byId.get(String(p._id)) || 0 })), total, page: q.page, pages: Math.ceil(total / q.limit) });
});

r.get('/products/export', manage, async (_req, res) => {
  const products = await Product.find().populate('category', 'slug').populate('brand', 'name').lean();
  const rows = products.flatMap((p) =>
    p.variants.map((v) => [v.sku, p.name, (p.category as unknown as { slug: string })?.slug, (p.brand as unknown as { name: string })?.name || '', Object.entries(v.options || {}).map(([k, x]) => `${k}=${x}`).join(';'), v.mrp, v.price, v.costPrice, p.gstRate, p.hsn, v.barcode, v.weightGrams, p.isActive ? 'yes' : 'no']),
  );
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="products.csv"');
  res.send(toCsv(['sku', 'name', 'category_slug', 'brand', 'options', 'mrp', 'price', 'cost_price', 'gst_rate', 'hsn', 'barcode', 'weight_grams', 'active'], rows));
});

/**
 * CSV import: one row per SKU. Rows sharing a name become variants of one product.
 * Existing SKUs are updated (price/MRP/cost/barcode/weight); new names create products.
 */
r.post('/products/import', manage, csvUpload.single('file'), async (req, res) => {
  if (!req.file) throw new HttpError(400, 'Upload a CSV file');
  const [header, ...rows] = parseCsv(req.file.buffer.toString('utf8'));
  const cols = (header || []).map((h) => h.trim().toLowerCase());
  const at = (row: string[], name: string) => (cols.indexOf(name) >= 0 ? (row[cols.indexOf(name)] || '').trim() : '');
  for (const need of ['sku', 'name', 'category_slug', 'mrp', 'price']) if (!cols.includes(need)) throw new HttpError(400, `Missing column: ${need}`);
  const errors: string[] = [];
  let created = 0;
  let updated = 0;
  const warehouse = await Location.findOne({ fulfilsOnline: true });
  for (const [idx, row] of rows.entries()) {
    const line = idx + 2;
    try {
      const sku = at(row, 'sku').toUpperCase();
      const mrp = Number(at(row, 'mrp'));
      const price = Number(at(row, 'price'));
      if (!sku || !(mrp >= 0) || !(price >= 0) || price > mrp) throw new Error('needs sku, and price <= mrp');
      const options = Object.fromEntries(
        at(row, 'options')
          .split(';')
          .map((kv) => kv.split('=').map((x) => x.trim()))
          .filter((kv) => kv.length === 2 && kv[0]),
      );
      const variant = { sku, mrp, price, costPrice: Number(at(row, 'cost_price')) || 0, barcode: at(row, 'barcode'), weightGrams: Number(at(row, 'weight_grams')) || 500, options, isActive: true };
      const existing = await Product.findOne({ 'variants.sku': sku });
      let productId;
      if (existing) {
        const v = existing.variants.find((x) => x.sku === sku)!;
        v.set({ mrp, price, costPrice: variant.costPrice, barcode: variant.barcode || v.barcode, weightGrams: variant.weightGrams });
        await existing.save();
        productId = existing._id;
        updated += 1;
      } else {
        const cat = await Category.findOne({ slug: at(row, 'category_slug') });
        if (!cat) throw new Error(`category "${at(row, 'category_slug')}" not found`);
        const brandName = at(row, 'brand');
        const brand = brandName ? ((await Brand.findOne({ name: brandName })) ?? (await Brand.create({ name: brandName, slug: await uniqueSlug(Brand as never, brandName) }))) : null;
        const name = at(row, 'name');
        const sameName = await Product.findOne({ name, category: cat._id });
        if (sameName) {
          sameName.variants.push(variant);
          Object.keys(options).forEach((k) => !sameName.optionNames.includes(k) && sameName.optionNames.push(k));
          await sameName.save();
          productId = sameName._id;
        } else {
          const gst = Number(at(row, 'gst_rate'));
          const p = await Product.create({ name, slug: await uniqueSlug(Product as never, name), category: cat._id, brand: brand?._id, hsn: at(row, 'hsn'), gstRate: [0, 3, 5, 12, 18, 28].includes(gst) ? gst : 18, optionNames: Object.keys(options), variants: [variant], isActive: at(row, 'active') !== 'no' });
          productId = p._id;
        }
        created += 1;
      }
      const stock = at(row, 'stock');
      if (stock !== '' && warehouse) await setStock(warehouse._id, { product: productId, sku, qty: Math.max(0, Math.floor(Number(stock))) }, { reason: 'adjustment', note: 'CSV import', by: req.user._id });
    } catch (e) {
      errors.push(`Row ${line}: ${(e as Error).message}`);
    }
  }
  await audit(req, 'product.import', 'Product', null, `${created} created, ${updated} updated, ${errors.length} errors`);
  res.json({ created, updated, errors });
});

r.get('/products/:id', async (req, res) => {
  const product = await Product.findById(req.params.id).lean();
  if (!product) throw new HttpError(404, 'Product not found');
  const stock = await Inventory.find({ product: product._id }).populate('location', 'name code type').lean();
  res.json({ product, stock });
});

r.post('/products', manage, async (req, res) => {
  const body = productInput.parse(req.body);
  await assertSkusFree(body.variants.map((v) => v.sku));
  if (!(await Category.exists({ _id: body.category }))) throw new HttpError(400, 'Category not found');
  const { openingStock, ...data } = body;
  const product = await Product.create({ ...data, brand: data.brand || null, slug: await uniqueSlug(Product as never, body.slug || body.name) });
  for (const [loc, qty] of Object.entries(openingStock || {})) {
    if (!mongoose.isValidObjectId(loc) || !(await Location.exists({ _id: loc }))) continue;
    for (const v of product.variants) await setStock(loc, { product: product._id, sku: v.sku, qty }, { reason: 'opening', ref: product.name, by: req.user._id });
  }
  await audit(req, 'product.create', 'Product', product._id, product.name);
  res.status(201).json({ product });
});

r.put('/products/:id', manage, async (req, res) => {
  const body = productInput.parse(req.body);
  const product = await Product.findById(req.params.id);
  if (!product) throw new HttpError(404, 'Product not found');
  await assertSkusFree(body.variants.map((v) => v.sku), product._id);
  const { openingStock: _o, ...data } = body;
  const removed = product.variants.map((v) => v.sku).filter((sku) => !body.variants.some((v) => v.sku.toUpperCase() === sku));
  if (removed.length && (await Inventory.exists({ sku: { $in: removed }, qty: { $ne: 0 } }))) throw new HttpError(400, `Set stock of ${removed.join(', ')} to 0 before removing (or mark the variant inactive)`);
  product.set({ ...data, brand: data.brand || null, slug: await uniqueSlug(Product as never, body.slug || body.name, product._id) });
  await product.save();
  if (removed.length) await Inventory.deleteMany({ sku: { $in: removed } });
  await audit(req, 'product.update', 'Product', product._id, product.name);
  res.json({ product });
});

r.delete('/products/:id', manage, async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) throw new HttpError(404, 'Product not found');
  if (await Order.exists({ 'items.product': product._id })) {
    product.isActive = false;
    await product.save();
    await audit(req, 'product.deactivate', 'Product', product._id, product.name);
    return res.json({ ok: true, deactivated: true, message: 'Product has orders, so it was deactivated instead of deleted' });
  }
  await Inventory.deleteMany({ product: product._id });
  await product.deleteOne();
  await audit(req, 'product.delete', 'Product', product._id, product.name);
  res.json({ ok: true });
});

export default r;
