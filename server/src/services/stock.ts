import type { ClientSession, Types } from 'mongoose';
import type { StockReason } from '../models/constants.js';
import { Inventory, StockMovement } from '../models/Inventory.js';
import { Location } from '../models/Location.js';
import { HttpError } from '../utils/httpError.js';
import { cached } from '../utils/cache.js';

export interface StockLine {
  product: Types.ObjectId | string;
  sku: string;
  qty: number;
  name?: string;
}

interface MoveOpts {
  reason: StockReason;
  ref?: string;
  note?: string;
  by?: Types.ObjectId | string;
  session?: ClientSession;
}

/**
 * Removes stock atomically per line; if any line is short, already-removed lines are put back
 * and a 409 lists the short items.
 */
export async function takeStock(locationId: Types.ObjectId | string, lines: StockLine[], opts: MoveOpts) {
  const done: StockLine[] = [];
  for (const line of lines) {
    const inv = await Inventory.findOneAndUpdate({ sku: line.sku, location: locationId, qty: { $gte: line.qty } }, { $inc: { qty: -line.qty } }, { returnDocument: 'after' });
    if (!inv) {
      for (const d of done) await Inventory.updateOne({ sku: d.sku, location: locationId }, { $inc: { qty: d.qty } });
      const have = await Inventory.findOne({ sku: line.sku, location: locationId }).lean();
      throw new HttpError(409, `Only ${have?.qty ?? 0} in stock for ${line.name || line.sku}`, { sku: line.sku, available: have?.qty ?? 0 });
    }
    done.push(line);
    await StockMovement.create({ product: line.product, sku: line.sku, location: locationId, change: -line.qty, balance: inv.qty, reason: opts.reason, ref: opts.ref, note: opts.note, by: opts.by });
  }
}

export async function addStock(locationId: Types.ObjectId | string, lines: StockLine[], opts: MoveOpts) {
  for (const line of lines) {
    if (!line.qty) continue;
    const inv = await Inventory.findOneAndUpdate({ sku: line.sku, location: locationId }, { $inc: { qty: line.qty }, $setOnInsert: { product: line.product } }, { upsert: true, returnDocument: 'after' });
    await StockMovement.create({ product: line.product, sku: line.sku, location: locationId, change: line.qty, balance: inv!.qty, reason: opts.reason, ref: opts.ref, note: opts.note, by: opts.by });
  }
}

/** Sets an absolute quantity (stock count) and records the difference. */
export async function setStock(locationId: Types.ObjectId | string, line: StockLine, opts: MoveOpts & { lowStockAt?: number }) {
  const before = await Inventory.findOne({ sku: line.sku, location: locationId });
  const diff = line.qty - (before?.qty ?? 0);
  const update: Record<string, unknown> = { qty: line.qty, product: line.product };
  if (opts.lowStockAt !== undefined) update.lowStockAt = opts.lowStockAt;
  const inv = await Inventory.findOneAndUpdate({ sku: line.sku, location: locationId }, { $set: update }, { upsert: true, returnDocument: 'after' });
  if (diff) await StockMovement.create({ product: line.product, sku: line.sku, location: locationId, change: diff, balance: inv!.qty, reason: opts.reason, ref: opts.ref, note: opts.note, by: opts.by });
  return inv!;
}

export async function optionalOnlineLocation() {
  return cached('shop:onlineLocation', 120_000, async () =>
    (await Location.findOne({ fulfilsOnline: true, isActive: true }).lean()) ??
    (await Location.findOne({ type: 'warehouse', isActive: true }).lean()) ??
    (await Location.findOne({ isActive: true }).lean()),
  );
}

export async function onlineLocation() {
  const loc = await optionalOnlineLocation();
  if (!loc) throw new HttpError(503, 'No fulfilment location configured');
  return loc;
}

/** sku -> available qty at a location. */
export async function stockMap(locationId: Types.ObjectId | string, skus: string[]): Promise<Map<string, number>> {
  const rows = await Inventory.find({ location: locationId, sku: { $in: skus } }).lean();
  return new Map(rows.map((r) => [r.sku, r.qty]));
}
