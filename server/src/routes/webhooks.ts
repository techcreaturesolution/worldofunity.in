import type { Request, Response } from 'express';
import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { Order } from '../models/Order.js';
import { ReturnRequest } from '../models/ReturnRequest.js';
import { applyCourierStatus, markPaid, pushTimeline } from '../services/orders.js';
import { applyReturnCourierStatus } from '../services/returns.js';
import { verifyWebhookSignature } from '../services/razorpay.js';

/** Razorpay webhook (raw body). Subscribe to payment.captured, payment.failed and refund.processed. */
export async function razorpayWebhook(req: Request, res: Response) {
  const raw = req.body as Buffer;
  if (!Buffer.isBuffer(raw) || !verifyWebhookSignature(raw, String(req.headers['x-razorpay-signature'] || ''))) return res.status(400).json({ error: 'Invalid signature' });
  const evt = JSON.parse(raw.toString('utf8'));
  const pay = evt?.payload?.payment?.entity;
  if (pay?.order_id) {
    const order = await Order.findOne({ 'razorpay.orderId': pay.order_id });
    if (order) {
      if (evt.event === 'payment.captured' || evt.event === 'order.paid') await markPaid(order, { paymentId: pay.id });
      else if (evt.event === 'payment.failed' && order.status === 'pending_payment') {
        pushTimeline(order, 'payment_failed', pay.error_description || 'Payment failed');
        await order.save();
      }
    }
  }
  res.json({ ok: true });
}

/**
 * Shipway tracking webhook. Configure in Shipway with the same token as
 * SHIPWAY_WEBHOOK_TOKEN (sent as x-api-key).
 */
export async function courierWebhook(req: Request, res: Response) {
  const expected = env.shipway.webhookToken;
  const got = String(req.headers['x-api-key'] || '');
  if (!expected || got.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(got), Buffer.from(expected))) return res.status(401).json({ error: 'Unauthorized' });
  const b = req.body || {};
  const awb = String(b.awb || '');
  const order = awb ? await Order.findOne({ 'shipment.awb': awb }) : b.order_id ? await Order.findOne({ number: String(b.order_id) }) : null;
  if (order) {
    const status = String(b.current_status || b.shipment_status || '');
    const latest = Array.isArray(b.scans) && b.scans.length ? b.scans[b.scans.length - 1] : null;
    if (b.etd && order.shipment) order.shipment.etd = String(b.etd);
    await applyCourierStatus(order, status, { location: latest?.location, at: latest?.date ? new Date(latest.date) : new Date() });
  }
  res.json({ ok: true });
}

/**
 * Shipway reverse-pickup / return tracking webhook (`POST /api/webhooks/shipway`).
 * Verifies SHIPWAY_WEBHOOK_TOKEN (sent via `x-api-key`, `x-shipway-token`, or `Authorization: Bearer`).
 * Matches by `rma_no` or `awb`, deduplicates events, and responds 200 quickly.
 */
export async function shipwayWebhook(req: Request, res: Response) {
  const expected = env.shipway.webhookToken;
  const auth = String(req.headers.authorization || '');
  const got = String(req.headers['x-api-key'] || req.headers['x-shipway-token'] || (auth.startsWith('Bearer ') ? auth.slice(7) : '') || '');
  if (!expected || got.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(got), Buffer.from(expected))) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  const b = req.body || {};
  const rmaNo = String(b.rma_no ?? b.rma ?? '').trim();
  const awb = String(b.awb ?? b.AWB ?? b.awb_number ?? '').trim();
  const status = String(b.current_status ?? b.shipment_status ?? b.status ?? '').trim();
  const location = String(b.location ?? (Array.isArray(b.scans) && b.scans.length ? b.scans[b.scans.length - 1]?.location : '') ?? '');
  const atRaw = b.datetime ?? b.date ?? (Array.isArray(b.scans) && b.scans.length ? b.scans[b.scans.length - 1]?.date : undefined);
  const at = atRaw ? new Date(atRaw) : new Date();

  const ret = rmaNo
    ? await ReturnRequest.findOne({ 'shipway.rmaNo': rmaNo })
    : awb
      ? await ReturnRequest.findOne({ 'shipway.awb': awb })
      : null;

  if (ret && status) {
    await applyReturnCourierStatus(ret, status, { location, at });
  } else if (awb && status) {
    const order = await Order.findOne({ 'shipment.awb': awb });
    if (order) {
      if (b.etd && order.shipment) order.shipment.etd = String(b.etd);
      await applyCourierStatus(order, status, { location, at });
    }
  }
  res.json({ ok: true });
}
