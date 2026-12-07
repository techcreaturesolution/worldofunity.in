import mongoose from 'mongoose';
import { STOCK_REASONS } from './constants.js';

const inventorySchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    sku: { type: String, required: true },
    location: { type: mongoose.Schema.Types.ObjectId, ref: 'Location', required: true, index: true },
    qty: { type: Number, default: 0 },
    lowStockAt: { type: Number, default: 5 },
  },
  { timestamps: true },
);
inventorySchema.index({ sku: 1, location: 1 }, { unique: true });
export const Inventory = mongoose.model('Inventory', inventorySchema);

const movementSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', index: true },
    sku: { type: String, required: true, index: true },
    location: { type: mongoose.Schema.Types.ObjectId, ref: 'Location', required: true, index: true },
    change: { type: Number, required: true },
    balance: { type: Number, required: true },
    reason: { type: String, enum: STOCK_REASONS, required: true },
    ref: { type: String, default: '' },
    note: { type: String, default: '' },
    by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
movementSchema.index({ createdAt: -1 });
export const StockMovement = mongoose.model('StockMovement', movementSchema);

const transferSchema = new mongoose.Schema(
  {
    number: { type: String, required: true, unique: true },
    from: { type: mongoose.Schema.Types.ObjectId, ref: 'Location', required: true },
    to: { type: mongoose.Schema.Types.ObjectId, ref: 'Location', required: true },
    items: [{ _id: false, product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' }, sku: String, name: String, qty: Number }],
    status: { type: String, enum: ['dispatched', 'received', 'cancelled'], default: 'dispatched' },
    note: { type: String, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    receivedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    receivedAt: Date,
  },
  { timestamps: true },
);
export const StockTransfer = mongoose.model('StockTransfer', transferSchema);
