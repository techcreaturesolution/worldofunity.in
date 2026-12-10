import bcrypt from 'bcryptjs';
import fs from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';
import { pathToFileURL } from 'node:url';
import { uploadRoot } from '../src/middleware/upload.js';
import { Brand } from '../src/models/Brand.js';
import { Category } from '../src/models/Category.js';
import { Coupon } from '../src/models/Coupon.js';
import { Location } from '../src/models/Location.js';
import { Product } from '../src/models/Product.js';
import { Role } from '../src/models/Role.js';
import { Settings } from '../src/models/Settings.js';
import { User } from '../src/models/User.js';
import { setStock } from '../src/services/stock.js';
import { slugify } from '../src/utils/money.js';
import { ensureRoles } from './roles.js';

export const DEMO_PASSWORD = 'Demo@1234';
export const OWNER_EMAIL = 'admin@worldofunity.in';
export const CUSTOMER_EMAIL = 'customer@worldofunity.in';
export const STAFF = {
  product: 'products@worldofunity.in',
  orders: 'orders@worldofunity.in',
  store: 'store@worldofunity.in',
  cashier: 'cashier@worldofunity.in',
};

const COLOURS = ['#0ea5e9', '#f97316', '#22c55e', '#a855f7', '#ef4444', '#14b8a6', '#eab308', '#6366f1'];

function demoImage(name: string, i: number): string {
  const file = `demo-${slugify(name)}.svg`;
  const c = COLOURS[i % COLOURS.length];
  const words = name.split(' ');
  const lines = [words.slice(0, 2).join(' '), words.slice(2, 4).join(' ')].filter(Boolean);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 600 600"><rect width="600" height="600" fill="${c}"/><circle cx="300" cy="250" r="120" fill="#ffffff" opacity=".25"/>${lines.map((l, k) => `<text x="300" y="${440 + k * 50}" font-family="Arial,sans-serif" font-size="40" font-weight="700" fill="#fff" text-anchor="middle">${l.replace(/&/g, '&amp;')}</text>`).join('')}</svg>`;
  fs.writeFileSync(path.join(uploadRoot, file), svg);
  return `/uploads/${file}`;
}

type V = { sku: string; options?: Record<string, string>; mrp: number; price: number; costPrice?: number; barcode?: string; weightGrams?: number };
type P = { name: string; cat: string; brand?: string; gst?: number; hsn: string; short: string; tags?: string[]; featured?: boolean; optionNames?: string[]; variants: V[]; codAllowed?: boolean; onlineVisible?: boolean };

const CATEGORIES: [string, string | null][] = [
  ['Fashion', null],
  ['Men', 'Fashion'],
  ['Women', 'Fashion'],
  ['Kids', 'Fashion'],
  ['Electronics', null],
  ['Mobile Accessories', 'Electronics'],
  ['Audio', 'Electronics'],
  ['Home & Kitchen', null],
  ['Cookware', 'Home & Kitchen'],
  ['Home Decor', 'Home & Kitchen'],
  ['Beauty & Personal Care', null],
  ['Grocery & Gourmet', null],
];

const sizes = (base: string, list: string[], mrp: number, price: number, colour?: string): V[] =>
  list.map((s, i) => ({ sku: `${base}-${s}`, options: (colour ? { Colour: colour, Size: s } : { Size: s }) as Record<string, string>, mrp, price, costPrice: Math.round(price * 0.55), barcode: `890${base.replace(/\D/g, '').padStart(4, '0')}${String(i).padStart(5, '0')}`.slice(0, 13), weightGrams: 300 }));

const PRODUCTS: P[] = [
  { name: 'Unity Classic Cotton T-Shirt', cat: 'Men', brand: 'Unity Basics', gst: 5, hsn: '6109', short: '100% combed cotton, regular fit', tags: ['tshirt', 'cotton'], featured: true, optionNames: ['Colour', 'Size'], variants: [...sizes('WOU-TS-BLK', ['S', 'M', 'L', 'XL'], 799, 499, 'Black'), ...sizes('WOU-TS-WHT', ['S', 'M', 'L', 'XL'], 799, 499, 'White')] },
  { name: 'Slim Fit Denim Jeans', cat: 'Men', brand: 'Unity Basics', gst: 12, hsn: '6203', short: 'Stretch denim, mid-rise', tags: ['jeans', 'denim'], optionNames: ['Size'], variants: sizes('WOU-JN', ['30', '32', '34', '36'], 1999, 1299) },
  { name: 'Printed Rayon Kurti', cat: 'Women', brand: 'Rang', gst: 5, hsn: '6211', short: 'Breathable rayon, festive print', tags: ['kurti', 'ethnic'], featured: true, optionNames: ['Size'], variants: sizes('WOU-KR', ['S', 'M', 'L', 'XL'], 1499, 899) },
  { name: 'Banarasi Silk Saree', cat: 'Women', brand: 'Rang', gst: 5, hsn: '5007', short: 'Pure silk with zari border', tags: ['saree', 'silk'], variants: [{ sku: 'WOU-SR-RED', options: { Colour: 'Red' }, mrp: 6999, price: 4999, costPrice: 3000, barcode: '8901000000101', weightGrams: 800 }, { sku: 'WOU-SR-GRN', options: { Colour: 'Green' }, mrp: 6999, price: 4999, costPrice: 3000, barcode: '8901000000102', weightGrams: 800 }], optionNames: ['Colour'] },
  { name: 'Kids Cartoon Hoodie', cat: 'Kids', brand: 'Unity Basics', gst: 12, hsn: '6110', short: 'Soft fleece, ages 4-12', tags: ['hoodie', 'kids'], optionNames: ['Size'], variants: sizes('WOU-KH', ['4Y', '6Y', '8Y', '10Y'], 1199, 749) },
  { name: '20W Fast Charger USB-C', cat: 'Mobile Accessories', brand: 'VoltX', gst: 18, hsn: '8504', short: 'PD 3.0, BIS certified', tags: ['charger', 'usb-c'], featured: true, variants: [{ sku: 'WOU-CHG-20W', mrp: 1499, price: 699, costPrice: 350, barcode: '8902000000011', weightGrams: 150 }] },
  { name: 'Braided USB-C Cable 1.5m', cat: 'Mobile Accessories', brand: 'VoltX', gst: 18, hsn: '8544', short: 'Nylon braided, 60W', tags: ['cable'], variants: [{ sku: 'WOU-CBL-C15', mrp: 599, price: 299, costPrice: 120, barcode: '8902000000028', weightGrams: 80 }] },
  { name: '10000mAh Power Bank', cat: 'Mobile Accessories', brand: 'VoltX', gst: 18, hsn: '8507', short: 'Slim, 22.5W fast charging', tags: ['power bank'], variants: [{ sku: 'WOU-PB-10K', options: { Colour: 'Black' }, mrp: 2499, price: 1299, costPrice: 700, barcode: '8902000000035', weightGrams: 250 }, { sku: 'WOU-PB-10K-BLU', options: { Colour: 'Blue' }, mrp: 2499, price: 1299, costPrice: 700, barcode: '8902000000042', weightGrams: 250 }], optionNames: ['Colour'], codAllowed: false },
  { name: 'Wireless Earbuds Pro', cat: 'Audio', brand: 'SoundWave', gst: 18, hsn: '8518', short: 'ANC, 30h battery, low latency', tags: ['earbuds', 'bluetooth'], featured: true, variants: [{ sku: 'WOU-EB-PRO', mrp: 4999, price: 2499, costPrice: 1300, barcode: '8903000000017', weightGrams: 120 }] },
  { name: 'Portable Bluetooth Speaker', cat: 'Audio', brand: 'SoundWave', gst: 18, hsn: '8518', short: '10W, IPX6 waterproof', tags: ['speaker'], variants: [{ sku: 'WOU-SPK-10', mrp: 2999, price: 1599, costPrice: 900, barcode: '8903000000024', weightGrams: 450 }] },
  { name: 'Non-Stick Kadai 24cm', cat: 'Cookware', brand: 'Rasoi', gst: 12, hsn: '7323', short: 'Induction friendly, 3-layer coating', tags: ['kadai', 'cookware'], variants: [{ sku: 'WOU-KD-24', mrp: 1899, price: 1199, costPrice: 650, barcode: '8904000000016', weightGrams: 1200 }] },
  { name: 'Stainless Steel Pressure Cooker 5L', cat: 'Cookware', brand: 'Rasoi', gst: 12, hsn: '7615', short: 'ISI marked, 5 year warranty', tags: ['cooker'], featured: true, variants: [{ sku: 'WOU-PC-5L', mrp: 3499, price: 2299, costPrice: 1400, barcode: '8904000000023', weightGrams: 2500 }] },
  { name: 'Brass Diya Set of 4', cat: 'Home Decor', brand: 'Rang', gst: 12, hsn: '7419', short: 'Handcrafted, festive decor', tags: ['diya', 'festive'], variants: [{ sku: 'WOU-DY-4', mrp: 999, price: 649, costPrice: 300, barcode: '8905000000015', weightGrams: 600 }] },
  { name: 'Aloe Vera Face Wash 150ml', cat: 'Beauty & Personal Care', brand: 'PureLeaf', gst: 18, hsn: '3304', short: 'Paraben free, all skin types', tags: ['face wash'], variants: [{ sku: 'WOU-FW-150', mrp: 299, price: 199, costPrice: 80, barcode: '8906000000014', weightGrams: 200 }] },
  { name: 'Cold Pressed Groundnut Oil 1L', cat: 'Grocery & Gourmet', brand: 'PureLeaf', gst: 5, hsn: '1508', short: 'Wood pressed, unrefined', tags: ['oil', 'groundnut'], variants: [{ sku: 'WOU-GO-1L', mrp: 399, price: 329, costPrice: 220, barcode: '8907000000013', weightGrams: 1000 }] },
  { name: 'Store Gift Wrap', cat: 'Home Decor', gst: 18, hsn: '4823', short: 'Available at our stores', tags: ['gift'], variants: [{ sku: 'WOU-GIFT', mrp: 50, price: 50, costPrice: 15, barcode: '8909000000001', weightGrams: 50 }], onlineVisible: false },
];

/** Wipes the database and loads demo data. Development/test only. */
export async function seedDemo() {
  if (process.env.NODE_ENV === 'production') throw new Error('Refusing to seed demo data in production');
  await Promise.all(Object.values(mongoose.models).map((m) => m.deleteMany({})));
  await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()));
  fs.mkdirSync(uploadRoot, { recursive: true });
  await ensureRoles();
  const roles = Object.fromEntries((await Role.find().lean()).map((r) => [r.name, r._id]));
  await Settings.create({
    _id: 'store',
    gstin: '24ABCDE1234F1Z5',
    phone: '+91 98765 43210',
    address: 'World of Unity, CG Road, Ahmedabad, Gujarat 380009',
    state: 'Gujarat',
    banners: [
      { image: '', title: 'Festive Sale is live', subtitle: 'Up to 50% off on fashion and home', link: '/category/fashion' },
      { image: '', title: 'Gadgets you will love', subtitle: 'Earbuds, chargers and more', link: '/category/electronics' },
    ],
  });
  const warehouse = await Location.create({ name: 'Main Warehouse', code: 'WH1', type: 'warehouse', fulfilsOnline: true, shiprocketPickup: 'Primary', phone: '9876543210', address: { line1: 'Plot 12, GIDC Naroda', city: 'Ahmedabad', state: 'Gujarat', pincode: '382330' } });
  const store1 = await Location.create({ name: 'CG Road Store', code: 'ST1', type: 'store', phone: '9876500001', address: { line1: 'Shop 4, CG Road', city: 'Ahmedabad', state: 'Gujarat', pincode: '380009' } });
  const store2 = await Location.create({ name: 'Surat Store', code: 'ST2', type: 'store', phone: '9876500002', address: { line1: 'Ring Road', city: 'Surat', state: 'Gujarat', pincode: '395002' } });

  const hash = await bcrypt.hash(DEMO_PASSWORD, 10);
  await User.create([
    { name: 'Store Owner', email: OWNER_EMAIL, mobile: '9000000001', kind: 'staff', isOwner: true, role: roles.Administrator, passwordHash: hash },
    { name: 'Priya (Products)', email: STAFF.product, mobile: '9000000002', kind: 'staff', role: roles['Product Manager'], passwordHash: hash },
    { name: 'Rahul (Orders)', email: STAFF.orders, mobile: '9000000003', kind: 'staff', role: roles['Order Manager'], passwordHash: hash },
    { name: 'Meena (Store Manager)', email: STAFF.store, mobile: '9000000004', kind: 'staff', role: roles['Store Manager'], locations: [store1._id], passwordHash: hash },
    { name: 'Amit (Cashier)', email: STAFF.cashier, mobile: '9000000005', kind: 'staff', role: roles.Cashier, locations: [store1._id], passwordHash: hash },
    {
      name: 'Demo Customer',
      email: CUSTOMER_EMAIL,
      mobile: '9123456789',
      kind: 'customer',
      passwordHash: hash,
      addresses: [{ label: 'Home', name: 'Demo Customer', phone: '9123456789', line1: '21, Shanti Nagar', city: 'Mumbai', state: 'Maharashtra', pincode: '400001', isDefault: true }],
    },
  ]);

  const catIds: Record<string, mongoose.Types.ObjectId> = {};
  for (const [i, [name, parent]] of CATEGORIES.entries()) {
    const c = await Category.create({ name, slug: slugify(name), parent: parent ? catIds[parent] : null, sortOrder: i, image: parent ? '' : demoImage(name, i) });
    catIds[name] = c._id;
  }
  const brandIds: Record<string, mongoose.Types.ObjectId> = {};
  for (const name of [...new Set(PRODUCTS.map((p) => p.brand).filter(Boolean))] as string[]) brandIds[name] = (await Brand.create({ name, slug: slugify(name) }))._id;

  for (const [i, p] of PRODUCTS.entries()) {
    const prod = await Product.create({
      name: p.name,
      slug: slugify(p.name),
      shortDescription: p.short,
      description: `${p.short}.\n\nQuality checked by World of Unity. Easy returns within 7 days of delivery.`,
      category: catIds[p.cat],
      brand: p.brand ? brandIds[p.brand] : null,
      images: [demoImage(p.name, i)], 
      tags: p.tags || [],
      
      hsn: p.hsn,
      gstRate: p.gst ?? 18,
      optionNames: p.optionNames || [],
      variants: p.variants,
      isFeatured: Boolean(p.featured),
      codAllowed: p.codAllowed ?? true,
      onlineVisible: p.onlineVisible ?? true,
      soldCount: (PRODUCTS.length - i) * 3,
    });
    for (const [j, v] of prod.variants.entries()) {
      await setStock(warehouse._id, { product: prod._id, sku: v.sku, qty: j === 3 ? 2 : 25 }, { reason: 'opening' });
      await setStock(store1._id, { product: prod._id, sku: v.sku, qty: 10 }, { reason: 'opening' });
      await setStock(store2._id, { product: prod._id, sku: v.sku, qty: 6 }, { reason: 'opening' });
    }
  }

  await Coupon.create([
    { code: 'WELCOME10', description: '10% off your first order (up to ₹200)', type: 'percent', value: 10, maxDiscount: 200, firstOrderOnly: true, perUserLimit: 1 },
    { code: 'FLAT100', description: '₹100 off on orders above ₹999', type: 'flat', value: 100, minOrder: 999, perUserLimit: 5, channels: ['online', 'pos'] },
    { code: 'FREESHIP', description: 'Free shipping on any order', type: 'free_shipping', perUserLimit: 3 },
  ]);
  return { warehouse, store1, store2 };
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const { connectDb } = await import('../src/config/db.js');
  await connectDb();
  await seedDemo();
  console.log(`Seeded. Owner ${OWNER_EMAIL}, customer ${CUSTOMER_EMAIL}, staff ${Object.values(STAFF).join(', ')}; password ${DEMO_PASSWORD}`);
  await mongoose.disconnect();
}
