import crypto from 'node:crypto';
import { env, shiprocketLive } from '../config/env.js';
import type { OrderDoc } from '../models/Order.js';
import { HttpError } from '../utils/httpError.js';

let token: { value: string; expires: number } | null = null;

async function getToken(): Promise<string> {
  if (token && token.expires > Date.now()) return token.value;
  const r = await fetch(`${env.shiprocket.baseUrl}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: env.shiprocket.email, password: env.shiprocket.password }) });
  const data = (await r.json().catch(() => ({}))) as { token?: string; message?: string };
  if (!r.ok || !data.token) throw new HttpError(502, `Shiprocket login failed: ${data.message || r.statusText}`);
  // Tokens are valid for 10 days; refresh after 9.
  token = { value: data.token, expires: Date.now() + 9 * 24 * 3600 * 1000 };
  return token.value;
}

// Shiprocket responses vary by endpoint; callers pick the fields they need.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Json = any;

async function call(method: string, path: string, body?: unknown): Promise<Json> {
  const r = await fetch(`${env.shiprocket.baseUrl}${path}`, { method, headers: { Authorization: `Bearer ${await getToken()}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  if (r.status === 401) token = null;
  const data: Json = await r.json().catch(() => ({}));
  if (!r.ok) {
    const errs = data?.errors ? Object.values(data.errors).flat().join('; ') : '';
    throw new HttpError(502, `Shiprocket: ${errs || data?.message || r.statusText}`);
  }
  return data;
}

const demo = () => {
  if (!env.demoMode) throw new HttpError(503, 'Shiprocket is not configured');
};
const rand = (n: number) => String(crypto.randomInt(10 ** (n - 1), 10 ** n));

export const isDemoShipping = () => !shiprocketLive();

export interface CourierOption {
  courierId: number;
  name: string;
  rate: number;
  etd: string;
  estimatedDays: number;
  cod: boolean;
  rating: number;
}

export async function serviceability(pickupPincode: string, deliveryPincode: string, weightKg: number, cod: boolean): Promise<{ serviceable: boolean; couriers: CourierOption[] }> {
  if (!shiprocketLive()) {
    demo();
    const ok = /^[1-9]\d{5}$/.test(deliveryPincode);
    const days = deliveryPincode.slice(0, 2) === pickupPincode.slice(0, 2) ? 2 : 5;
    const etd = new Date(Date.now() + days * 86400000).toDateString();
    return {
      serviceable: ok,
      couriers: ok
        ? [
            { courierId: 1, name: 'Demo Express (Air)', rate: 75 + Math.round(weightKg * 40), etd, estimatedDays: days, cod, rating: 4.4 },
            { courierId: 2, name: 'Demo Surface', rate: 45 + Math.round(weightKg * 25), etd: new Date(Date.now() + (days + 2) * 86400000).toDateString(), estimatedDays: days + 2, cod, rating: 4.0 },
          ]
        : [],
    };
  }
  const q = new URLSearchParams({ pickup_postcode: pickupPincode, delivery_postcode: deliveryPincode, weight: String(weightKg), cod: cod ? '1' : '0' });
  const data = await call('GET', `/courier/serviceability/?${q}`);
  const list: Json[] = data?.data?.available_courier_companies || [];
  return {
    serviceable: list.length > 0,
    couriers: list.map((c) => ({ courierId: c.courier_company_id, name: c.courier_name, rate: Number(c.rate || c.freight_charge || 0), etd: c.etd || '', estimatedDays: Number(c.estimated_delivery_days || 0), cod: Boolean(c.cod), rating: Number(c.rating || 0) })),
  };
}

export interface PickupInfo {
  nickname: string;
}

/** Creates the Shiprocket order + shipment for an online order. */
export async function createShipment(order: OrderDoc, pickup: PickupInfo, pkg: { length: number; breadth: number; height: number; weightKg: number }, customerEmail = '') {
  if (!shiprocketLive()) {
    demo();
    return { srOrderId: `DEMO${rand(8)}`, shipmentId: `DEMO${rand(9)}` };
  }
  const a = order.shippingAddress!;
  const [first, ...rest] = String(a.name || order.customer?.name || 'Customer').split(' ');
  const body = {
    order_id: order.number,
    order_date: new Date(order.createdAt as Date).toISOString().slice(0, 16).replace('T', ' '),
    pickup_location: pickup.nickname,
    billing_customer_name: first,
    billing_last_name: rest.join(' '),
    billing_address: a.line1,
    billing_address_2: [a.line2, a.landmark].filter(Boolean).join(', '),
    billing_city: a.city,
    billing_pincode: a.pincode,
    billing_state: a.state,
    billing_country: a.country || 'India',
    billing_email: customerEmail || order.customer?.email || '',
    billing_phone: a.phone,
    shipping_is_billing: true,
    order_items: order.items.map((i) => ({ name: i.variant ? `${i.name} (${i.variant})` : i.name, sku: i.sku, units: i.qty, selling_price: i.price, discount: i.qty ? Math.round((i.discount / i.qty) * 100) / 100 : 0, hsn: i.hsn || undefined, tax: i.gstRate })),
    payment_method: order.paymentMethod === 'cod' ? 'COD' : 'Prepaid',
    shipping_charges: order.shippingCharge,
    transaction_charges: order.codCharge,
    total_discount: 0,
    sub_total: order.total,
    length: pkg.length,
    breadth: pkg.breadth,
    height: pkg.height,
    weight: pkg.weightKg,
  };
  const data = await call('POST', '/orders/create/adhoc', body);
  if (!data?.shipment_id) throw new HttpError(502, `Shiprocket did not create a shipment: ${data?.message || 'unknown error'}`);
  return { srOrderId: String(data.order_id), shipmentId: String(data.shipment_id) };
}

export async function assignAwb(shipmentId: string, courierId?: number): Promise<{ awb: string; courier: string }> {
  if (!shiprocketLive()) {
    demo();
    return { awb: `DEMOAWB${rand(10)}`, courier: courierId === 2 ? 'Demo Surface' : 'Demo Express (Air)' };
  }
  const data = await call('POST', '/courier/assign/awb', { shipment_id: shipmentId, ...(courierId ? { courier_id: courierId } : {}) });
  const d = data?.response?.data;
  if (!d?.awb_code) throw new HttpError(502, `Shiprocket could not assign an AWB: ${data?.response?.data?.awb_assign_error || data?.message || 'unknown error'}`);
  return { awb: String(d.awb_code), courier: String(d.courier_name || '') };
}

export async function schedulePickup(shipmentId: string): Promise<void> {
  if (!shiprocketLive()) return demo();
  await call('POST', '/courier/generate/pickup', { shipment_id: [shipmentId] });
}

export async function generateLabel(shipmentId: string): Promise<string> {
  if (!shiprocketLive()) {
    demo();
    return '';
  }
  const data = await call('POST', '/courier/generate/label', { shipment_id: [shipmentId] });
  return String(data?.label_url || '');
}

export async function cancelShipment(srOrderId: string): Promise<void> {
  if (!shiprocketLive()) return demo();
  await call('POST', '/orders/cancel', { ids: [Number(srOrderId)] });
}

export async function trackAwb(awb: string): Promise<{ status: string; events: { status: string; location: string; at: Date }[]; trackingUrl: string; etd: string }> {
  if (!shiprocketLive()) {
    demo();
    return { status: '', events: [], trackingUrl: '', etd: '' };
  }
  const data = await call('GET', `/courier/track/awb/${encodeURIComponent(awb)}`);
  const t = data?.tracking_data || {};
  const track = t.shipment_track?.[0] || {};
  return {
    status: String(track.current_status || ''),
    events: (t.shipment_track_activities || []).map((e: Json) => ({ status: String(e.activity || e['sr-status-label'] || ''), location: String(e.location || ''), at: new Date(e.date) })),
    trackingUrl: String(t.track_url || ''),
    etd: String(t.etd || ''),
  };
}

/** Maps Shiprocket shipment status text to our order status (undefined = no change). */
export function mapCourierStatus(status: string): 'shipped' | 'out_for_delivery' | 'delivered' | 'returned' | undefined {
  const s = status.toUpperCase();
  if (/RTO.*DELIVERED|RETURNED/.test(s)) return 'returned';
  if (/OUT FOR DELIVERY/.test(s)) return 'out_for_delivery';
  if (/^DELIVERED$|^DELIVERED\b/.test(s)) return 'delivered';
  if (/PICKED UP|IN TRANSIT|SHIPPED|REACHED|DISPATCHED/.test(s)) return 'shipped';
  return undefined;
}
