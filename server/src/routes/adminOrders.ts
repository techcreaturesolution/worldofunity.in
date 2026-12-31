import { Router } from 'express';
import { z } from 'zod';
import { env, shipwayLive } from '../config/env.js';
import { requirePerm } from '../middleware/auth.js';
import { ORDER_FLOW, ORDER_STATUS, PERMISSIONS, type OrderStatus } from '../models/constants.js';
import { Location } from '../models/Location.js';
import { Order, type OrderDoc } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { getSettings } from '../models/Settings.js';
import { User } from '../models/User.js';
import { audit } from '../services/audit.js';
import { invoicePdf } from '../services/invoice.js';
import { applyCourierStatus, cancelOrder, completeReturn, refundOrder, setStatus } from '../services/orders.js';
import { assignAwb, createShipment, generateLabel, schedulePickup, serviceability, trackAwb } from '../services/shipway.js';
import { toCsv } from '../utils/csv.js';
import { HttpError } from '../utils/httpError.js';
import { escapeRegex, istDayRange } from '../utils/money.js';

const r = Router();
const orders = requirePerm(PERMISSIONS.ORDERS);
const shipping = requirePerm(PERMISSIONS.SHIPPING);

const listQuery = z.object({
  q: z.string().trim().optional(),
  status: z.string().optional(),
  channel: z.enum(['online', 'pos']).optional(),
  paymentMethod: z.string().optional(),
  paymentStatus: z.string().optional(),
  location: z.string().optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  needsShipment: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

function filterOf(q: z.infer<typeof listQuery>) {
  const f: Record<string, unknown> = {};
  if (q.status) f.status = { $in: q.status.split(',') };
  if (q.channel) f.channel = q.channel;
  if (q.paymentMethod) f.paymentMethod = q.paymentMethod;
  if (q.paymentStatus) f.paymentStatus = q.paymentStatus;
  if (q.location) f.location = q.location;
  if (q.from || q.to) {
    const { start, end } = istDayRange(q.from, q.to);
    f.createdAt = { $gte: start, $lte: end };
  }
  if (q.needsShipment) Object.assign(f, { channel: 'online', status: { $in: ['placed', 'confirmed', 'packed'] }, 'shipment.awb': { $in: [null, ''] } });
  if (q.q) {
    const rx = new RegExp(escapeRegex(q.q), 'i');
    f.$or = [{ number: rx }, { 'customer.name': rx }, { 'customer.mobile': rx }, { 'customer.email': rx }, { 'shipment.awb': q.q }];
  }
  return f;
}

r.get('/export', requirePerm(PERMISSIONS.REPORTS, PERMISSIONS.ORDERS), async (req, res) => {
  const q = listQuery.parse(req.query);
  const items = await Order.find(filterOf(q)).sort({ createdAt: -1 }).limit(20000).populate('location', 'code').lean();
  const rows = items.map((o) => [o.number, o.createdAt, o.channel, (o.location as unknown as { code: string })?.code, o.customer?.name, o.customer?.mobile, o.items.reduce((s, i) => s + i.qty, 0), o.subtotal, o.discount, o.shippingCharge, o.codCharge, o.taxTotal, o.total, o.refundedTotal, o.paymentMethod, o.paymentStatus, o.status, o.shipment?.courier, o.shipment?.awb, o.shippingAddress?.city, o.shippingAddress?.state, o.shippingAddress?.pincode]);
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="orders.csv"');
  res.send(toCsv(['number', 'date', 'channel', 'location', 'customer', 'mobile', 'units', 'subtotal', 'discount', 'shipping', 'cod_charge', 'gst', 'total', 'refunded', 'payment_method', 'payment_status', 'status', 'courier', 'awb', 'city', 'state', 'pincode'], rows));
});

r.use(requirePerm(PERMISSIONS.ORDERS, PERMISSIONS.SHIPPING));

r.get('/', async (req, res) => {
  const q = listQuery.parse(req.query);
  const f = filterOf(q);
  const [items, total] = await Promise.all([
    Order.find(f).sort({ createdAt: -1 }).skip((q.page - 1) * q.limit).limit(q.limit).populate('location', 'name code').select('-timeline -items.image').lean(),
    Order.countDocuments(f),
  ]);
  res.json({ items, total, page: q.page, pages: Math.ceil(total / q.limit) });
});

const load = async (id: unknown): Promise<OrderDoc> => {
  const o = await Order.findById(id);
  if (!o) throw new HttpError(404, 'Order not found');
  return o;
};

r.get('/:id', async (req, res) => {
  const order = await Order.findById(req.params.id).populate('location', 'name code address shipwayWarehouseId').populate('cashier', 'name').populate('timeline.by', 'name');
  if (!order) throw new HttpError(404, 'Order not found');
  const customerOrders = order.user ? await Order.countDocuments({ user: order.user }) : 0;
  res.json({ order, customerOrders, nextStatuses: ORDER_FLOW[order.status as OrderStatus] || [], courierDemo: !shipwayLive() });
});

r.get('/:id/invoice', async (req, res) => {
  const order = await load(req.params.id);
  const pdf = await invoicePdf(order, await getSettings(), await Location.findById(order.location).lean());
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="invoice-${order.number}.pdf"`);
  res.send(pdf);
});

r.post('/:id/status', orders, async (req, res) => {
  const body = z.object({ status: z.enum(ORDER_STATUS), note: z.string().max(300).default('') }).parse(req.body);
  const order = await load(req.params.id);
  if (order.channel !== 'online') throw new HttpError(400, 'Store sales have no delivery status');
  if (body.status === 'cancelled') throw new HttpError(400, 'Use cancel to cancel an order');
  if (!(ORDER_FLOW[order.status as OrderStatus] || []).includes(body.status)) throw new HttpError(400, `Cannot change ${order.status} to ${body.status}`);
  if (body.status === 'returned') throw new HttpError(400, 'Use "Receive return" to restock and refund');
  const from = order.status;
  await setStatus(order, body.status, body.note, req.user._id);
  await audit(req, 'order.status', 'Order', order._id, `${order.number}: ${from} → ${body.status}`);
  res.json({ order });
});

r.post('/:id/cancel', orders, async (req, res) => {
  const { reason } = z.object({ reason: z.string().trim().min(3).max(300) }).parse(req.body);
  const order = await load(req.params.id);
  if (order.channel !== 'online') throw new HttpError(400, 'Use POS return for store sales');
  const { refundError } = await cancelOrder(order, reason, req.user._id);
  await audit(req, 'order.cancel', 'Order', order._id, `${order.number}: ${reason}${refundError ? ` (refund failed: ${refundError})` : ''}`);
  res.json({ order, ...(refundError ? { refundError } : {}) });
});

r.post('/:id/return', orders, async (req, res) => {
  const body = z
    .object({ items: z.array(z.object({ sku: z.string(), qty: z.number().int().min(1) })).optional(), refundAmount: z.number().min(0).optional(), refundRef: z.string().max(100).default(''), restock: z.boolean().default(true) })
    .parse(req.body);
  const order = await load(req.params.id);
  if (order.channel !== 'online') throw new HttpError(400, 'Use POS return for store sales');
  await completeReturn(order, body.items, { refundAmount: body.refundAmount, refundRef: body.refundRef, by: req.user._id, restock: body.restock });
  await audit(req, 'order.return', 'Order', order._id, `${order.number} return received`);
  res.json({ order });
});

r.post('/:id/reject-return', orders, async (req, res) => {
  const { note } = z.object({ note: z.string().trim().min(3).max(300) }).parse(req.body);
  const order = await load(req.params.id);
  if (order.status !== 'return_requested') throw new HttpError(400, 'No return request on this order');
  await setStatus(order, 'delivered', `Return rejected: ${note}`, req.user._id);
  await audit(req, 'order.return_reject', 'Order', order._id, `${order.number}: ${note}`);
  res.json({ order });
});

r.post('/:id/refund', orders, async (req, res) => {
  const body = z.object({ amount: z.number().positive(), reason: z.string().trim().min(3).max(300), ref: z.string().max(100).default('') }).parse(req.body);
  const order = await load(req.params.id);
  if (!['paid', 'partially_refunded'].includes(order.paymentStatus)) throw new HttpError(400, 'Order has no captured payment to refund');
  await refundOrder(order, body.amount, body.reason, req.user._id, body.ref);
  await audit(req, 'order.refund', 'Order', order._id, `${order.number}: ₹${body.amount}`);
  res.json({ order });
});

r.post('/:id/note', orders, async (req, res) => {
  const { note } = z.object({ note: z.string().trim().min(1).max(500) }).parse(req.body);
  const order = await load(req.params.id);
  order.timeline.push({ status: 'note', note, at: new Date(), by: req.user._id });
  await order.save();
  res.json({ order });
});

/* ---------- Shipway shipments ---------- */
async function pickupFor(order: OrderDoc) {
  const loc = await Location.findById(order.location);
  if (!loc) throw new HttpError(400, 'Fulfilment location missing');
  if (shipwayLive() && !loc.shipwayWarehouseId && !env.shipway.warehouseId) {
    throw new HttpError(400, `Set the Shipway warehouse ID for ${loc.name} under Stores (or SHIPWAY_WAREHOUSE_ID in server .env)`);
  }
  return loc;
}

r.get('/:id/couriers', shipping, async (req, res) => {
  const q = z
    .object({
      weightKg: z.coerce.number().min(0.05).max(1000).optional(),
      length: z.coerce.number().min(0.5).max(500).optional(),
      breadth: z.coerce.number().min(0.5).max(500).optional(),
      height: z.coerce.number().min(0.5).max(500).optional(),
    })
    .parse(req.query);
  const order = await load(req.params.id);
  const loc = await pickupFor(order);
  res.json(
    await serviceability(
      loc.address?.pincode || '',
      order.shippingAddress?.pincode || '',
      q.weightKg || order.shipment?.weightKg || 0.5,
      order.paymentMethod === 'cod',
      { length: q.length, breadth: q.breadth, height: q.height },
    ),
  );
});

r.post('/:id/ship', shipping, async (req, res) => {
  const body = z
    .object({
      autoGenerateAWB: z.boolean().default(true),
      carrier_id: z.number().int().positive().optional(),
      warehouse_id: z.union([z.string().trim().min(1), z.number().int().positive()]).optional(),
      return_warehouse_id: z.union([z.string().trim().min(1), z.number().int().positive()]).optional(),
      courierId: z.number().int().positive().optional(),
      length: z.number().min(0.5).optional(),
      breadth: z.number().min(0.5).optional(),
      height: z.number().min(0.5).optional(),
      weightKg: z.number().min(0.05).optional(),
      schedulePickup: z.boolean().default(true),
    })
    .parse(req.body);
  const order = await load(req.params.id);
  if (order.channel !== 'online') throw new HttpError(400, 'Only online orders are shipped');
  if (!['placed', 'confirmed', 'packed'].includes(order.status)) throw new HttpError(400, `Cannot ship an order that is ${order.status}`);
  if (order.shipment?.awb) throw new HttpError(400, 'AWB already assigned');

  const loc = await Location.findById(order.location);
  if (!loc) throw new HttpError(400, 'Fulfilment location missing');

  const autoGenerateAWB = body.autoGenerateAWB;
  const resolvedCarrierId = body.carrier_id ?? body.courierId;
  const resolvedWarehouseId = body.warehouse_id ?? (loc.shipwayWarehouseId || env.shipway.warehouseId || undefined);
  const resolvedReturnWarehouseId = body.return_warehouse_id ?? resolvedWarehouseId;

  if (autoGenerateAWB && shipwayLive()) {
    const missing: string[] = [];
    if (!resolvedCarrierId) missing.push('carrier_id');
    if (!resolvedWarehouseId) missing.push('warehouse_id');
    if (!resolvedReturnWarehouseId) missing.push('return_warehouse_id');
    if (missing.length) {
      throw new HttpError(400, `Missing required field(s) for Auto AWB: ${missing.join(', ')}`);
    }
  }

  const prods = await Product.find({ _id: { $in: order.items.map((i) => i.product) } }, 'dimensions').lean();
  const pkg = {
    length: body.length || Math.max(...prods.map((p) => p.dimensions?.length || 20)),
    breadth: body.breadth || Math.max(...prods.map((p) => p.dimensions?.breadth || 15)),
    height: body.height || prods.reduce((s, p) => s + (p.dimensions?.height || 5), 0),
    weightKg: body.weightKg || order.shipment?.weightKg || 0.5,
  };
  const customer = order.user ? await User.findById(order.user, 'email').lean() : null;

  // Case B: Push order only (without AWB) — strictly omits carrier_id, warehouse_id, return_warehouse_id.
  if (!autoGenerateAWB) {
    const pushed = await createShipment(
      order,
      { nickname: loc.name },
      pkg,
      customer?.email || '',
      undefined,
      { autoGenerateAWB: false },
    );
    order.set({
      'shipment.provider': 'shipway',
      'shipment.providerOrderId': pushed.providerOrderId,
      'shipment.shipmentId': pushed.shipmentId,
      'shipment.weightKg': pkg.weightKg,
      'shipment.status': 'ORDER PUSHED',
    });
    order.timeline.push({
      status: 'note',
      note: `Order pushed to Shipway (without AWB) · Ref ${pushed.providerOrderId}`,
      at: new Date(),
      by: req.user._id,
    });
    await order.save();
    await audit(req, 'shipment.push', 'Order', order._id, `${order.number}: pushed to Shipway without AWB (${pushed.providerOrderId})`);
    return res.json({
      order,
      autoGenerateAWB: false,
      message: `Order ${order.number} pushed to Shipway (New / Unassigned) without AWB.`,
    });
  }

  // Case A: Auto AWB & label generation — includes carrier_id, warehouse_id, and return_warehouse_id.
  let createdAwb = '';
  let createdLabelUrl = '';
  let createdCourier = '';
  let createdAwbError = '';
  let calledCreate = false;
  // In live mode, Shipway POST /v2orders always expects the full order payload (never a partial {order_id, carrier_id} retry).
  if (shipwayLive() || !order.shipment?.shipmentId) {
    calledCreate = true;
    const created = await createShipment(
      order,
      { nickname: loc.name, warehouseId: resolvedWarehouseId, returnWarehouseId: resolvedReturnWarehouseId },
      pkg,
      customer?.email || '',
      resolvedCarrierId,
      { autoGenerateAWB: true },
    );
    order.set({ 'shipment.provider': 'shipway', 'shipment.providerOrderId': created.providerOrderId, 'shipment.shipmentId': created.shipmentId, 'shipment.weightKg': pkg.weightKg });
    createdAwb = created.awb || '';
    createdLabelUrl = created.labelUrl || '';
    createdCourier = created.courier || '';
    createdAwbError = created.awbError || '';
    await order.save();
  }
  // Never call POST /v2orders a second time in live mode right after createShipment (prevents duplicate shipments / wallet charges).
  if (calledCreate && shipwayLive() && !createdAwb) {
    throw new HttpError(
      502,
      createdAwbError
        ? `Order pushed to Shipway, but AWB failed: ${createdAwbError}`
        : 'Order pushed to Shipway, but no AWB was returned. Check the Shipway dashboard and server logs before retrying.',
    );
  }
  const awb = createdAwb ? { awb: createdAwb, courier: createdCourier || order.shipment?.courier || 'Shipway Auto' } : await assignAwb(order.shipment!.shipmentId!, resolvedCarrierId);
  order.set({
    'shipment.awb': awb.awb,
    'shipment.courier': awb.courier,
    'shipment.status': 'AWB ASSIGNED',
    'shipment.trackingUrl': order.shipment?.trackingUrl || '',
    'shipment.labelUrl': createdLabelUrl || (await generateLabel(order.shipment!.shipmentId!).catch(() => '')),
  });
  if (['placed', 'confirmed'].includes(order.status)) {
    order.status = 'packed';
    order.timeline.push({ status: 'packed', note: `Courier ${awb.courier}, AWB ${awb.awb}`, at: new Date(), by: req.user._id });
  }
  await order.save();
  let pickupError = '';
  if (body.schedulePickup) {
    try {
      await schedulePickup(order.shipment!.shipmentId!);
      order.set('shipment.pickupScheduled', true);
      await order.save();
    } catch (e) {
      pickupError = (e as Error).message || 'Pickup scheduling failed';
      console.error('[shipway] manifest/pickup failed', order.number, pickupError);
      order.timeline.push({ status: 'note', note: `Pickup scheduling failed: ${pickupError}`, at: new Date(), by: req.user._id });
      await order.save();
    }
  }
  await audit(req, 'shipment.create', 'Order', order._id, `${order.number}: ${awb.courier} ${awb.awb}${pickupError ? ` (pickup failed: ${pickupError})` : ''}`);
  res.json({
    order,
    autoGenerateAWB: true,
    awb: awb.awb,
    courier: awb.courier,
    labelUrl: order.shipment?.labelUrl || '',
    message: `Shipment booked and AWB ${awb.awb} generated in Shipway.`,
    ...(pickupError ? { pickupError } : {}),
  });
});

r.post('/:id/pickup', shipping, async (req, res) => {
  const order = await load(req.params.id);
  if (!order.shipment?.shipmentId || !order.shipment.awb) throw new HttpError(400, 'Create the shipment first');
  await schedulePickup(order.shipment.shipmentId);
  order.set('shipment.pickupScheduled', true);
  await order.save();
  res.json({ order });
});

r.post('/:id/track', shipping, async (req, res) => {
  const order = await load(req.params.id);
  if (!order.shipment?.awb) throw new HttpError(400, 'No AWB on this order');
  const t = await trackAwb(order.shipment.awb);
  if (t.trackingUrl) order.set('shipment.trackingUrl', t.trackingUrl);
  if (t.etd) order.set('shipment.etd', t.etd);
  if (t.events.length) order.set('shipment.events', t.events);
  if (t.status) await applyCourierStatus(order, t.status, t.events[0]);
  else await order.save();
  res.json({ order });
});

/** Demo mode only: advances the parcel as if the courier had scanned it. */
r.post('/:id/demo-courier', shipping, async (req, res) => {
  if (shipwayLive()) throw new HttpError(404, 'Not available');
  const { status } = z.object({ status: z.enum(['PICKED UP', 'IN TRANSIT', 'OUT FOR DELIVERY', 'DELIVERED', 'RTO DELIVERED']) }).parse(req.body);
  const order = await load(req.params.id);
  if (!order.shipment?.awb) throw new HttpError(400, 'Create the shipment first');
  await applyCourierStatus(order, status, { location: 'Demo hub' });
  res.json({ order });
});

export default r;
