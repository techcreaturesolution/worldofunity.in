import crypto from 'node:crypto';
import { env, razorpayLive } from '../config/env.js';
import { HttpError } from '../utils/httpError.js';

const API = 'https://api.razorpay.com/v1';
const auth = () => `Basic ${Buffer.from(`${env.razorpay.keyId}:${env.razorpay.keySecret}`).toString('base64')}`;

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const r = await fetch(`${API}${path}`, { method, headers: { Authorization: auth(), 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const data = (await r.json().catch(() => ({}))) as T & { error?: { code?: string; description?: string; field?: string; reason?: string } };
  if (!r.ok) {
    console.error('[razorpay]', method, path, r.status, { body, error: data.error });
    const extra = [data.error?.field ? `field: ${data.error.field}` : '', data.error?.reason ? `reason: ${data.error.reason}` : ''].filter(Boolean).join(', ');
    const msg = `${data.error?.description || r.statusText}${extra ? ` (${extra})` : ''}`;
    throw new HttpError(502, `Razorpay: ${msg}`);
  }
  return data;
}

export const toPaise = (rupees: number) => Math.round(rupees * 100);

export async function createRazorpayOrder(amount: number, receipt: string, notes: Record<string, string> = {}): Promise<{ id: string; amount: number; currency: string }> {
  if (!razorpayLive()) {
    if (!env.demoMode) throw new HttpError(503, 'Online payment is not configured');
    return { id: `order_demo_${crypto.randomBytes(7).toString('hex')}`, amount: toPaise(amount), currency: 'INR' };
  }
  return call('POST', '/orders', { amount: toPaise(amount), currency: 'INR', receipt, notes });
}

const hmac = (secret: string, payload: string | Buffer) => crypto.createHmac('sha256', secret).update(payload).digest('hex');
const safeEqual = (a: string, b: string) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** Checkout handler signature: HMAC_SHA256(order_id|payment_id, key_secret). */
export function verifyPaymentSignature(orderId: string, paymentId: string, signature: string): boolean {
  if (!razorpayLive()) return false;
  return safeEqual(hmac(env.razorpay.keySecret, `${orderId}|${paymentId}`), String(signature || ''));
}

export function verifyWebhookSignature(raw: Buffer, signature: string): boolean {
  if (!env.razorpay.webhookSecret) return false;
  return safeEqual(hmac(env.razorpay.webhookSecret, raw), String(signature || ''));
}

export async function fetchPayment(paymentId: string): Promise<{ id: string; order_id: string; status: string; amount: number; amount_refunded?: number; refund_status?: string | null; method?: string }> {
  return call('GET', `/payments/${encodeURIComponent(paymentId)}`);
}

export async function refundPayment(paymentId: string, amount: number, notes: Record<string, string> = {}): Promise<{ id: string; status: string }> {
  if (!razorpayLive() || paymentId.startsWith('pay_demo_')) {
    if (!env.demoMode && !paymentId.startsWith('pay_demo_')) throw new HttpError(503, 'Razorpay is not configured');
    return { id: `rfnd_demo_${crypto.randomBytes(6).toString('hex')}`, status: 'processed' };
  }
  const cleanId = paymentId.trim();
  const payment = await fetchPayment(cleanId);
  if (payment.status === 'authorized') {
    throw new HttpError(400, 'Razorpay payment is still authorized (not captured). Capture it in Razorpay Dashboard and enable Auto-Capture before refunding.');
  }
  if (payment.status === 'refunded' || (payment.amount_refunded ?? 0) >= payment.amount) {
    throw new HttpError(400, 'This payment has already been fully refunded in Razorpay.');
  }
  if (payment.status !== 'captured') {
    throw new HttpError(400, `Razorpay payment status is "${payment.status}" and cannot be refunded.`);
  }
  const remainingPaise = payment.amount - (payment.amount_refunded ?? 0);
  const amountPaise = Math.min(toPaise(amount), remainingPaise);
  if (amountPaise <= 0) {
    throw new HttpError(400, 'No refundable balance remaining on this Razorpay payment.');
  }
  const cleanNotes: Record<string, string> = {};
  for (const [k, v] of Object.entries(notes)) {
    if (v !== undefined && v !== null && String(v).trim()) cleanNotes[k] = String(v).slice(0, 250);
  }
  const payload: Record<string, unknown> = { amount: amountPaise, speed: 'normal' };
  if (Object.keys(cleanNotes).length) payload.notes = cleanNotes;
  return call('POST', `/payments/${encodeURIComponent(cleanId)}/refund`, payload);
}
