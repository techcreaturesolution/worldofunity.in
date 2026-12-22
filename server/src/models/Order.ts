import mongoose, { type HydratedDocument, type InferSchemaType } from 'mongoose';
import { ORDER_STATUS, PAYMENT_METHODS } from './constants.js';

const itemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    sku: { type: String, required: true },
    name: { type: String, required: true },
    variant: { type: String, default: '' },
    image: { type: String, default: '' },
    hsn: { type: String, default: '' },
    qty: { type: Number, required: true, min: 1 },
    mrp: { type: Number, required: true },
    price: { type: Number, required: true },
    gstRate: { type: Number, required: true },
    /** Line amounts after the order discount is shared out; GST inclusive. */
    discount: { type: Number, default: 0 },
    total: { type: Number, required: true },
    taxable: { type: Number, required: true },
    tax: { type: Number, required: true },
    returnedQty: { type: Number, default: 0 },
  },
  { _id: false },
);

const addressSchema = new mongoose.Schema(
  { name: String, phone: String, line1: String, line2: String, landmark: String, city: String, state: String, pincode: String, country: { type: String, default: 'India' } },
  { _id: false },
);

const orderSchema = new mongoose.Schema(
  {
    number: { type: String, required: true, unique: true },
    channel: { type: String, enum: ['online', 'pos'], required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    customer: { name: String, email: String, mobile: String, gstin: String },
    location: { type: mongoose.Schema.Types.ObjectId, ref: 'Location', required: true, index: true },
    items: [itemSchema],
    subtotal: { type: Number, required: true },
    discount: { type: Number, default: 0 },
    couponCode: { type: String, default: '' },
    shippingCharge: { type: Number, default: 0 },
    codCharge: { type: Number, default: 0 },
    taxTotal: { type: Number, default: 0 },
    interState: { type: Boolean, default: false },
    total: { type: Number, required: true },
    paymentMethod: { type: String, enum: PAYMENT_METHODS, required: true },
    /** POS split payments, e.g. part cash and part UPI. */
    payments: [{ _id: false, method: { type: String, enum: PAYMENT_METHODS }, amount: Number, ref: String }],
    cashTendered: { type: Number, default: 0 },
    changeDue: { type: Number, default: 0 },
    paymentStatus: { type: String, enum: ['pending', 'paid', 'failed', 'refunded', 'partially_refunded'], default: 'pending', index: true },
    status: { type: String, enum: ORDER_STATUS, required: true, index: true },
    shippingAddress: addressSchema,
    razorpay: { orderId: { type: String, index: true }, paymentId: String, signature: String },
    refunds: [{ _id: false, amount: Number, method: String, ref: String, reason: String, at: Date, by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' } }],
    refundedTotal: { type: Number, default: 0 },
    shipment: {
      provider: { type: String, default: '' },
      providerOrderId: String,
      shipmentId: { type: String, index: true },
      awb: { type: String, index: true },
      courier: String,
      labelUrl: String,
      trackingUrl: String,
      pickupScheduled: Boolean,
      status: String,
      etd: String,
      weightKg: Number,
      events: [{ _id: false, status: String, location: String, at: Date }],
    },
    timeline: [{ _id: false, status: String, note: String, at: { type: Date, default: Date.now }, by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' } }],
    cancelReason: { type: String, default: '' },
    returnRequest: { reason: String, requestedAt: Date, note: String },
    deliveredAt: Date,
    note: { type: String, default: '' },
    cashier: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    stockReleased: { type: Boolean, default: false },
    couponCounted: { type: Boolean, default: false },
  },
  { timestamps: true },
);
orderSchema.index({ createdAt: -1 });

export type OrderAttrs = InferSchemaType<typeof orderSchema>;
export type OrderDoc = HydratedDocument<OrderAttrs>;
export const Order = mongoose.model('Order', orderSchema);
