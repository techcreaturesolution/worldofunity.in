import mongoose, { type HydratedDocument, type InferSchemaType } from 'mongoose';

export const RETURN_STATUS = [
  'REQUESTED',
  'APPROVING',
  'REJECTED',
  'PICKUP_SCHEDULED',
  'OUT_FOR_PICKUP',
  'SHIPMENT_PICKED_UP',
  'IN_TRANSIT',
  'AT_WAREHOUSE',
  'QC_PASSED',
  'QC_FAILED',
  'PICKUP_QC_FAILED',
  'SENDING_BACK',
  'SENT_BACK',
  'REFUNDING',
  'REFUNDED',
  'CANCELLED',
  'CLOSED',
] as const;
export type ReturnStatus = (typeof RETURN_STATUS)[number];

/** Fixed 5-step reverse pickup tracking sequence (never rely on free-text status ordering). */
export const RETURN_STEP_SEQ: Partial<Record<ReturnStatus, number>> = {
  PICKUP_SCHEDULED: 1,
  OUT_FOR_PICKUP: 2,
  SHIPMENT_PICKED_UP: 3,
  IN_TRANSIT: 4,
  AT_WAREHOUSE: 5,
};

/** Statuses that represent an active return blocking duplicate requests for the same SKU. */
export const ACTIVE_RETURN_STATUSES: ReturnStatus[] = [
  'REQUESTED',
  'APPROVING',
  'PICKUP_SCHEDULED',
  'OUT_FOR_PICKUP',
  'SHIPMENT_PICKED_UP',
  'IN_TRANSIT',
  'AT_WAREHOUSE',
  'QC_PASSED',
  'QC_FAILED',
  'PICKUP_QC_FAILED',
  'SENDING_BACK',
  'REFUNDING',
];

const returnItemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    sku: { type: String, required: true },
    name: { type: String, required: true },
    variant: { type: String, default: '' },
    image: { type: String, default: '' },
    qty: { type: Number, required: true, min: 1 },
    price: { type: Number, required: true },
    discount: { type: Number, default: 0 },
    gstRate: { type: Number, default: 0 },
    total: { type: Number, required: true },
    reasonId: { type: String, default: '' },
    reasonText: { type: String, default: '' },
    notes: { type: String, default: '' },
    photos: [{ type: String }],
  },
  { _id: false },
);

const addressSchema = new mongoose.Schema(
  {
    name: { type: String, default: '' },
    phone: { type: String, default: '' },
    line1: { type: String, default: '' },
    line2: { type: String, default: '' },
    landmark: { type: String, default: '' },
    city: { type: String, default: '' },
    state: { type: String, default: '' },
    pincode: { type: String, default: '' },
    country: { type: String, default: 'India' },
  },
  { _id: false },
);

const eventSchema = new mongoose.Schema(
  {
    status: { type: String, default: '' },
    location: { type: String, default: '' },
    at: { type: Date, default: Date.now },
    key: { type: String, default: '' },
  },
  { _id: false },
);

const returnRequestSchema = new mongoose.Schema(
  {
    number: { type: String, required: true, unique: true },
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    orderNumber: { type: String, required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    customer: { name: String, email: String, mobile: String },
    status: { type: String, enum: RETURN_STATUS, default: 'REQUESTED', index: true },
    statusSeq: { type: Number, default: 0 },
    items: [returnItemSchema],
    pickupAddress: addressSchema,
    paymentMethod: { type: String, default: 'razorpay' },
    doorstepQc: { type: Boolean, default: false },
    qcRefImages: [{ type: String }],
    rejectReason: { type: String, default: '' },
    manualCheckRequired: { type: Boolean, default: false },
    manualCheckNote: { type: String, default: '' },
    shipway: {
      rmaNo: { type: String, index: true, sparse: true },
      awb: { type: String, index: true, sparse: true },
      carrierId: String,
      courier: String,
      labelUrl: String,
      trackingUrl: String,
      status: String,
      rawResponse: { type: mongoose.Schema.Types.Mixed },
      events: [eventSchema],
    },
    qc: {
      kind: { type: String, enum: ['doorstep', 'warehouse'] },
      result: { type: String, enum: ['pass', 'fail'] },
      remarks: { type: String, default: '' },
      photos: [{ type: String }],
      at: Date,
      by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    },
    sendBack: {
      providerOrderId: String,
      shipmentId: String,
      awb: String,
      courier: String,
      labelUrl: String,
      trackingUrl: String,
      status: String,
      chargeAmount: { type: Number, default: 0 },
      events: [eventSchema],
      at: Date,
      by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    },
    refund: {
      idempotencyKey: { type: String, index: true, sparse: true },
      amount: { type: Number, default: 0 },
      ref: { type: String, default: '' },
      status: { type: String, default: '' },
      error: { type: String, default: '' },
      at: Date,
      by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    },
    restocked: { type: Boolean, default: false },
    timeline: [
      {
        _id: false,
        status: { type: String, required: true },
        note: { type: String, default: '' },
        at: { type: Date, default: Date.now },
        by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      },
    ],
    approvedAt: Date,
    deliveredAt: Date,
    closedAt: Date,
  },
  { timestamps: true },
);
returnRequestSchema.index({ createdAt: -1 });

export type ReturnRequestAttrs = InferSchemaType<typeof returnRequestSchema>;
export type ReturnRequestDoc = HydratedDocument<ReturnRequestAttrs>;
export const ReturnRequest = mongoose.model('ReturnRequest', returnRequestSchema);
