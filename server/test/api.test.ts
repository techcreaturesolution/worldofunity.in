import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import mongoose from 'mongoose';

process.env.NODE_ENV = 'test';
const uri = process.env.MONGO_URI_TEST || 'mongodb://127.0.0.1:27017/worldofunity_test';
process.env.MONGO_URI = uri;
process.env.UPLOAD_DIR = process.env.UPLOAD_DIR || '/tmp/wou-test-uploads';
process.env.SHIPROCKET_WEBHOOK_TOKEN = 'test-courier-token';

const { createApp } = await import('../src/app.js');
const { seedDemo, DEMO_PASSWORD, OWNER_EMAIL, CUSTOMER_EMAIL, STAFF } = await import('../scripts/seed-demo.js');

let server: Server | undefined;
let base = '';
let skip = false;
let ids: { warehouse: string; store1: string; store2: string };

before(async () => {
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 2000 });
  } catch {
    skip = true;
    return;
  }
  const seeded = await seedDemo();
  ids = { warehouse: String(seeded.warehouse._id), store1: String(seeded.store1._id), store2: String(seeded.store2._id) };
  server = createApp().listen(0);
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
});

after(async () => {
  server?.close();
  if (!skip) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Json = any;

async function call(token: string | null | undefined, method: string, path: string, body?: unknown, headers: Record<string, string> = {}): Promise<{ status: number; data: Json; headers: Headers }> {
  const h: Record<string, string> = { ...headers };
  if (token) h.Authorization = `Bearer ${token}`;
  let payload: RequestInit['body'];
  if (body instanceof FormData) payload = body;
  else if (body !== undefined) {
    h['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  const r = await fetch(`${base}${path}`, { method, headers: h, body: payload });
  const text = await r.text();
  let data: Json = text;
  try {
    data = JSON.parse(text);
  } catch {
    /* csv / pdf */
  }
  return { status: r.status, data, headers: r.headers };
}
const ok = (r: { status: number; data: Json }, status = 200) => assert.equal(r.status, status, JSON.stringify(r.data));
const login = async (l: string) => {
  const r = await call(null, 'POST', '/auth/login', { login: l, password: DEMO_PASSWORD });
  ok(r);
  return r.data.token as string;
};
const stockOf = async (token: string, location: string, sku: string) => {
  const r = await call(token, 'GET', `/admin/inventory/stock?location=${location}&q=${sku}`);
  ok(r);
  return r.data.items.find((i: Json) => i.sku === sku)?.qty as number;
};

test('storefront: categories, filters, product page, pincode, quote with coupons', async (t) => {
  if (skip) return t.skip('MongoDB not available');
  const cats = await call(null, 'GET', '/shop/categories');
  ok(cats);
  assert.ok(cats.data.categories.some((c: Json) => c.slug === 'fashion'));
  const fashion = await call(null, 'GET', '/shop/products?category=fashion&sort=price_asc');
  ok(fashion);
  assert.ok(fashion.data.total >= 5, 'parent category includes sub-category products');
  assert.ok(fashion.data.items[0].minPrice <= fashion.data.items[1].minPrice);
  const hidden = await call(null, 'GET', '/shop/products?q=gift');
  assert.equal(hidden.data.total, 0, 'offline-only items are hidden online');
  const p = await call(null, 'GET', '/shop/products/unity-classic-cotton-t-shirt');
  ok(p);
  assert.equal(p.data.product.variants.length, 8);
  assert.equal(p.data.product.variants[0].costPrice, undefined, 'cost price is not public');
  assert.deepEqual(p.data.breadcrumbs.map((b: Json) => b.slug), ['fashion', 'men']);
  const pin = await call(null, 'GET', '/shop/pincode/400001');
  ok(pin);
  assert.equal(pin.data.serviceable, true);

  const items = [{ sku: 'WOU-TS-BLK-M', qty: 2 }];
  const q1 = await call(null, 'POST', '/shop/cart/quote', { items, shipState: 'Maharashtra' });
  ok(q1);
  assert.equal(q1.data.quote.subtotal, 998);
  assert.equal(q1.data.quote.shippingCharge, 60, 'below the free-shipping threshold');
  assert.equal(q1.data.quote.interState, true);
  assert.equal(q1.data.quote.taxTotal, 47.52, '5% GST included in 998');
  const guest = await call(null, 'POST', '/shop/cart/quote', { items: [{ sku: 'WOU-EB-PRO', qty: 1 }], couponCode: 'FLAT100' });
  assert.match(guest.data.quote.couponMessage, /Sign in/);
  const cust = await login(CUSTOMER_EMAIL);
  const q2 = await call(cust, 'POST', '/shop/cart/quote', { items: [{ sku: 'WOU-EB-PRO', qty: 1 }], couponCode: 'FLAT100' });
  assert.equal(q2.data.quote.discount, 100);
  assert.equal(q2.data.quote.total, 2399);
  const q3 = await call(cust, 'POST', '/shop/cart/quote', { items, couponCode: 'FLAT100' });
  assert.equal(q3.data.quote.discount, 0);
  assert.match(q3.data.quote.couponMessage, /more to use/);
  const q4 = await call(null, 'POST', '/shop/cart/quote', { items: [{ sku: 'WOU-PB-10K', qty: 1 }], paymentMethod: 'cod' });
  assert.equal(q4.data.quote.codAvailable, false, 'prepaid-only product');
});

test('COD checkout → ship via courier (demo) → delivered → return → refund and restock', async (t) => {
  if (skip) return t.skip('MongoDB not available');
  const cust = await login(CUSTOMER_EMAIL);
  const owner = await login(OWNER_EMAIL);
  const before = await stockOf(owner, ids.warehouse, 'WOU-EB-PRO');
  const profile = await call(cust, 'GET', '/account/profile');
  const addressId = profile.data.addresses[0]._id;
  const placed = await call(cust, 'POST', '/orders', { items: [{ sku: 'WOU-EB-PRO', qty: 2 }], addressId, paymentMethod: 'cod', couponCode: 'WELCOME10' });
  ok(placed, 201);
  const o = placed.data.order;
  assert.equal(o.status, 'placed');
  assert.equal(o.discount, 200, '10% capped at 200');
  assert.equal(o.codCharge, 40);
  assert.equal(o.total, 4998 - 200 + 40);
  assert.equal(await stockOf(owner, ids.warehouse, 'WOU-EB-PRO'), before - 2);
  const again = await call(cust, 'POST', '/shop/cart/quote', { items: [{ sku: 'WOU-EB-PRO', qty: 1 }], couponCode: 'WELCOME10' });
  assert.match(again.data.quote.couponMessage, /already used|first order/);

  const orderMgr = await login(STAFF.orders);
  ok(await call(orderMgr, 'POST', `/admin/orders/${o._id}/status`, { status: 'confirmed' }));
  const couriers = await call(orderMgr, 'GET', `/admin/orders/${o._id}/couriers`);
  ok(couriers);
  assert.ok(couriers.data.couriers.length > 0);
  const shipped = await call(orderMgr, 'POST', `/admin/orders/${o._id}/ship`, { courierId: couriers.data.couriers[0].courierId });
  ok(shipped);
  assert.match(shipped.data.order.shipment.awb, /^DEMOAWB/);
  assert.equal(shipped.data.order.status, 'packed');
  const cantCancel = await call(cust, 'POST', `/orders/${o._id}/cancel`, { reason: 'changed mind' });
  assert.equal(cantCancel.status, 400);
  ok(await call(orderMgr, 'POST', `/admin/orders/${o._id}/demo-courier`, { status: 'IN TRANSIT' }));
  const awb = shipped.data.order.shipment.awb;
  assert.equal((await call(null, 'POST', '/webhooks/courier', { awb, current_status: 'OUT FOR DELIVERY' }, { 'x-api-key': 'wrong' })).status, 401);
  ok(await call(null, 'POST', '/webhooks/courier', { awb, current_status: 'DELIVERED', scans: [{ location: 'Mumbai', date: new Date().toISOString() }] }, { 'x-api-key': 'test-courier-token' }));
  const delivered = await call(cust, 'GET', `/orders/${o._id}`);
  assert.equal(delivered.data.order.status, 'delivered');
  assert.equal(delivered.data.order.paymentStatus, 'paid', 'COD collected on delivery');
  assert.equal(delivered.data.canReturn, true);
  const inv = await call(cust, 'GET', `/orders/${o._id}/invoice`);
  ok(inv);
  assert.equal(inv.headers.get('content-type'), 'application/pdf');

  ok(await call(cust, 'POST', `/orders/${o._id}/return`, { reason: 'Did not fit well' }));
  const ret = await call(orderMgr, 'POST', `/admin/orders/${o._id}/return`, { items: [{ sku: 'WOU-EB-PRO', qty: 1 }], refundRef: 'UPI-123' });
  ok(ret);
  assert.equal(ret.data.order.status, 'delivered', 'partial return');
  assert.equal(ret.data.order.refundedTotal, 2399, 'one unit of 4798 after discount');
  assert.equal(ret.data.order.paymentStatus, 'partially_refunded');
  assert.equal(await stockOf(owner, ids.warehouse, 'WOU-EB-PRO'), before - 1);

  const rev = await call(cust, 'POST', '/account/reviews', { product: o.items[0].product, rating: 5, title: 'Great', comment: 'Love it' });
  ok(rev, 201);
  assert.equal(rev.data.review.verifiedPurchase, true);
  const pm = await login(STAFF.product);
  ok(await call(pm, 'POST', `/admin/reviews/${rev.data.review._id}`, { status: 'approved' }));
  const page = await call(null, 'GET', '/shop/products/wireless-earbuds-pro');
  assert.equal(page.data.product.ratingCount, 1);
});

test('Razorpay (demo) checkout, pay, cancel with refund; unpaid orders release stock', async (t) => {
  if (skip) return t.skip('MongoDB not available');
  const cust = await login(CUSTOMER_EMAIL);
  const owner = await login(OWNER_EMAIL);
  const sku = 'WOU-SPK-10';
  const before = await stockOf(owner, ids.warehouse, sku);
  const address = { name: 'Asha', phone: '9876543210', line1: '5 MG Road', city: 'Ahmedabad', state: 'Gujarat', pincode: '380009' };
  const r1 = await call(cust, 'POST', '/orders', { items: [{ sku, qty: 1 }], address, paymentMethod: 'razorpay' });
  ok(r1, 201);
  assert.equal(r1.data.order.status, 'pending_payment');
  assert.equal(r1.data.order.interState, false);
  assert.equal(r1.data.razorpay.demo, true);
  assert.equal(await stockOf(owner, ids.warehouse, sku), before - 1, 'stock held while paying');
  const bad = await call(cust, 'POST', `/orders/${r1.data.order._id}/verify-payment`, { razorpay_order_id: r1.data.razorpay.orderId, razorpay_payment_id: 'pay_x', razorpay_signature: 'nope' });
  assert.equal(bad.status, 400);
  const paid = await call(cust, 'POST', `/orders/${r1.data.order._id}/demo-pay`, {});
  ok(paid);
  assert.equal(paid.data.order.status, 'placed');
  assert.equal(paid.data.order.paymentStatus, 'paid');
  const cancelled = await call(cust, 'POST', `/orders/${r1.data.order._id}/cancel`, { reason: 'Ordered by mistake' });
  ok(cancelled);
  assert.equal(cancelled.data.order.status, 'cancelled');
  assert.equal(cancelled.data.order.paymentStatus, 'refunded');
  assert.equal(await stockOf(owner, ids.warehouse, sku), before);

  const r2 = await call(cust, 'POST', '/orders', { items: [{ sku, qty: 3 }], address, paymentMethod: 'razorpay' });
  ok(r2, 201);
  const { Order } = await import('../src/models/Order.js');
  await Order.collection.updateOne({ _id: new mongoose.Types.ObjectId(String(r2.data.order._id)) }, { $set: { createdAt: new Date(Date.now() - 2 * 3600 * 1000) } });
  const { expireUnpaidOrders } = await import('../src/services/orders.js');
  assert.equal(await expireUnpaidOrders(), 1);
  assert.equal(await stockOf(owner, ids.warehouse, sku), before);

  const tooMany = await call(cust, 'POST', '/orders', { items: [{ sku, qty: 99 }], address, paymentMethod: 'razorpay' });
  assert.equal(tooMany.status, 409);
  assert.equal(await stockOf(owner, ids.warehouse, sku), before);
  const wh = await call(null, 'POST', '/webhooks/razorpay', { event: 'payment.captured' }, { 'x-razorpay-signature': 'x' });
  assert.equal(wh.status, 400);
});

test('staff roles: owner adds a product manager; permissions and store scoping are enforced', async (t) => {
  if (skip) return t.skip('MongoDB not available');
  const owner = await login(OWNER_EMAIL);
  const roles = await call(owner, 'GET', '/admin/roles');
  ok(roles);
  const pmRole = roles.data.roles.find((r: Json) => r.name === 'Product Manager');
  ok(await call(owner, 'POST', '/admin/staff', { name: 'New PM', email: 'pm2@worldofunity.in', role: pmRole._id, password: 'Secret@123' }), 201);
  const pm = (await call(null, 'POST', '/auth/login', { login: 'pm2@worldofunity.in', password: 'Secret@123' })).data;
  assert.ok(pm.user.permissions.includes('catalog.manage'));
  assert.ok(!pm.user.permissions.includes('orders.manage'));
  const cats = await call(pm.token, 'GET', '/admin/catalog/categories');
  const men = cats.data.categories.find((c: Json) => c.slug === 'men');
  const created = await call(pm.token, 'POST', '/admin/catalog/products', {
    name: 'Linen Shirt',
    category: men._id,
    gstRate: 5,
    hsn: '6205',
    optionNames: ['Size'],
    variants: [
      { sku: 'WOU-LN-M', options: { Size: 'M' }, mrp: 1999, price: 1499 },
      { sku: 'WOU-LN-L', options: { Size: 'L' }, mrp: 1999, price: 1499 },
    ],
    openingStock: { [ids.warehouse]: 7 },
  });
  ok(created, 201);
  assert.equal(created.data.product.slug, 'linen-shirt');
  const dup = await call(pm.token, 'POST', '/admin/catalog/products', { name: 'Dup', category: men._id, variants: [{ sku: 'wou-ln-m', mrp: 10, price: 10 }] });
  assert.equal(dup.status, 409);
  assert.equal(await stockOf(pm.token, ids.warehouse, 'WOU-LN-L'), 7);
  assert.equal((await call(pm.token, 'GET', '/admin/orders')).status, 403);
  assert.equal((await call(pm.token, 'GET', '/admin/staff')).status, 403);

  const cashier = await login(STAFF.cashier);
  assert.equal((await call(cashier, 'POST', '/admin/catalog/products', {})).status, 403);
  assert.equal((await call(cashier, 'GET', `/admin/pos/products?location=${ids.store2}&q=WOU-GIFT`)).status, 403, 'cashier only bills at assigned store');
  const cust = await login(CUSTOMER_EMAIL);
  assert.equal((await call(cust, 'GET', '/admin/dashboard')).status, 403);
  const dash = await call(owner, 'GET', '/admin/dashboard');
  ok(dash);
  assert.equal(dash.data.providers.razorpay, 'demo');
});

test('offline store: POS split payment with change, return, day summary, stock transfer, reports', async (t) => {
  if (skip) return t.skip('MongoDB not available');
  const cashier = await login(STAFF.cashier);
  const found = await call(cashier, 'GET', `/admin/pos/products?location=${ids.store1}&q=8909000000001`);
  ok(found);
  assert.equal(found.data.exact, true);
  assert.equal(found.data.items[0].sku, 'WOU-GIFT');
  const items = [{ sku: 'WOU-GIFT', qty: 2 }, { sku: 'WOU-FW-150', qty: 1 }];
  const short = await call(cashier, 'POST', '/admin/pos/sales', { location: ids.store1, items, payments: [{ method: 'cash', amount: 100 }] });
  assert.equal(short.status, 400);
  const sale = await call(cashier, 'POST', '/admin/pos/sales', { location: ids.store1, items, customer: { name: 'Walk In', mobile: '9811111111' }, payments: [{ method: 'upi', amount: 200 }, { method: 'cash', amount: 100 }] });
  ok(sale, 201);
  const o = sale.data.order;
  assert.equal(o.total, 299);
  assert.equal(o.changeDue, 1);
  assert.equal(o.status, 'completed');
  assert.match(o.number, /^WOUS/);
  const store = await login(STAFF.store);
  assert.equal(await stockOf(store, ids.store1, 'WOU-GIFT'), 8);
  const ret = await call(cashier, 'POST', `/admin/pos/sales/${o._id}/return`, { items: [{ sku: 'WOU-GIFT', qty: 1 }], refundMethod: 'cash', reason: 'Not needed' });
  ok(ret);
  assert.equal(ret.data.order.refundedTotal, 50);
  assert.equal(await stockOf(store, ids.store1, 'WOU-GIFT'), 9);
  const sum = await call(cashier, 'GET', `/admin/pos/summary?location=${ids.store1}`);
  ok(sum);
  assert.equal(sum.data.bills, 1);
  assert.equal(sum.data.byMethod.cash, 99);
  assert.equal(sum.data.byMethod.upi, 200);
  assert.equal(sum.data.expectedCash, 49);

  const owner = await login(OWNER_EMAIL);
  const tr = await call(owner, 'POST', '/admin/inventory/transfers', { from: ids.warehouse, to: ids.store2, items: [{ sku: 'WOU-KD-24', qty: 5 }] });
  ok(tr, 201);
  assert.equal(await stockOf(owner, ids.warehouse, 'WOU-KD-24'), 20);
  assert.equal(await stockOf(owner, ids.store2, 'WOU-KD-24'), 6, 'in transit until received');
  ok(await call(owner, 'POST', `/admin/inventory/transfers/${tr.data.transfer._id}/receive`, {}));
  assert.equal(await stockOf(owner, ids.store2, 'WOU-KD-24'), 11);
  assert.equal((await call(store, 'POST', '/admin/inventory/transfers', { from: ids.store2, to: ids.store1, items: [{ sku: 'WOU-KD-24', qty: 1 }] })).status, 403, 'store manager limited to own store');
  ok(await call(store, 'POST', '/admin/inventory/stock/adjust', { location: ids.store1, mode: 'set', items: [{ sku: 'WOU-KD-24', qty: 3 }], note: 'Count' }));
  assert.equal(await stockOf(store, ids.store1, 'WOU-KD-24'), 3);
  const low = await call(store, 'GET', `/admin/inventory/stock?location=${ids.store1}&low=1`);
  assert.ok(low.data.items.some((i: Json) => i.sku === 'WOU-KD-24'));

  const rep = await call(owner, 'GET', '/admin/reports/sales');
  ok(rep);
  assert.ok(rep.data.rows.some((r: Json) => r.channel === 'pos'));
  const gst = await call(owner, 'GET', '/admin/reports/gst');
  ok(gst);
  assert.ok(gst.data.rows.length > 0);
  const csv = await call(owner, 'GET', '/admin/orders/export');
  ok(csv);
  assert.match(csv.data, /^number,date,channel/);
  const audit = await call(owner, 'GET', '/admin/audit');
  assert.ok(audit.data.items.some((a: Json) => a.action === 'transfer.receive'));
});
