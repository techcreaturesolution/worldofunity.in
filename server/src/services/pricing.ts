import type { Types } from 'mongoose';
import type { OrderStatus } from '../models/constants.js';
import { Coupon, type CouponDoc } from '../models/Coupon.js';
import { Order } from '../models/Order.js';
import { Product, variantLabel } from '../models/Product.js';
import type { SettingsAttrs } from '../models/Settings.js';
import { HttpError } from '../utils/httpError.js';
import { round2, splitGst } from '../utils/money.js';

export interface CartInput {
  sku: string;
  qty: number;
}

export interface PricedLine {
  product: Types.ObjectId;
  category: Types.ObjectId;
  sku: string;
  name: string;
  variant: string;
  image: string;
  hsn: string;
  qty: number;
  mrp: number;
  price: number;
  gstRate: number;
  codAllowed: boolean;
  weightGrams: number;
  dimensions: { length: number; breadth: number; height: number };
  discount: number;
  total: number;
  taxable: number;
  tax: number;
}

/** Resolves SKUs to current catalogue prices. Duplicate SKUs are merged. */
export async function priceLines(items: CartInput[], channel: 'online' | 'pos'): Promise<PricedLine[]> {
  const merged = new Map<string, number>();
  for (const i of items) {
    const sku = String(i.sku).trim().toUpperCase();
    const qty = Math.floor(Number(i.qty));
    if (!sku || !(qty > 0)) throw new HttpError(400, 'Each item needs a SKU and a quantity of at least 1');
    merged.set(sku, (merged.get(sku) || 0) + qty);
  }
  if (!merged.size) throw new HttpError(400, 'Cart is empty');
  const products = await Product.find({ 'variants.sku': { $in: [...merged.keys()] } });
  const lines: PricedLine[] = [];
  for (const [sku, qty] of merged) {
    const p = products.find((x) => x.variants.some((v) => v.sku === sku));
    const v = p?.variants.find((x) => x.sku === sku);
    if (!p || !v || !p.isActive || !v.isActive || (channel === 'online' && !p.onlineVisible)) throw new HttpError(400, `Item ${sku} is no longer available`);
    const total = round2(v.price * qty);
    lines.push({
      product: p._id,
      category: p.category as Types.ObjectId,
      sku,
      name: p.name,
      variant: variantLabel(v.options as Map<string, string>),
      image: p.images[0] || '',
      hsn: p.hsn || '',
      qty,
      mrp: v.mrp,
      price: v.price,
      gstRate: p.gstRate,
      codAllowed: p.codAllowed,
      weightGrams: v.weightGrams || 0,
      dimensions: { length: p.dimensions?.length || 20, breadth: p.dimensions?.breadth || 15, height: p.dimensions?.height || 5 },
      discount: 0,
      total,
      ...splitGst(total, p.gstRate),
    });
  }
  return lines;
}

export async function validateCoupon(code: string, lines: PricedLine[], opts: { userId?: Types.ObjectId | string; channel: 'online' | 'pos' }): Promise<{ coupon: CouponDoc; eligible: number }> {
  const coupon = await Coupon.findOne({ code: code.trim().toUpperCase() });
  const now = new Date();
  if (!coupon || !coupon.isActive) throw new HttpError(400, 'Invalid coupon code');
  if (!coupon.channels.includes(opts.channel)) throw new HttpError(400, 'This coupon is not valid here');
  if ((coupon.startsAt && coupon.startsAt > now) || (coupon.endsAt && coupon.endsAt < now)) throw new HttpError(400, 'This coupon has expired or is not active yet');
  if (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit) throw new HttpError(400, 'This coupon has been fully used');
  const cats = coupon.categories.map(String);
  const eligible = round2(lines.filter((l) => !cats.length || cats.includes(String(l.category))).reduce((s, l) => s + l.price * l.qty, 0));
  if (!eligible) throw new HttpError(400, 'This coupon does not apply to the items in your cart');
  if (eligible < coupon.minOrder) throw new HttpError(400, `Add items worth ₹${round2(coupon.minOrder - eligible)} more to use this coupon`);
  if (opts.userId) {
    const live = { user: opts.userId as Types.ObjectId, status: { $nin: ['cancelled', 'pending_payment'] as OrderStatus[] } };
    if (coupon.perUserLimit && (await Order.countDocuments({ ...live, couponCode: coupon.code })) >= coupon.perUserLimit) throw new HttpError(400, 'You have already used this coupon');
    if (coupon.firstOrderOnly && (await Order.exists(live))) throw new HttpError(400, 'This coupon is only for your first order');
  } else if (coupon.firstOrderOnly || coupon.perUserLimit) {
    if (opts.channel === 'online') throw new HttpError(401, 'Sign in to use this coupon');
  }
  return { coupon, eligible };
}

export interface Quote {
  lines: PricedLine[];
  subtotal: number;
  mrpTotal: number;
  discount: number;
  couponCode: string;
  couponMessage: string;
  shippingCharge: number;
  codCharge: number;
  codAvailable: boolean;
  codReason: string;
  taxTotal: number;
  interState: boolean;
  total: number;
  weightKg: number;
}

/** Shares a discount across lines in proportion to their value, then recomputes GST per line. */
function allocateDiscount(lines: PricedLine[], discount: number, eligibleSkus: Set<string>) {
  const base = lines.filter((l) => eligibleSkus.has(l.sku));
  const value = base.reduce((s, l) => s + l.price * l.qty, 0);
  let left = discount;
  base.forEach((l, idx) => {
    const share = idx === base.length - 1 ? round2(left) : round2((discount * l.price * l.qty) / value);
    left = round2(left - share);
    l.discount = share;
  });
  for (const l of lines) {
    l.total = round2(l.price * l.qty - l.discount);
    Object.assign(l, splitGst(l.total, l.gstRate));
  }
}

export async function buildQuote(
  items: CartInput[],
  opts: {
    channel: 'online' | 'pos';
    settings: SettingsAttrs;
    couponCode?: string;
    userId?: Types.ObjectId | string;
    shipState?: string;
    paymentMethod?: string;
    manualDiscount?: number;
    strictCoupon?: boolean;
  },
): Promise<Quote> {
  const lines = await priceLines(items, opts.channel);
  const subtotal = round2(lines.reduce((s, l) => s + l.price * l.qty, 0));
  const mrpTotal = round2(lines.reduce((s, l) => s + l.mrp * l.qty, 0));
  let discount = 0;
  let couponCode = '';
  let couponMessage = '';
  let freeShipping = false;
  let eligibleSkus = new Set(lines.map((l) => l.sku));
  if (opts.couponCode) {
    try {
      const { coupon, eligible } = await validateCoupon(opts.couponCode, lines, opts);
      const cats = coupon.categories.map(String);
      eligibleSkus = new Set(lines.filter((l) => !cats.length || cats.includes(String(l.category))).map((l) => l.sku));
      if (coupon.type === 'percent') {
        discount = round2((eligible * coupon.value) / 100);
        if (coupon.maxDiscount) discount = Math.min(discount, coupon.maxDiscount);
      } else if (coupon.type === 'flat') discount = Math.min(coupon.value, eligible);
      else freeShipping = true;
      couponCode = coupon.code;
      couponMessage = coupon.type === 'free_shipping' ? 'Free shipping applied' : `You saved ₹${discount}`;
    } catch (e) {
      if (opts.strictCoupon) throw e;
      couponMessage = (e as Error).message;
    }
  }
  if (opts.manualDiscount) {
    discount = round2(Math.min(subtotal, discount + Math.max(0, opts.manualDiscount)));
    eligibleSkus = new Set(lines.map((l) => l.sku));
  }
  allocateDiscount(lines, discount, eligibleSkus);
  const afterDiscount = round2(subtotal - discount);
  const s = opts.settings;
  let shippingCharge = 0;
  if (opts.channel === 'online' && !freeShipping && !(s.shipping?.freeAbove && afterDiscount >= s.shipping.freeAbove)) shippingCharge = s.shipping?.flatCharge || 0;
  const cod = s.cod;
  let codReason = '';
  if (opts.channel !== 'online') codReason = 'Not applicable';
  else if (!cod?.enabled) codReason = 'Cash on Delivery is currently unavailable';
  else if (lines.some((l) => !l.codAllowed)) codReason = 'Some items in your cart are prepaid only';
  else if (cod.maxOrder && afterDiscount + shippingCharge > cod.maxOrder) codReason = `Cash on Delivery is available for orders up to ₹${cod.maxOrder}`;
  else if (cod.minOrder && afterDiscount < cod.minOrder) codReason = `Cash on Delivery needs a minimum order of ₹${cod.minOrder}`;
  const codAvailable = !codReason;
  const codCharge = opts.paymentMethod === 'cod' && codAvailable ? cod?.charge || 0 : 0;
  const taxTotal = round2(lines.reduce((sum, l) => sum + l.tax, 0));
  const interState = Boolean(opts.shipState && s.state && opts.shipState.trim().toLowerCase() !== s.state.trim().toLowerCase());
  const weightKg = Math.max(0.1, round2(lines.reduce((sum, l) => sum + l.weightGrams * l.qty, 0) / 1000));
  return { lines, subtotal, mrpTotal, discount, couponCode, couponMessage, shippingCharge, codCharge, codAvailable, codReason, taxTotal, interState, total: round2(afterDiscount + shippingCharge + codCharge), weightKg };
}
