import crypto from 'node:crypto';
import { env, shipwayLive } from '../config/env.js';
import type { OrderDoc } from '../models/Order.js';
import { HttpError } from '../utils/httpError.js';

// Shipway API responses vary by endpoint and account plan; verify field names against your Shipway API docs / Postman collection.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Json = any;

function authHeader(): string {
  const token = Buffer.from(`${env.shipway.email}:${env.shipway.licenseKey}`).toString('base64');
  return `Basic ${token}`;
}

async function call(method: 'GET' | 'POST' | 'PUT' | 'DELETE', path: string, body?: unknown): Promise<Json> {
  const r = await fetch(`${env.shipway.baseUrl}${path}`, {
    method,
    headers: {
      Authorization: authHeader(),
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data: Json = await r.json().catch(() => ({}));
  if (!r.ok || data?.success === false) {
    const errs = Array.isArray(data?.error)
      ? data.error.join('; ')
      : typeof data?.error === 'string'
        ? data.error
        : typeof data?.message === 'string'
          ? data.message
          : '';
    throw new HttpError(502, `Shipway: ${errs || r.statusText}`);
  }
  return data;
}

const demo = () => {
  if (!env.demoMode) throw new HttpError(503, 'Shipway is not configured');
};
const rand = (n: number) => String(crypto.randomInt(10 ** (n - 1), 10 ** n));

export const isDemoShipping = () => !shipwayLive();

export interface CourierOption {
  courierId: number;
  name: string;
  rate: number;
  etd: string;
  estimatedDays: number;
  cod: boolean;
  rating: number;
}

export interface PickupInfo {
  nickname: string;
  warehouseId?: string | number;
}

/** Fetches registered pickup warehouses from Shipway (useful for verifying warehouse_id). */
export async function listWarehouses(): Promise<Json[]> {
  if (!shipwayLive()) {
    demo();
    return [{ warehouse_id: 1, name: 'Demo Warehouse' }];
  }
  const data = await call('GET', '/getwarehouses');
  return Array.isArray(data?.message) ? data.message : Array.isArray(data?.data) ? data.data : Array.isArray(data) ? data : [];
}

/** Checks courier serviceability and shipping rates for a pincode pair. */
export async function serviceability(
  pickupPincode: string,
  deliveryPincode: string,
  weightKg: number,
  cod: boolean,
): Promise<{ serviceable: boolean; couriers: CourierOption[] }> {
  if (!shipwayLive()) {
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
  // Verify exact query parameter names (`fromPincode`, `toPincode`, `paymentType`, `weight`) against your Shipway account docs.
  const q = new URLSearchParams({
    fromPincode: pickupPincode,
    toPincode: deliveryPincode,
    paymentType: cod ? 'cod' : 'prepaid',
    weight: String(Math.max(100, Math.round(weightKg * 1000))),
  });
  const data = await call('GET', `/getcarrierrates?${q}`);
  const list: Json[] = Array.isArray(data?.rate_card)
    ? data.rate_card
    : Array.isArray(data?.message)
      ? data.message
      : Array.isArray(data?.data)
        ? data.data
        : [];
  return {
    serviceable: list.length > 0,
    couriers: list.map((c) => ({
      courierId: Number(c.carrier_id ?? c.courier_id ?? 0),
      name: String(c.courier_name ?? c.carrier_name ?? c.name ?? ''),
      rate: Number(c.delivery_charge ?? c.rate ?? c.freight_charge ?? 0),
      etd: String(c.etd ?? c.expected_delivery_date ?? ''),
      estimatedDays: Number(c.estimated_delivery_days ?? c.estimated_days ?? 0),
      cod: cod || Boolean(c.cod),
      rating: Number(c.rating ?? 0),
    })),
  };
}

/** Creates an order/shipment in Shipway via POST /v2orders. */
export async function createShipment(
  order: OrderDoc,
  pickup: PickupInfo,
  pkg: { length: number; breadth: number; height: number; weightKg: number },
  customerEmail = '',
) {
  if (!shipwayLive()) {
    demo();
    return { providerOrderId: `SWDEMO${rand(8)}`, shipmentId: `SWDEMO${rand(9)}` };
  }
  const a = order.shippingAddress!;
  const [first, ...rest] = String(a.name || order.customer?.name || 'Customer').trim().split(/\s+/);
  const warehouseId = pickup.warehouseId ?? (env.shipway.warehouseId || undefined);
  const body = {
    order_id: order.number,
    order_date: new Date(order.createdAt as Date).toISOString().slice(0, 19).replace('T', ' '),
    payment_type: order.paymentMethod === 'cod' ? 'C' : 'P',
    order_total: order.total,
    discount: order.discount,
    shipping_cost: order.shippingCharge,
    ...(warehouseId ? { warehouse_id: Number.isNaN(Number(warehouseId)) ? warehouseId : Number(warehouseId) } : {}),
    email: customerEmail || order.customer?.email || '',
    shipping_firstname: first,
    shipping_lastname: rest.join(' '),
    shipping_phone: a.phone,
    shipping_address: a.line1,
    shipping_address2: [a.line2, a.landmark].filter(Boolean).join(', '),
    shipping_city: a.city,
    shipping_state: a.state,
    shipping_country: a.country || 'India',
    shipping_zipcode: a.pincode,
    billing_firstname: first,
    billing_lastname: rest.join(' '),
    billing_phone: a.phone,
    billing_address: a.line1,
    billing_address2: [a.line2, a.landmark].filter(Boolean).join(', '),
    billing_city: a.city,
    billing_state: a.state,
    billing_country: a.country || 'India',
    billing_zipcode: a.pincode,
    order_weight: String(Math.max(100, Math.round(pkg.weightKg * 1000))),
    box_length: String(pkg.length),
    box_breadth: String(pkg.breadth),
    box_height: String(pkg.height),
    products: order.items.map((i) => ({
      product: i.variant ? `${i.name} (${i.variant})` : i.name,
      product_code: i.sku,
      amount: i.qty,
      price: i.price,
      discount: i.qty ? Math.round((i.discount / i.qty) * 100) / 100 : 0,
      tax_rate: i.gstRate,
      hsn_code: i.hsn || '',
    })),
  };
  const data = await call('POST', '/v2orders', body);
  const shipwayId = String(data?.order_id ?? data?.shipment_id ?? order.number);
  return {
    providerOrderId: shipwayId,
    shipmentId: String(data?.shipment_id ?? shipwayId),
    awb: data?.awb ? String(data.awb) : '',
    labelUrl: data?.label_url ? String(data.label_url) : '',
  };
}

/**
 * Generates/assigns AWB on Shipway.
 * NOTE: Verify the exact payload/endpoint (`POST /v2orders` with `carrier_id`, or account-specific AWB endpoint)
 * in your Shipway dashboard API docs once your account keys are active.
 */
export async function assignAwb(shipmentId: string, courierId?: number): Promise<{ awb: string; courier: string }> {
  if (!shipwayLive()) {
    demo();
    return { awb: `SWDEMOAWB${rand(8)}`, courier: courierId === 2 ? 'Demo Surface' : 'Demo Express (Air)' };
  }
  const data = await call('POST', '/v2orders', {
    order_id: shipmentId,
    ...(courierId ? { carrier_id: courierId } : {}),
  });
  const awb = String(data?.awb ?? data?.awb_code ?? data?.message?.awb ?? '');
  const courier = String(data?.courier_name ?? data?.carrier_name ?? data?.message?.courier_name ?? '');
  if (!awb) throw new HttpError(502, `Shipway did not return an AWB: ${data?.message || 'verify endpoint/carrier in Shipway API docs'}`);
  return { awb, courier };
}

/** Schedules pickup / manifest generation (update endpoint if your Shipway plan uses a separate manifest URL). */
export async function schedulePickup(shipmentId: string): Promise<void> {
  if (!shipwayLive()) return demo();
  await call('POST', '/manifest', { order_ids: [shipmentId] });
}

/** Returns label URL when available from Shipway. */
export async function generateLabel(shipmentId: string): Promise<string> {
  if (!shipwayLive()) {
    demo();
    return '';
  }
  const data = await call('GET', `/getorders?orderid=${encodeURIComponent(shipmentId)}`);
  const row = Array.isArray(data?.message) ? data.message[0] : Array.isArray(data?.data) ? data.data[0] : data?.message;
  return String(row?.shipping_label ?? row?.label_url ?? '');
}

/** Cancels a Shipway order/shipment before pickup. */
export async function cancelShipment(orderOrShipmentId: string): Promise<void> {
  if (!shipwayLive()) return demo();
  await call('POST', '/ordercancel', { order_id: [orderOrShipmentId] });
}

/** Fetches live tracking status & scan history for an AWB or order ID. */
export async function trackAwb(awb: string): Promise<{ status: string; events: { status: string; location: string; at: Date }[]; trackingUrl: string; etd: string }> {
  if (!shipwayLive()) {
    demo();
    return { status: '', events: [], trackingUrl: '', etd: '' };
  }
  const data = await call('GET', `/getorders?awb=${encodeURIComponent(awb)}`);
  const row = Array.isArray(data?.message) ? data.message[0] : Array.isArray(data?.data) ? data.data[0] : data?.message || {};
  const scans: Json[] = Array.isArray(row?.shipment_status_scan) ? row.shipment_status_scan : Array.isArray(row?.scans) ? row.scans : [];
  return {
    status: String(row?.shipment_status_name ?? row?.current_status ?? row?.shipment_status ?? ''),
    events: scans.map((e) => ({
      status: String(e.status ?? e.activity ?? ''),
      location: String(e.location ?? ''),
      at: e.datetime || e.date ? new Date(e.datetime || e.date) : new Date(),
    })),
    trackingUrl: String(row?.tracking_url ?? row?.track_url ?? ''),
    etd: String(row?.etd ?? row?.expected_delivery_date ?? ''),
  };
}

/** Maps Shipway status text to our order status (undefined = no change). */
export function mapCourierStatus(status: string): 'shipped' | 'out_for_delivery' | 'delivered' | 'returned' | undefined {
  const s = status.toUpperCase();
  if (/RTO.*DELIVERED|RETURNED/.test(s)) return 'returned';
  if (/OUT FOR DELIVERY/.test(s)) return 'out_for_delivery';
  if (/^DELIVERED$|^DELIVERED\b/.test(s)) return 'delivered';
  if (/PICKED UP|IN TRANSIT|SHIPPED|REACHED|DISPATCHED|MANIFESTED/.test(s)) return 'shipped';
  return undefined;
}
