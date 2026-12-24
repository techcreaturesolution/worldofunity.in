import type { Types } from 'mongoose';
import { env } from '../config/env.js';
import { Coupon } from '../models/Coupon.js';
import { nextSeq } from '../models/Counter.js';
import type { OrderStatus } from '../models/constants.js';
import { Order, type OrderDoc } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { getSettings } from '../models/Settings.js';
import { HttpError } from '../utils/httpError.js';
import { round2 } from '../utils/money.js';
import { sendMail } from './mail.js';
import { refundPayment } from './razorpay.js';
import { cancelShipment, mapCourierStatus } from './shipway.js';
import { addStock } from './stock.js';

export async function nextOrderNumber(channel: 'online' | 'pos'): Promise<string> {
  const s = await getSettings();
  const yy = String(new Date().getFullYear()).slice(2);
  const seq = await nextSeq(`order-${channel}-${yy}`);
  return `${s.invoicePrefix || 'WOU'}${channel === 'pos' ? 'S' : 'O'}${yy}${String(seq).padStart(6, '0')}`;
}

export function pushTimeline(order: OrderDoc, status: string, note = '', by?: Types.ObjectId | string) {
  order.timeline.push({ status, note, at: new Date(), by: by as Types.ObjectId });
}

const lines = (order: OrderDoc) => order.items.map((i) => ({ product: i.product, sku: i.sku, qty: i.qty - (i.returnedQty || 0), name: i.name }));

/** Called once an online order is confirmed (COD placed or Razorpay paid). */
export async function onOrderPlaced(order: OrderDoc) {
  if (order.couponCode && !order.couponCounted) {
    await Coupon.updateOne({ code: order.couponCode }, { $inc: { usedCount: 1 } });
    order.couponCounted = true;
  }
  for (const i of order.items) await Product.updateOne({ _id: i.product }, { $inc: { soldCount: i.qty } });
  await order.save();
  const s = await getSettings();
  await sendMail(
    order.customer?.email,
    `${s.storeName}: order ${order.number} confirmed`,
    `Hi ${order.customer?.name || ''},\n\nThank you for your order ${order.number} of ₹${order.total} (${order.paymentMethod === 'cod' ? 'Cash on Delivery' : 'paid online'}).\n\n${order.items.map((i) => `${i.qty} x ${i.name}${i.variant ? ` (${i.variant})` : ''} - ₹${i.total}`).join('\n')}\n\nTrack it at ${env.publicUrl}/account/orders/${order._id}\n`,
  );
}

export async function markPaid(order: OrderDoc, payment: { paymentId: string; signature?: string }) {
  if (order.paymentStatus === 'paid') return order;
  if (order.status === 'cancelled') {
    // Paid after the hold expired: keep the record and refund automatically.
    order.paymentStatus = 'paid';
    order.set({ 'razorpay.paymentId': payment.paymentId, 'razorpay.signature': payment.signature });
    await order.save();
    await refundOrder(order, order.total, 'Payment received after order expired');
    return order;
  }
  order.paymentStatus = 'paid';
  order.set({ 'razorpay.paymentId': payment.paymentId, 'razorpay.signature': payment.signature });
  order.status = 'placed';
  for (const t of order.timeline) {
    if (t.status === 'pending_payment') {
      t.status = 'payment_paid';
      t.note = 'Paid online via Razorpay';
    }
  }
  pushTimeline(order, 'placed', 'Payment received via Razorpay');
  await order.save();
  await onOrderPlaced(order);
  return order;
}

export async function refundOrder(order: OrderDoc, amount: number, reason: string, by?: Types.ObjectId | string, manualRef = '') {
  const refundable = round2(order.total - (order.refundedTotal || 0));
  amount = round2(Math.min(amount, refundable));
  if (amount <= 0) return;
  let method: string = order.paymentMethod;
  let ref = manualRef;
  if (order.paymentMethod === 'razorpay') {
    if (!order.razorpay?.paymentId) throw new HttpError(400, 'No Razorpay payment to refund');
    const r = await refundPayment(order.razorpay.paymentId, amount, { order: order.number });
    ref = r.id;
  } else if (order.channel === 'online') method = 'manual';
  order.refunds.push({ amount, method, ref, reason, at: new Date(), by: by as Types.ObjectId });
  order.refundedTotal = round2((order.refundedTotal || 0) + amount);
  order.paymentStatus = order.refundedTotal >= order.total ? 'refunded' : 'partially_refunded';
  pushTimeline(order, 'refund', `₹${amount} refunded${ref ? ` (${ref})` : ''}: ${reason}`, by);
  await order.save();
  if (order.customer?.email) {
    const s = await getSettings();
    const timing = method === 'razorpay' ? 'It typically reflects in your original payment method within 5–7 business days.' : 'Please allow a few business days for the transfer to reflect.';
    await sendMail(
      order.customer.email,
      `${s.storeName}: refund of ₹${amount} processed for order ${order.number}`,
      `Hi ${order.customer.name || ''},\n\nYour refund for order ${order.number} has been processed.\n\nRefund Amount: ₹${amount}\nMethod: ${method === 'razorpay' ? 'Razorpay (original payment method)' : method}${ref ? `\nReference ID: ${ref}` : ''}\nReason: ${reason}\n\n${timing}\n\nView order: ${env.publicUrl}/account/orders/${order._id}`,
    );
  }
}

const CANCELLABLE: OrderStatus[] = ['pending_payment', 'placed', 'confirmed', 'packed'];

export async function cancelOrder(order: OrderDoc, reason: string, by?: Types.ObjectId | string, opts: { byCustomer?: boolean } = {}) {
  if (!CANCELLABLE.includes(order.status as OrderStatus)) throw new HttpError(400, `An order that is ${order.status.replace(/_/g, ' ')} cannot be cancelled`);
  if (opts.byCustomer && order.shipment?.awb) throw new HttpError(400, 'This order has already been handed to the courier');
  if (order.shipment?.providerOrderId) {
    await cancelShipment(order.shipment.providerOrderId).catch((e) => {
      if (!opts.byCustomer) throw e;
    });
    order.shipment.status = 'CANCELLED';
  }
  const wasPending = order.status === 'pending_payment';
  order.status = 'cancelled';
  order.cancelReason = reason;
  pushTimeline(order, 'cancelled', reason, by);
  if (!order.stockReleased) {
    await addStock(order.location, lines(order), { reason: 'order_cancel', ref: order.number, by });
    order.stockReleased = true;
  }
  if (!wasPending && order.couponCounted && order.couponCode) {
    await Coupon.updateOne({ code: order.couponCode, usedCount: { $gt: 0 } }, { $inc: { usedCount: -1 } });
    order.couponCounted = false;
  }
  await order.save();
  let refundError = '';
  if (order.paymentStatus === 'paid' && order.paymentMethod === 'razorpay') {
    try {
      await refundOrder(order, order.total, 'Order cancelled', by);
    } catch (e) {
      refundError = (e as Error).message || 'Refund failed';
      console.error('[orders] cancel refund failed', order.number, refundError);
      pushTimeline(order, 'refund_failed', `Auto-refund failed: ${refundError}`, by);
      await order.save();
    }
  }
  if (!wasPending) {
    const s = await getSettings();
    const refundNote =
      order.paymentMethod === 'razorpay' && order.paymentStatus !== 'pending'
        ? refundError
          ? ' Our team has been notified and will process your refund shortly.'
          : ' Your refund has been initiated.'
        : '';
    await sendMail(order.customer?.email, `${s.storeName}: order ${order.number} cancelled`, `Your order ${order.number} was cancelled: ${reason}.${refundNote}`);
  }
  return { refundError };
}

/** Cancels Razorpay orders that were never paid and returns their stock. */
export async function expireUnpaidOrders() {
  const cutoff = new Date(Date.now() - env.paymentHoldMinutes * 60 * 1000);
  const stale = await Order.find({ status: 'pending_payment', paymentStatus: { $ne: 'paid' }, createdAt: { $lt: cutoff } }).limit(200);
  for (const o of stale) await cancelOrder(o, 'Payment not completed in time').catch((e) => console.error('[orders] expire failed', o.number, e.message));
  return stale.length;
}

export async function setStatus(order: OrderDoc, status: OrderStatus, note = '', by?: Types.ObjectId | string) {
  if (order.status === status) return;
  order.status = status;
  if (status === 'delivered') {
    order.deliveredAt = new Date();
    if (order.paymentMethod === 'cod') order.paymentStatus = 'paid';
  }
  pushTimeline(order, status, note, by);
  await order.save();
  if (['shipped', 'out_for_delivery', 'delivered'].includes(status)) {
    const s = await getSettings();
    const words: Record<string, string> = { shipped: 'has been shipped', out_for_delivery: 'is out for delivery', delivered: 'has been delivered' };
    await sendMail(order.customer?.email, `${s.storeName}: order ${order.number} ${words[status]}`, `Your order ${order.number} ${words[status]}.${order.shipment?.awb ? `\nCourier: ${order.shipment.courier} AWB ${order.shipment.awb}` : ''}\n${env.publicUrl}/account/orders/${order._id}`);
  }
}

/** Applies a courier tracking status (webhook or manual sync). Never moves an order backwards. */
export async function applyCourierStatus(order: OrderDoc, courierStatus: string, event?: { location?: string; at?: Date }) {
  if (!order.shipment) return;
  order.shipment.status = courierStatus;
  if (courierStatus) order.shipment.events.push({ status: courierStatus, location: event?.location || '', at: event?.at || new Date() });
  const mapped = mapCourierStatus(courierStatus);
  const rank: Record<string, number> = { placed: 1, confirmed: 2, packed: 3, shipped: 4, out_for_delivery: 5, delivered: 6 };
  if (mapped === 'returned' && !['returned', 'cancelled'].includes(order.status)) {
    order.status = 'return_requested';
    order.returnRequest = { reason: `Courier: ${courierStatus}`, requestedAt: new Date(), note: 'RTO' };
    pushTimeline(order, 'return_requested', `Courier returned the parcel (${courierStatus}); receive it to restock`);
    await order.save();
  } else if (mapped && rank[mapped] && (rank[order.status] || 0) < rank[mapped]) await setStatus(order, mapped, `Courier: ${courierStatus}`);
  else await order.save();
}

/** Return received: restock (optionally partial) and refund. */
export async function completeReturn(order: OrderDoc, items: { sku: string; qty: number }[] | undefined, opts: { refundAmount?: number; refundRef?: string; by?: Types.ObjectId | string; restock?: boolean }) {
  if (!['return_requested', 'delivered', 'completed'].includes(order.status)) throw new HttpError(400, 'Only delivered orders can be returned');
  const picks = items?.length ? items : order.items.map((i) => ({ sku: i.sku, qty: i.qty - (i.returnedQty || 0) }));
  let value = 0;
  const restock: { product: Types.ObjectId; sku: string; qty: number }[] = [];
  for (const p of picks) {
    const line = order.items.find((i) => i.sku === p.sku);
    const qty = Math.floor(Number(p.qty));
    if (!line || qty <= 0) continue;
    if (qty > line.qty - (line.returnedQty || 0)) throw new HttpError(400, `Cannot return more than purchased for ${line.sku}`);
    line.returnedQty = (line.returnedQty || 0) + qty;
    value += (line.total / line.qty) * qty;
    restock.push({ product: line.product, sku: line.sku, qty });
  }
  if (!restock.length) throw new HttpError(400, 'Nothing to return');
  if (opts.restock !== false) await addStock(order.location, restock, { reason: order.channel === 'pos' ? 'pos_return' : 'order_return', ref: order.number, by: opts.by });
  const allBack = order.items.every((i) => (i.returnedQty || 0) >= i.qty);
  if (order.channel === 'online') order.status = allBack ? 'returned' : 'delivered';
  pushTimeline(order, 'returned', `${restock.map((r) => `${r.qty} x ${r.sku}`).join(', ')} returned`, opts.by);
  await order.save();
  const amount = opts.refundAmount ?? round2(value);
  const paid = order.paymentStatus === 'paid' || order.paymentStatus === 'partially_refunded';
  if (order.channel === 'online' && order.customer?.email) {
    const s = await getSettings();
    const returnedSummary = restock
      .map((r) => {
        const line = order.items.find((i) => i.sku === r.sku);
        return `${r.qty} x ${line ? `${line.name}${line.variant ? ` (${line.variant})` : ''}` : r.sku}`;
      })
      .join('\n');
    const refundLine = amount > 0 && paid ? `\nYour refund of ₹${amount} is being processed separately.` : '';
    await sendMail(
      order.customer.email,
      `${s.storeName}: return accepted for order ${order.number}`,
      `Hi ${order.customer.name || ''},\n\nWe have accepted and received your return for order ${order.number}.\n\nReturned items:\n${returnedSummary}${refundLine}\n\nView order: ${env.publicUrl}/account/orders/${order._id}`,
    );
  }
  if (amount > 0 && paid) await refundOrder(order, amount, 'Return', opts.by, opts.refundRef || '');
  return order;
}
