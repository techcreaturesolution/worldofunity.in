import type { Types } from 'mongoose';
import { env } from '../config/env.js';
import { nextSeq } from '../models/Counter.js';
import { RETURN_STEP_SEQ, type ReturnRequestDoc, type ReturnStatus } from '../models/ReturnRequest.js';
import { getSettings } from '../models/Settings.js';
import { round2 } from '../utils/money.js';
import { sendMail } from './mail.js';
import { mapReturnCourierStatus } from './shipway.js';

export async function nextReturnNumber(): Promise<string> {
  const s = await getSettings();
  const yy = String(new Date().getFullYear()).slice(2);
  const seq = await nextSeq(`return-${yy}`);
  return `${s.invoicePrefix || 'WOU'}R${yy}${String(seq).padStart(6, '0')}`;
}

export function pushReturnTimeline(ret: ReturnRequestDoc, status: string, note = '', by?: Types.ObjectId | string) {
  ret.timeline.push({ status, note, at: new Date(), by: by as Types.ObjectId });
}

export function calcReturnRefundAmount(ret: ReturnRequestDoc): number {
  return round2(ret.items.reduce((s, i) => s + Number(i.total || 0), 0));
}

export async function notifyReturn(ret: ReturnRequestDoc, subjectTail: string, body: string) {
  if (!ret.customer?.email) return;
  const s = await getSettings();
  const link = `${env.publicUrl}/account/orders/${ret.order}`;
  await sendMail(ret.customer.email, `${s.storeName}: return ${ret.number} ${subjectTail}`, `Hi ${ret.customer.name || ''},\n\n${body}\n\nTrack your return: ${link}`);
}

const FINAL_STATUSES: ReturnStatus[] = ['REJECTED', 'CANCELLED', 'REFUNDED', 'CLOSED', 'SENT_BACK'];

/**
 * Applies a Shipway reverse-pickup tracking event using the fixed sequence map (`1–5`).
 * Ignores duplicate events and never moves progress backwards.
 */
export async function applyReturnCourierStatus(
  ret: ReturnRequestDoc,
  rawStatus: string,
  event?: { location?: string; at?: Date; key?: string },
): Promise<boolean> {
  const cleanStatus = String(rawStatus || '').trim();
  if (!cleanStatus) return false;
  const evAt = event?.at && !Number.isNaN(event.at.getTime()) ? event.at : new Date();
  const dedupeKey = event?.key || `${cleanStatus.toUpperCase()}|${event?.location || ''}|${evAt.toISOString().slice(0, 16)}`;

  if (!ret.shipway) ret.set('shipway', { events: [] });
  const existingEvents = ret.shipway?.events || [];
  if (existingEvents.some((e) => e.key === dedupeKey)) {
    return false;
  }
  ret.set('shipway.events', [...existingEvents, { status: cleanStatus, location: event?.location || '', at: evAt, key: dedupeKey }]);
  ret.set('shipway.status', cleanStatus);

  if (FINAL_STATUSES.includes(ret.status as ReturnStatus)) {
    await ret.save();
    return true;
  }

  const mapped = mapReturnCourierStatus(cleanStatus);
  if (!mapped) {
    await ret.save();
    return true;
  }

  if (mapped === 'CANCELLED') {
    ret.status = 'CANCELLED';
    pushReturnTimeline(ret, 'CANCELLED', `Courier: ${cleanStatus}`);
    await ret.save();
    await notifyReturn(ret, 'cancelled', `Your return request ${ret.number} for order ${ret.orderNumber} was cancelled (${cleanStatus}).`);
    return true;
  }

  if (mapped === 'PICKUP_QC_FAILED') {
    ret.status = 'PICKUP_QC_FAILED';
    pushReturnTimeline(ret, 'PICKUP_QC_FAILED', `Doorstep QC failed: ${cleanStatus}`);
    await ret.save();
    await notifyReturn(ret, 'pickup QC failed', `The doorstep quality check for your return ${ret.number} did not pass (${cleanStatus}). Our team will review and update you.`);
    return true;
  }

  const nextSeqNum = RETURN_STEP_SEQ[mapped] || 0;
  const currentSeq = Number(ret.statusSeq || 0);
  if (nextSeqNum > currentSeq) {
    ret.status = mapped;
    ret.statusSeq = nextSeqNum;
    if (mapped === 'AT_WAREHOUSE') ret.deliveredAt = evAt;
    pushReturnTimeline(ret, mapped, `Courier: ${cleanStatus}`);
    await ret.save();
    if (mapped === 'SHIPMENT_PICKED_UP') {
      await notifyReturn(ret, 'picked up', `Your return parcel for order ${ret.orderNumber} (AWB ${ret.shipway?.awb || '—'}) has been picked up and is heading to our warehouse.`);
    } else if (mapped === 'AT_WAREHOUSE') {
      await notifyReturn(ret, 'received at warehouse', `Your return parcel for order ${ret.orderNumber} has reached our warehouse. Quality check will be completed shortly before issuing your refund.`);
    }
    return true;
  }

  await ret.save();
  return true;
}
