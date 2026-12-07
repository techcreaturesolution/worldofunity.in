import crypto from 'node:crypto';
import { env, razorpayLive } from '../config/env.js';
import { HttpError } from '../utils/httpError.js';

const API = 'https://api.razorpay.com/v1';
const auth = () => `Basic ${Buffer.from(`${env.razorpay.keyId}:${env.razorpay.keySecret}`).toString('base64')}`;

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const r = await fetch(`${API}${path}`, { method, headers: { Authorization: auth(), 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const data = (await r.json().catch(() => ({}))) as T & { error?: { description?: string } };
  if (!r.ok) throw new HttpError(502, `Razorpay: ${data.error?.description || r.statusText}`);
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

export async function fetchPayment(paymentId: string): Promise<{ id: string; order_id: string; status: string; amount: number; method?: string }> {
  return call('GET', `/payments/${encodeURIComponent(paymentId)}`);
}

export async function refundPayment(paymentId: string, amount: number, notes: Record<string, string> = {}): Promise<{ id: string; status: string }> {
  if (!razorpayLive() || paymentId.startsWith('pay_demo_')) {
    if (!env.demoMode && !paymentId.startsWith('pay_demo_')) throw new HttpError(503, 'Razorpay is not configured');
    return { id: `rfnd_demo_${crypto.randomBytes(6).toString('hex')}`, status: 'processed' };
  }
  return call('POST', `/payments/${encodeURIComponent(paymentId)}/refund`, { amount: toPaise(amount), notes });
}
