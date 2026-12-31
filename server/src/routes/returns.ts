import { Router, type Request } from 'express';
import { z } from 'zod';
import { imageUpload, storeUploadedImages } from '../middleware/upload.js';
import { Order } from '../models/Order.js';
import { ACTIVE_RETURN_STATUSES, ReturnRequest } from '../models/ReturnRequest.js';
import { getSettings } from '../models/Settings.js';
import { nextReturnNumber, notifyReturn, pushReturnTimeline } from '../services/returns.js';
import { cancelReturnShipment, getReturnReasons } from '../services/shipway.js';
import { HttpError } from '../utils/httpError.js';
import { round2 } from '../utils/money.js';

const r = Router();

const addressSchema = z.object({
  name: z.string().trim().min(2).max(100),
  phone: z.string().regex(/^[6-9]\d{9}$/, 'Enter a 10-digit Indian mobile number'),
  line1: z.string().trim().min(3).max(200),
  line2: z.string().trim().max(200).default(''),
  landmark: z.string().trim().max(120).default(''),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  pincode: z.string().regex(/^[1-9]\d{5}$/, 'Enter a valid 6-digit pincode'),
  country: z.string().default('India'),
});

async function ownReturn(req: Request) {
  const ret = await ReturnRequest.findOne({ _id: req.params.id, user: req.user._id });
  if (!ret) throw new HttpError(404, 'Return request not found');
  return ret;
}

r.get('/reasons', async (_req, res) => {
  res.json({ reasons: await getReturnReasons() });
});

const RETURN_ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/gif']);

r.post('/uploads', imageUpload.array('files', 5), async (req, res) => {
  const files = (req.files as Express.Multer.File[]) || [];
  if (!files.length) throw new HttpError(400, 'Choose at least one photo');
  const invalid = files.find((f) => !RETURN_ALLOWED_MIME.has(f.mimetype));
  if (invalid) {
    throw new HttpError(400, 'Photo must be in JPG, JPEG, PNG, or GIF format.');
  }
  const urls = await storeUploadedImages(files);
  res.status(201).json({ urls });
});

r.get('/', async (req, res) => {
  const filter: Record<string, unknown> = { user: req.user._id };
  if (req.query.orderId) filter.order = String(req.query.orderId);
  const returns = await ReturnRequest.find(filter).sort({ createdAt: -1 }).lean();
  res.json({ returns });
});

r.get('/:id', async (req, res) => {
  res.json({ returnRequest: await ownReturn(req) });
});

r.post('/', async (req, res) => {
  const body = z
    .object({
      orderId: z.string().min(1),
      items: z
        .array(
          z.object({
            sku: z.string().trim().min(1),
            qty: z.number().int().min(1),
            reasonId: z.string().trim().min(1),
            reasonText: z.string().trim().min(1).max(200),
            notes: z.string().trim().max(500).default(''),
            photos: z.array(z.string().max(500)).max(5).default([]),
          }),
        )
        .min(1),
      pickupAddress: addressSchema.optional(),
    })
    .parse(req.body);

  const order = await Order.findOne({ _id: body.orderId, user: req.user._id, channel: 'online' });
  if (!order) throw new HttpError(404, 'Order not found');
  if (order.paymentMethod === 'cod') {
    throw new HttpError(400, 'Online returns are currently available for prepaid orders only. Please contact support for assistance.');
  }
  if (!['delivered', 'return_requested'].includes(order.status)) {
    throw new HttpError(400, 'Only delivered orders can be returned');
  }
  const s = await getSettings();
  const windowDays = s.returnWindowDays ?? 7;
  if (!order.deliveredAt || (Date.now() - order.deliveredAt.getTime()) / 86400000 > windowDays) {
    throw new HttpError(400, 'The return window for this order has closed');
  }

  // Prevent duplicate active returns for the same SKU.
  const activeReturns = await ReturnRequest.find({
    order: order._id,
    status: { $in: ACTIVE_RETURN_STATUSES },
  })
    .select('items.sku items.qty')
    .lean();
  const activeQtyBySku = new Map<string, number>();
  for (const ar of activeReturns) {
    for (const it of ar.items) activeQtyBySku.set(it.sku, (activeQtyBySku.get(it.sku) || 0) + it.qty);
  }

  const returnItems = [];
  for (const reqItem of body.items) {
    const line = order.items.find((i) => i.sku === reqItem.sku);
    if (!line) throw new HttpError(400, `Item ${reqItem.sku} not found in this order`);
    if (activeQtyBySku.get(line.sku)) {
      throw new HttpError(409, `An active return request already exists for ${line.name}`);
    }
    const available = line.qty - (line.returnedQty || 0);
    if (reqItem.qty > available) {
      throw new HttpError(400, `Only ${available} unit(s) available to return for ${line.name}`);
    }
    const unitTotal = line.total / line.qty;
    const unitDiscount = (line.discount || 0) / line.qty;
    returnItems.push({
      product: line.product,
      sku: line.sku,
      name: line.name,
      variant: line.variant || '',
      image: line.image || '',
      qty: reqItem.qty,
      price: line.price,
      discount: round2(unitDiscount * reqItem.qty),
      gstRate: line.gstRate || 0,
      total: round2(unitTotal * reqItem.qty),
      reasonId: reqItem.reasonId,
      reasonText: reqItem.reasonText,
      notes: reqItem.notes,
      photos: reqItem.photos,
    });
  }

  const addr = body.pickupAddress || order.shippingAddress;
  if (!addr?.line1 || !addr?.pincode) throw new HttpError(400, 'Enter a valid pickup address');

  const ret = await ReturnRequest.create({
    number: await nextReturnNumber(),
    order: order._id,
    orderNumber: order.number,
    user: req.user._id,
    customer: { name: order.customer?.name || req.user.name, email: order.customer?.email || req.user.email, mobile: order.customer?.mobile || req.user.mobile },
    status: 'REQUESTED',
    statusSeq: 0,
    items: returnItems,
    pickupAddress: {
      name: addr.name || '',
      phone: addr.phone || '',
      line1: addr.line1 || '',
      line2: addr.line2 || '',
      landmark: addr.landmark || '',
      city: addr.city || '',
      state: addr.state || '',
      pincode: addr.pincode || '',
      country: addr.country || 'India',
    },
    paymentMethod: 'razorpay',
    timeline: [
      {
        status: 'REQUESTED',
        note: returnItems.map((i) => `${i.qty} x ${i.name}: ${i.reasonText}`).join('; '),
        at: new Date(),
        by: req.user._id,
      },
    ],
  });

  if (order.status === 'delivered') {
    order.status = 'return_requested';
    order.returnRequest = { reason: returnItems[0].reasonText, requestedAt: new Date(), note: ret.number };
    order.timeline.push({ status: 'return_requested', note: `Return ${ret.number} requested`, at: new Date(), by: req.user._id });
    await order.save();
  }

  await notifyReturn(ret, 'requested', `We received your return request ${ret.number} for order ${order.number}. Our team will review and update you shortly.`);
  res.status(201).json({ returnRequest: ret });
});

r.post('/:id/cancel', async (req, res) => {
  const ret = await ownReturn(req);
  const { reason } = z.object({ reason: z.string().trim().max(300).default('Cancelled by customer') }).parse(req.body || {});
  if (!['REQUESTED', 'PICKUP_SCHEDULED'].includes(ret.status)) {
    throw new HttpError(400, 'Return can only be cancelled before the parcel is picked up');
  }
  if (ret.status === 'PICKUP_SCHEDULED' && ret.shipway?.rmaNo) {
    // Only set CANCELLED after Shipway confirms cancellation.
    await cancelReturnShipment(ret.shipway.rmaNo, ret.orderNumber);
    ret.shipway.status = 'CANCELLED';
  }
  ret.status = 'CANCELLED';
  pushReturnTimeline(ret, 'CANCELLED', reason, req.user._id);
  await ret.save();

  // If order has no remaining active returns, restore status to delivered.
  const otherActive = await ReturnRequest.exists({ order: ret.order, _id: { $ne: ret._id }, status: { $in: ACTIVE_RETURN_STATUSES } });
  if (!otherActive) {
    await Order.updateOne({ _id: ret.order, status: 'return_requested' }, { $set: { status: 'delivered' } });
  }
  await notifyReturn(ret, 'cancelled', `Your return request ${ret.number} for order ${ret.orderNumber} has been cancelled.`);
  res.json({ returnRequest: ret });
});

export default r;
