import crypto from 'node:crypto';
import { env, shipwayLive } from '../config/env.js';
import type { OrderDoc } from '../models/Order.js';
import { HttpError } from '../utils/httpError.js';

// Shipway API endpoints verified against https://app.shipway.com/api docs.
// Verify exact response field names on first live call (response shapes can vary slightly by courier/plan).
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

export interface ShipwayWarehouse {
  warehouseId: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  address1: string;
  address2: string;
  city: string;
  state: string;
  pincode: string;
  gstin: string;
  isDefault: boolean;
}

const STATE_CODES: Record<string, string> = {
  AN: 'Andaman and Nicobar Islands',
  AP: 'Andhra Pradesh',
  AR: 'Arunachal Pradesh',
  AS: 'Assam',
  BR: 'Bihar',
  CH: 'Chandigarh',
  CG: 'Chhattisgarh',
  CT: 'Chhattisgarh',
  DL: 'Delhi',
  DN: 'Dadra and Nagar Haveli and Daman and Diu',
  DD: 'Dadra and Nagar Haveli and Daman and Diu',
  GA: 'Goa',
  GJ: 'Gujarat',
  HR: 'Haryana',
  HP: 'Himachal Pradesh',
  JK: 'Jammu and Kashmir',
  JH: 'Jharkhand',
  KA: 'Karnataka',
  KL: 'Kerala',
  LA: 'Ladakh',
  LD: 'Lakshadweep',
  MP: 'Madhya Pradesh',
  MH: 'Maharashtra',
  MN: 'Manipur',
  ML: 'Meghalaya',
  MZ: 'Mizoram',
  NL: 'Nagaland',
  OD: 'Odisha',
  OR: 'Odisha',
  PB: 'Punjab',
  PY: 'Puducherry',
  RJ: 'Rajasthan',
  SK: 'Sikkim',
  TN: 'Tamil Nadu',
  TG: 'Telangana',
  TS: 'Telangana',
  TR: 'Tripura',
  UP: 'Uttar Pradesh',
  UK: 'Uttarakhand',
  UT: 'Uttarakhand',
  WB: 'West Bengal',
};

/** Fetches registered pickup warehouses from Shipway (`GET /getwarehouses`). */
export async function listWarehouses(): Promise<ShipwayWarehouse[]> {
  if (!shipwayLive()) {
    demo();
    return [
      {
        warehouseId: '1',
        name: 'Demo Warehouse',
        company: 'World of Unity',
        email: '',
        phone: '+91-9426801194',
        address1: 'Near Unity Food Court, PitruVandan Premises',
        address2: 'Near Mota Chiloda Circle, NH 48, Shiholi Moti',
        city: 'Gandhinagar',
        state: 'Gujarat',
        pincode: '382355',
        gstin: '',
        isDefault: true,
      },
    ];
  }
  const data = await call('GET', '/getwarehouses');
  // Shipway returns `{ success: 1, error: "", message: { "<warehouse_id>": { ... } } }`.
  const raw = data?.message ?? data?.warehouses ?? data?.data ?? data?.response ?? data;
  const rows: Json[] = Array.isArray(raw) ? raw : raw && typeof raw === 'object' ? Object.values(raw) : [];
  return rows
    .filter((w) => w && typeof w === 'object')
    .map((w) => {
      const code = String(w.state ?? '').trim().toUpperCase();
      return {
        warehouseId: String(w.warehouse_id ?? w.warehouseId ?? w.id ?? '').trim(),
        name: String(w.title ?? w.warehouse_name ?? w.name ?? w.company ?? w.contact_person_name ?? 'Shipway Warehouse').trim(),
        company: String(w.company ?? '').trim(),
        email: String(w.email ?? '').trim(),
        phone: String(w.phone ?? '').trim(),
        address1: String(w.address_1 ?? w.address1 ?? w.address ?? '').trim(),
        address2: String(w.address_2 ?? w.address2 ?? '').trim(),
        city: String(w.city ?? '').trim(),
        state: STATE_CODES[code] || String(w.state ?? '').trim(),
        pincode: String(w.pincode ?? w.zipcode ?? w.pin_code ?? '').trim(),
        gstin: String(w.gst_no ?? w.gstin ?? '').trim(),
        isDefault: String(w.default ?? '0') === '1',
      };
    })
    .filter((w) => Boolean(w.warehouseId))
    .sort((a, b) => Number(b.isDefault) - Number(a.isDefault));
}

/** Fetches configured carrier(s) from Shipway (`GET /getcarrier`). */
export async function listCarriers(carrierId?: number | string): Promise<Json[]> {
  if (!shipwayLive()) {
    demo();
    return [
      { carrier_id: 1, courier_name: 'Demo Express (Air)' },
      { carrier_id: 2, courier_name: 'Demo Surface' },
    ];
  }
  const q = carrierId ? `?carrierid=${encodeURIComponent(String(carrierId))}` : '';
  const data = await call('GET', `/getcarrier${q}`);
  const rows = data?.message ?? data?.data ?? data?.carriers ?? data;
  return Array.isArray(rows) ? rows : rows ? [rows] : [];
}

/** Checks if a single delivery pincode is serviceable (`GET /pincodeserviceable`). */
export async function checkPincodeServiceable(pincode: string): Promise<boolean> {
  if (!shipwayLive()) {
    demo();
    return /^[1-9]\d{5}$/.test(pincode);
  }
  const q = new URLSearchParams({ pincode });
  const data = await call('GET', `/pincodeserviceable?${q}`);
  if (typeof data?.serviceable === 'boolean') return data.serviceable;
  const rows = data?.message ?? data?.data ?? data;
  return Array.isArray(rows) ? rows.length > 0 : Boolean(data?.success !== false && rows);
}

/** Checks courier serviceability and shipping rates for a pincode pair (`GET /getshipwaycarrierrates`). */
export async function serviceability(
  pickupPincode: string,
  deliveryPincode: string,
  weightKg: number,
  cod: boolean,
  dims?: { length?: number; breadth?: number; height?: number },
): Promise<{ serviceable: boolean; chargeableWeightKg: number; couriers: CourierOption[] }> {
  const deadKg = Math.max(0.1, Number(weightKg) || 0.5);
  const hasDims = Boolean(dims?.length && dims?.breadth && dims?.height && dims.length > 0 && dims.breadth > 0 && dims.height > 0);
  const volKg = hasDims ? (dims!.length! * dims!.breadth! * dims!.height!) / 5000 : 0;
  const chargeableWeightKg = Math.round(Math.max(deadKg, volKg) * 100) / 100;
  if (!shipwayLive()) {
    demo();
    const ok = /^[1-9]\d{5}$/.test(deliveryPincode);
    const days = deliveryPincode.slice(0, 2) === pickupPincode.slice(0, 2) ? 2 : 5;
    const etd = new Date(Date.now() + days * 86400000).toDateString();
    return {
      serviceable: ok,
      chargeableWeightKg,
      couriers: ok
        ? [
            { courierId: 1, name: 'Demo Express (Air)', rate: 75 + Math.round(chargeableWeightKg * 40), etd, estimatedDays: days, cod, rating: 4.4 },
            { courierId: 2, name: 'Demo Surface', rate: 45 + Math.round(chargeableWeightKg * 25), etd: new Date(Date.now() + (days + 2) * 86400000).toDateString(), estimatedDays: days + 2, cod, rating: 4.0 },
          ]
        : [],
    };
  }
  const q = new URLSearchParams({
    fromPincode: pickupPincode,
    toPincode: deliveryPincode,
    paymentType: cod ? 'cod' : 'prepaid',
    // Shipway's rate API expects weight in kg (unlike POST /v2orders, where order_weight is in grams).
    weight: String(chargeableWeightKg),
    ...(hasDims
      ? {
          length: String(dims!.length),
          breadth: String(dims!.breadth),
          height: String(dims!.height),
        }
      : {}),
  });
  const data = await call('GET', `/getshipwaycarrierrates?${q}`);
  const list: Json[] = Array.isArray(data?.rate_card)
    ? data.rate_card
    : Array.isArray(data?.message)
      ? data.message
      : Array.isArray(data?.data)
        ? data.data
        : Array.isArray(data?.response)
          ? data.response
          : [];
  return {
    serviceable: list.length > 0,
    chargeableWeightKg,
    couriers: list.map((c) => ({
      courierId: Number(c.carrier_id ?? c.courier_id ?? 0),
      name: String(c.courier_name ?? c.carrier_name ?? c.name ?? ''),
      rate: Number(c.delivery_charge ?? c.rate ?? c.freight_charge ?? c.shipping_charge ?? 0),
      etd: String(c.etd ?? c.expected_delivery_date ?? ''),
      estimatedDays: Number(c.estimated_delivery_days ?? c.estimated_days ?? c.tat ?? 0),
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
  courierId?: number,
) {
  if (!shipwayLive()) {
    demo();
    return { providerOrderId: `SWDEMO${rand(8)}`, shipmentId: `SWDEMO${rand(9)}`, awb: '', labelUrl: '', courier: '' };
  }
  const a = order.shippingAddress!;
  const [first, ...rest] = String(a.name || order.customer?.name || 'Customer').trim().split(/\s+/);
  const warehouseId = pickup.warehouseId ?? (env.shipway.warehouseId || undefined);
  const body = {
    order_id: order.number,
    order_date: new Date(order.createdAt as Date).toISOString().slice(0, 19).replace('T', ' '),
    payment_type: order.paymentMethod === 'cod' ? 'C' : 'P',
    order_total: String(order.total),
    discount: String(order.discount || 0),
    shipping: String(order.shippingCharge || 0),
    taxes: String(order.taxTotal || 0),
    ...(courierId ? { carrier_id: courierId } : {}),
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
      product_quantity: String(i.qty),
      price: String(i.price),
      discount: String(i.qty ? Math.round((i.discount / i.qty) * 100) / 100 : 0),
      tax_rate: String(i.gstRate || 0),
      tax_title: order.interState ? 'IGST' : 'CGST+SGST',
      hsn_code: i.hsn || '',
    })),
  };
  const data = await call('POST', '/v2orders', body);
  const shipwayId = String(data?.order_id ?? data?.shipment_id ?? order.number);
  const awb = String(data?.AWB ?? data?.awb ?? data?.awb_code ?? '');
  const labelUrl = String(data?.shipping_url ?? data?.label_url ?? data?.shipping_label ?? '');
  const courier = String(data?.courier_name ?? data?.carrier_name ?? (data?.carrier_id ? `Carrier #${data.carrier_id}` : ''));
  return {
    providerOrderId: shipwayId,
    shipmentId: String(data?.shipment_id ?? shipwayId),
    awb,
    labelUrl,
    courier,
  };
}

/**
 * Generates/assigns AWB on Shipway via `POST /v2orders`.
 * Note: `POST /v2orders` can auto-assign a recommended carrier and return `AWB` + `shipping_url` in one call.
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
  const awb = String(data?.AWB ?? data?.awb ?? data?.awb_code ?? data?.message?.AWB ?? data?.message?.awb ?? '');
  const courier = String(data?.courier_name ?? data?.carrier_name ?? data?.message?.courier_name ?? '');
  if (!awb) throw new HttpError(502, `Shipway did not return an AWB: ${data?.message || 'verify endpoint/carrier in Shipway API docs'}`);
  return { awb, courier };
}

/** Creates an order manifest / schedules pickup (`POST /Createmanifest/`). */
export async function schedulePickup(shipmentId: string): Promise<void> {
  if (!shipwayLive()) return demo();
  await call('POST', '/Createmanifest/', { order_ids: [shipmentId] });
}

/** Returns label URL when available from Shipway (`GET /getorders?orderid=...`). */
export async function generateLabel(shipmentId: string): Promise<string> {
  if (!shipwayLive()) {
    demo();
    return '';
  }
  const data = await call('GET', `/getorders?orderid=${encodeURIComponent(shipmentId)}`);
  const row = Array.isArray(data?.message) ? data.message[0] : Array.isArray(data?.data) ? data.data[0] : data?.message;
  return String(row?.shipping_url ?? row?.shipping_label ?? row?.label_url ?? '');
}

/** Cancels a Shipway order before pickup (`POST /Cancelorders/`). */
export async function cancelShipment(orderOrShipmentId: string): Promise<void> {
  if (!shipwayLive()) return demo();
  await call('POST', '/Cancelorders/', { order_ids: [orderOrShipmentId] });
}

/** Fetches live tracking status & scan history for an AWB (`GET /tracking`). */
export async function trackAwb(awb: string): Promise<{ status: string; events: { status: string; location: string; at: Date }[]; trackingUrl: string; etd: string }> {
  if (!shipwayLive()) {
    demo();
    return { status: '', events: [], trackingUrl: '', etd: '' };
  }
  const q = new URLSearchParams({ awb_numbers: awb, tracking_history: '1' });
  const data = await call('GET', `/tracking?${q}`);
  const rows = data?.message ?? data?.data ?? data;
  const row = Array.isArray(rows) ? rows[0] || {} : rows && typeof rows === 'object' ? rows[awb] ?? rows : {};
  const scans: Json[] = Array.isArray(row?.shipment_status_scan)
    ? row.shipment_status_scan
    : Array.isArray(row?.tracking_history)
      ? row.tracking_history
      : Array.isArray(row?.scans)
        ? row.scans
        : [];
  return {
    status: String(row?.shipment_status_name ?? row?.current_status ?? row?.shipment_status ?? row?.status ?? ''),
    events: scans.map((e) => ({
      status: String(e.status ?? e.activity ?? e.remarks ?? ''),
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
