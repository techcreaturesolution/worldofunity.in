import { Router } from 'express';
import { z } from 'zod';
import { env, shipwayLive } from '../config/env.js';
import { requirePerm } from '../middleware/auth.js';
import { imageUpload, storeUploadedImages } from '../middleware/upload.js';
import { PERMISSIONS } from '../models/constants.js';
import { Location } from '../models/Location.js';
import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { ACTIVE_RETURN_STATUSES, ReturnRequest } from '../models/ReturnRequest.js';
import { audit } from '../services/audit.js';
import { refundPayment } from '../services/razorpay.js';
import { applyReturnCourierStatus, calcReturnRefundAmount, notifyReturn, pushReturnTimeline } from '../services/returns.js';
import {
  cancelReturnShipment,
  createReturnShipment,
  createShipment,
  getRejectReasons,
  isShipwayTimeoutError,
  listCarriers,
  trackAwb,
} from '../services/shipway.js';
import { addStock } from '../services/stock.js';
import { HttpError } from '../utils/httpError.js';
import { escapeRegex, round2 } from '../utils/money.js';

const r = Router();
const manage = requirePerm(PERMISSIONS.ORDERS, PERMISSIONS.SHIPPING);
r.use(manage);

r.get('/reject-reasons', async (_req, res) => {
  res.json({ reasons: await getRejectReasons() });
});

r.get('/carriers', async (_req, res) => {
  const rows = await listCarriers();
  const carriers = rows
    .map((c) => {
      const id = String(c?.carrier_id ?? c?.courier_id ?? c?.id ?? '').trim();
      const name = String(c?.courier_name ?? c?.carrier_name ?? c?.name ?? (id ? `Carrier #${id}` : '')).trim();
      return { carrierId: id, name };
    })
    .filter((c) => c.carrierId);
  res.json({ carriers });
});

r.post('/uploads', imageUpload.array('files', 5), async (req, res) => {
  const files = (req.files as Express.Multer.File[]) || [];
  if (!files.length) throw new HttpError(400, 'Choose at least one photo');
  const urls = await storeUploadedImages(files);
  res.status(201).json({ urls });
});

r.get('/', async (req, res) => {
  const q = z
    .object({
      status: z.string().optional(),
      q: z.string().trim().optional(),
      page: z.coerce.number().int().min(1).default(1),
      limit: z.coerce.number().int().min(1).max(100).default(40),
    })
    .parse(req.query);
  const f: Record<string, unknown> = {};
  if (q.status) f.status = { $in: q.status.split(',') };
  if (q.q) {
    const rx = new RegExp(escapeRegex(q.q), 'i');
    f.$or = [{ number: rx }, { orderNumber: rx }, { 'customer.name': rx }, { 'customer.email': rx }, { 'shipway.awb': q.q }, { 'shipway.rmaNo': q.q }];
  }
  const [items, total] = await Promise.all([
    ReturnRequest.find(f).sort({ createdAt: -1 }).skip((q.page - 1) * q.limit).limit(q.limit).lean(),
    ReturnRequest.countDocuments(f),
  ]);
  res.json({ items, total, page: q.page, pages: Math.ceil(total / q.limit), courierDemo: !shipwayLive() });
});

r.get('/:id', async (req, res) => {
  const ret = await ReturnRequest.findById(req.params.id).populate('order', 'number status paymentMethod paymentStatus total refundedTotal razorpay deliveredAt shipment location').populate('timeline.by', 'name').populate('qc.by', 'name').populate('refund.by', 'name');
  if (!ret) throw new HttpError(404, 'Return request not found');
  res.json({ returnRequest: ret, courierDemo: !shipwayLive(), calculatedRefund: calcReturnRefundAmount(ret) });
});

/* ---------- Step 3A: Reject ---------- */
r.post('/:id/reject', async (req, res) => {
  const body = z.object({ reason: z.string().trim().min(3).max(300) }).parse(req.body);
  const ret = await ReturnRequest.findById(req.params.id);
  if (!ret) throw new HttpError(404, 'Return request not found');
  if (!['REQUESTED', 'PICKUP_QC_FAILED'].includes(ret.status)) {
    throw new HttpError(400, `Cannot reject a return in status ${ret.status}`);
  }
  if (ret.status === 'PICKUP_QC_FAILED' && ret.shipway?.rmaNo) {
    await cancelReturnShipment(ret.shipway.rmaNo, ret.orderNumber);
    ret.shipway.status = 'CANCELLED';
  }
  ret.status = 'REJECTED';
  ret.rejectReason = body.reason;
  ret.closedAt = new Date();
  pushReturnTimeline(ret, 'REJECTED', body.reason, req.user._id);
  await ret.save();

  const otherActive = await ReturnRequest.exists({ order: ret.order, _id: { $ne: ret._id }, status: { $in: ACTIVE_RETURN_STATUSES } });
  if (!otherActive) {
    await Order.updateOne({ _id: ret.order, status: 'return_requested' }, { $set: { status: 'delivered' } });
  }
  await notifyReturn(ret, 'rejected', `Your return request ${ret.number} for order ${ret.orderNumber} was rejected.\nReason: ${body.reason}`);
  await audit(req, 'return.reject', 'ReturnRequest', ret._id, `${ret.number}: ${body.reason}`);
  res.json({ returnRequest: ret });
});

/* ---------- Step 4: Approve & Create Reverse Pickup ---------- */
r.post('/:id/approve', async (req, res) => {
  const body = z
    .object({
      doorstepQc: z.boolean().default(false),
      qcRefImages: z.array(z.string().max(500)).max(5).default([]),
      carrierId: z.string().trim().max(30).optional(),
      weightKg: z.number().min(0.05).max(100).optional(),
      length: z.number().min(0.5).max(500).optional(),
      breadth: z.number().min(0.5).max(500).optional(),
      height: z.number().min(0.5).max(500).optional(),
    })
    .parse(req.body || {});

  // Atomic lock prevents double approval.
  const ret = await ReturnRequest.findOneAndUpdate(
    { _id: req.params.id, status: { $in: ['REQUESTED', 'PICKUP_QC_FAILED'] }, manualCheckRequired: { $ne: true } },
    { $set: { status: 'APPROVING' } },
    { returnDocument: 'after' },
  );
  if (!ret) {
    const existing = await ReturnRequest.findById(req.params.id, 'status manualCheckRequired').lean();
    if (!existing) throw new HttpError(404, 'Return request not found');
    if (existing.manualCheckRequired) throw new HttpError(409, 'This return timed out earlier — check Shipway dashboard manually before retrying.');
    throw new HttpError(409, `Return cannot be approved from status ${existing.status}`);
  }

  const order = await Order.findById(ret.order);
  if (!order) {
    ret.status = 'REQUESTED';
    await ret.save();
    throw new HttpError(404, 'Linked order not found');
  }

  const loc = await Location.findById(order.location).lean();
  const prods = await Product.find({ _id: { $in: ret.items.map((i) => i.product) } }, 'dimensions').lean();
  const pkg = {
    length: body.length || Math.max(...prods.map((p) => p.dimensions?.length || 20)),
    breadth: body.breadth || Math.max(...prods.map((p) => p.dimensions?.breadth || 15)),
    height: body.height || prods.reduce((s, p) => s + (p.dimensions?.height || 5), 0),
    weightKg: body.weightKg || order.shipment?.weightKg || 0.5,
  };
  const subtotalItems = round2(ret.items.reduce((s, i) => s + i.total, 0));
  const discountItems = round2(ret.items.reduce((s, i) => s + (i.discount || 0), 0));
  const taxesItems = round2(ret.items.reduce((s, i) => s + (i.total - i.total / (1 + (i.gstRate || 0) / 100)), 0));

  try {
    const created = await createReturnShipment({
      orderNumber: order.number,
      orderDate: order.createdAt as Date,
      orderTotal: subtotalItems,
      discount: discountItems,
      shipping: 0,
      taxes: taxesItems,
      interState: Boolean(order.interState),
      email: ret.customer?.email || order.customer?.email || '',
      warehouseId: loc?.shipwayWarehouseId || env.shipway.warehouseId || undefined,
      carrierId: body.carrierId || undefined,
      refundPaymentId: order.razorpay?.paymentId || '',
      doorstepQc: body.doorstepQc,
      qcCheckUrls: body.qcRefImages,
      pickupAddress: {
        name: (ret.pickupAddress?.name || order.shippingAddress?.name || '').toString(),
        phone: (ret.pickupAddress?.phone || order.shippingAddress?.phone || '').toString(),
        line1: (ret.pickupAddress?.line1 || order.shippingAddress?.line1 || '').toString(),
        line2: (ret.pickupAddress?.line2 || order.shippingAddress?.line2 || '').toString(),
        landmark: (ret.pickupAddress?.landmark || order.shippingAddress?.landmark || '').toString(),
        city: (ret.pickupAddress?.city || order.shippingAddress?.city || '').toString(),
        state: (ret.pickupAddress?.state || order.shippingAddress?.state || '').toString(),
        pincode: (ret.pickupAddress?.pincode || order.shippingAddress?.pincode || '').toString(),
        country: (ret.pickupAddress?.country || order.shippingAddress?.country || 'India').toString(),
      },
      pkg,
      products: ret.items.map((i) => ({
        name: i.name,
        sku: i.sku,
        qty: i.qty,
        price: i.price,
        discount: i.qty ? round2((i.discount || 0) / i.qty) : 0,
        gstRate: i.gstRate || 0,
        reasonId: i.reasonId || '',
        photos: i.photos || [],
        notes: i.notes || '',
        variant: i.variant || '',
      })),
    });
    ret.status = 'PICKUP_SCHEDULED';
    ret.statusSeq = 1;
    ret.doorstepQc = body.doorstepQc;
    ret.qcRefImages = body.qcRefImages;
    ret.approvedAt = new Date();
    ret.set('shipway', {
      rmaNo: created.rmaNo,
      awb: created.awb,
      carrierId: body.carrierId || '',
      courier: created.courier || 'Shipway Reverse',
      labelUrl: created.labelUrl,
      trackingUrl: created.trackingUrl,
      status: 'Pickup Scheduled',
      rawResponse: created.raw,
      events: [{ status: 'Pickup Scheduled', location: ret.pickupAddress?.city || '', at: new Date(), key: `PICKUP_SCHEDULED|${created.rmaNo}` }],
    });
    pushReturnTimeline(ret, 'PICKUP_SCHEDULED', `Approved${body.doorstepQc ? ' (doorstep QC)' : ''} · RMA ${created.rmaNo}${created.awb ? ` · AWB ${created.awb}` : ''}`, req.user._id);
    await ret.save();
    await notifyReturn(ret, 'approved — pickup scheduled', `Your return ${ret.number} for order ${order.number} has been approved and reverse pickup is scheduled.\nRMA: ${created.rmaNo}${created.awb ? `\nReturn AWB: ${created.awb}` : ''}\nPlease keep the item packed with tags intact.`);
    await audit(req, 'return.approve', 'ReturnRequest', ret._id, `${ret.number}: RMA ${created.rmaNo} AWB ${created.awb}`);
    res.json({ returnRequest: ret });
  } catch (err) {
    if (isShipwayTimeoutError(err)) {
      // Never auto-retry after timeout; flag for manual verification in Shipway dashboard.
      ret.status = 'REQUESTED';
      ret.manualCheckRequired = true;
      ret.manualCheckNote = `Createreturns timed out (${(err as Error).message}). Verify in Shipway dashboard before approving again.`;
      pushReturnTimeline(ret, 'note', ret.manualCheckNote, req.user._id);
      await ret.save();
      throw new HttpError(504, ret.manualCheckNote);
    }
    ret.status = 'REQUESTED';
    await ret.save();
    throw err;
  }
});

/* ---------- Manual check clear (after verifying Shipway dashboard on timeout) ---------- */
r.post('/:id/clear-lock', async (req, res) => {
  const ret = await ReturnRequest.findById(req.params.id);
  if (!ret) throw new HttpError(404, 'Return request not found');
  ret.manualCheckRequired = false;
  ret.manualCheckNote = '';
  pushReturnTimeline(ret, 'note', 'Manual Shipway check cleared by admin', req.user._id);
  await ret.save();
  res.json({ returnRequest: ret });
});

/* ---------- Tracking refresh (free GET /tracking fallback) ---------- */
r.post('/:id/track', async (req, res) => {
  const ret = await ReturnRequest.findById(req.params.id);
  if (!ret) throw new HttpError(404, 'Return request not found');
  if (!ret.shipway?.awb) throw new HttpError(400, 'No return AWB assigned yet');
  const t = await trackAwb(ret.shipway.awb);
  if (t.trackingUrl) ret.shipway.trackingUrl = t.trackingUrl;
  for (const e of [...t.events].reverse()) {
    await applyReturnCourierStatus(ret, e.status, { location: e.location, at: e.at });
  }
  if (t.status) await applyReturnCourierStatus(ret, t.status, { at: new Date() });
  else await ret.save();
  res.json({ returnRequest: ret });
});

/* ---------- Demo Mode scan simulation ---------- */
r.post('/:id/demo-status', async (req, res) => {
  if (shipwayLive()) throw new HttpError(404, 'Not available in live mode');
  const { status } = z
    .object({ status: z.enum(['OUT FOR PICKUP', 'SHIPMENT PICKED UP', 'RETURN IN TRANSIT', 'RETURN DELIVERED', 'PICKUP QC FAILED', 'CANCELLED', 'SENT_BACK']) })
    .parse(req.body);
  const ret = await ReturnRequest.findById(req.params.id);
  if (!ret) throw new HttpError(404, 'Return request not found');
  if (status === 'SENT_BACK') {
    if (ret.status !== 'SENDING_BACK') throw new HttpError(400, 'Return is not currently being sent back');
    ret.status = 'SENT_BACK';
    ret.closedAt = new Date();
    if (ret.sendBack) ret.sendBack.status = 'DELIVERED';
    pushReturnTimeline(ret, 'SENT_BACK', 'Item delivered back to customer (demo)', req.user._id);
    await ret.save();
    await notifyReturn(ret, 'sent back delivered', `Your item from return ${ret.number} has been delivered back to you.`);
    return res.json({ returnRequest: ret });
  }
  await applyReturnCourierStatus(ret, status, { location: 'Demo hub', at: new Date(), key: `${status}|${Date.now()}` });
  res.json({ returnRequest: ret });
});

/* ---------- Step 7: Quality Check ---------- */
r.post('/:id/qc', async (req, res) => {
  const body = z
    .object({
      kind: z.enum(['doorstep', 'warehouse']).default('warehouse'),
      result: z.enum(['pass', 'fail']),
      remarks: z.string().trim().max(500).default(''),
      photos: z.array(z.string().max(500)).max(5).default([]),
    })
    .parse(req.body);
  const ret = await ReturnRequest.findById(req.params.id);
  if (!ret) throw new HttpError(404, 'Return request not found');
  if (body.kind === 'warehouse' && !['AT_WAREHOUSE', 'QC_FAILED'].includes(ret.status)) {
    throw new HttpError(400, 'Warehouse QC is allowed only after the return is delivered to the warehouse');
  }
  if (body.kind === 'doorstep' && !['PICKUP_SCHEDULED', 'OUT_FOR_PICKUP', 'PICKUP_QC_FAILED'].includes(ret.status)) {
    throw new HttpError(400, 'Invalid state for doorstep QC');
  }
  ret.qc = { kind: body.kind, result: body.result, remarks: body.remarks, photos: body.photos, at: new Date(), by: req.user._id };

  if (body.result === 'pass') {
    ret.status = 'QC_PASSED';
    if (!ret.restocked) {
      const order = await Order.findById(ret.order);
      if (order) {
        await addStock(
          order.location,
          ret.items.map((i) => ({ product: i.product, sku: i.sku, qty: i.qty })),
          { reason: 'order_return', ref: ret.number, by: req.user._id },
        );
        for (const ri of ret.items) {
          const line = order.items.find((i) => i.sku === ri.sku);
          if (line) line.returnedQty = (line.returnedQty || 0) + ri.qty;
        }
        await order.save();
        ret.restocked = true;
      }
    }
    pushReturnTimeline(ret, 'QC_PASSED', body.remarks || 'Quality check passed', req.user._id);
    await ret.save();
    await notifyReturn(ret, 'quality check passed', `Your returned item for ${ret.number} passed our quality check. Your refund is being processed next.`);
  } else {
    ret.status = body.kind === 'doorstep' ? 'PICKUP_QC_FAILED' : 'QC_FAILED';
    pushReturnTimeline(ret, ret.status, body.remarks || 'Quality check failed', req.user._id);
    await ret.save();
    await notifyReturn(ret, 'quality check failed', `Your returned item for ${ret.number} did not pass our ${body.kind} quality check.\nReason: ${body.remarks || 'Condition did not meet return policy'}`);
  }
  await audit(req, 'return.qc', 'ReturnRequest', ret._id, `${ret.number}: ${body.kind} ${body.result}`);
  res.json({ returnRequest: ret });
});

/* ---------- Warehouse QC Fail -> Send Item Back (new forward shipment) ---------- */
r.post('/:id/send-back', async (req, res) => {
  const body = z
    .object({
      weightKg: z.number().min(0.05).default(0.5),
      length: z.number().min(0.5).default(20),
      breadth: z.number().min(0.5).default(15),
      height: z.number().min(0.5).default(10),
      chargeAmount: z.number().min(0).default(0),
      courierId: z.number().int().optional(),
    })
    .parse(req.body || {});
  const ret = await ReturnRequest.findById(req.params.id);
  if (!ret) throw new HttpError(404, 'Return request not found');
  if (ret.status !== 'QC_FAILED') throw new HttpError(400, 'Send-back is only allowed after warehouse QC fails');
  const order = await Order.findById(ret.order);
  if (!order) throw new HttpError(404, 'Linked order not found');
  const loc = await Location.findById(order.location);
  if (!loc) throw new HttpError(400, 'Fulfilment location missing');

  const syntheticOrder = {
    ...order.toObject(),
    number: `${ret.number}-SB`,
    shippingAddress: ret.pickupAddress || order.shippingAddress,
    total: body.chargeAmount,
    paymentMethod: body.chargeAmount > 0 ? 'cod' : 'razorpay',
  } as typeof order;
  const created = await createShipment(
    syntheticOrder,
    { nickname: loc.name, warehouseId: loc.shipwayWarehouseId || undefined },
    { length: body.length, breadth: body.breadth, height: body.height, weightKg: body.weightKg },
    ret.customer?.email || '',
    body.courierId,
  );
  const awb = created.awb || (shipwayLive() ? '' : `SWDBACK${Date.now().toString().slice(-7)}`);
  ret.set('sendBack', {
    providerOrderId: created.providerOrderId,
    shipmentId: created.shipmentId,
    awb,
    courier: created.courier || (shipwayLive() ? 'Shipway Forward' : 'Demo Express (Air)'),
    labelUrl: created.labelUrl || '',
    trackingUrl: '',
    status: 'BOOKED',
    chargeAmount: body.chargeAmount,
    events: [{ status: 'BOOKED', location: loc.address?.city || '', at: new Date(), key: `SB|${awb}` }],
    at: new Date(),
    by: req.user._id,
  });
  ret.status = 'SENDING_BACK';
  pushReturnTimeline(ret, 'SENDING_BACK', `Item booked to send back · AWB ${awb || created.providerOrderId}`, req.user._id);
  await ret.save();
  await notifyReturn(ret, 'sending item back', `Since your return ${ret.number} did not pass quality check (${ret.qc?.remarks || 'condition mismatch'}), we are sending the item back to your address.\nTracking AWB: ${awb || created.providerOrderId}`);
  await audit(req, 'return.send_back', 'ReturnRequest', ret._id, `${ret.number}: AWB ${awb}`);
  res.json({ returnRequest: ret });
});

/* ---------- Step 8: One-Time Idempotent Razorpay Refund (only from QC_PASSED) ---------- */
r.post('/:id/refund', async (req, res) => {
  const idemKey = `ret_${req.params.id}`;
  // Atomic lock: only ONE refund per return from QC_PASSED.
  const ret = await ReturnRequest.findOneAndUpdate(
    { _id: req.params.id, status: 'QC_PASSED', 'refund.status': { $ne: 'processed' } },
    { $set: { status: 'REFUNDING', 'refund.idempotencyKey': idemKey, 'refund.error': '' } },
    { returnDocument: 'after' },
  );
  if (!ret) {
    const existing = await ReturnRequest.findById(req.params.id, 'status refund').lean();
    if (!existing) throw new HttpError(404, 'Return request not found');
    if (existing.refund?.status === 'processed') throw new HttpError(409, 'Refund already processed for this return');
    throw new HttpError(400, `Refund is only allowed after QC passes (current status: ${existing.status})`);
  }

  const order = await Order.findById(ret.order);
  if (!order) {
    ret.status = 'QC_PASSED';
    await ret.save();
    throw new HttpError(404, 'Linked order not found');
  }
  if (order.paymentMethod !== 'razorpay' || !order.razorpay?.paymentId) {
    ret.status = 'QC_PASSED';
    await ret.save();
    throw new HttpError(400, 'No Razorpay payment found on this order');
  }

  // Server-calculated amount only (never accept amount from browser).
  const remaining = round2(order.total - (order.refundedTotal || 0));
  const amount = round2(Math.min(calcReturnRefundAmount(ret), remaining));
  if (amount <= 0) {
    ret.status = 'QC_PASSED';
    await ret.save();
    throw new HttpError(400, 'No refundable amount remaining on this order');
  }

  try {
    const rzp = await refundPayment(order.razorpay.paymentId, amount, { order: order.number, return: ret.number, idempotency_key: idemKey });
    ret.refund = { idempotencyKey: idemKey, amount, ref: rzp.id, status: 'processed', error: '', at: new Date(), by: req.user._id };
    ret.status = 'REFUNDED';
    ret.closedAt = new Date();
    pushReturnTimeline(ret, 'REFUNDED', `₹${amount} refunded via Razorpay (${rzp.id})`, req.user._id);
    pushReturnTimeline(ret, 'CLOSED', 'Return request closed', req.user._id);
    await ret.save();

    order.refunds.push({ amount, method: 'razorpay', ref: rzp.id, reason: `Return ${ret.number}`, at: new Date(), by: req.user._id });
    order.refundedTotal = round2((order.refundedTotal || 0) + amount);
    order.paymentStatus = order.refundedTotal >= order.total ? 'refunded' : 'partially_refunded';
    const allReturned = order.items.every((i) => (i.returnedQty || 0) >= i.qty);
    const otherActive = await ReturnRequest.exists({ order: order._id, _id: { $ne: ret._id }, status: { $in: ACTIVE_RETURN_STATUSES } });
    if (allReturned) order.status = 'returned';
    else if (!otherActive) order.status = 'delivered';
    order.timeline.push({ status: 'refund', note: `₹${amount} refunded (${rzp.id}) for return ${ret.number}`, at: new Date(), by: req.user._id });
    await order.save();

    await notifyReturn(ret, `refunded (₹${amount})`, `Your refund of ₹${amount} for return ${ret.number} (order ${order.number}) has been processed via Razorpay.\nReference ID: ${rzp.id}\nIt typically reflects within 5–7 business days.`);
    await audit(req, 'return.refund', 'ReturnRequest', ret._id, `${ret.number}: ₹${amount} (${rzp.id})`);
    res.json({ returnRequest: ret });
  } catch (err) {
    ret.status = 'QC_PASSED';
    ret.set('refund', { idempotencyKey: idemKey, amount, ref: ret.refund?.ref || '', status: 'failed', error: (err as Error).message });
    pushReturnTimeline(ret, 'note', `Refund failed: ${(err as Error).message}`, req.user._id);
    await ret.save();
    throw err;
  }
});

export default r;
