import mongoose, { type HydratedDocument, type InferSchemaType } from 'mongoose';

const couponSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    description: { type: String, default: '' },
    type: { type: String, enum: ['percent', 'flat', 'free_shipping'], required: true },
    value: { type: Number, default: 0, min: 0 },
    maxDiscount: { type: Number, default: 0 },
    minOrder: { type: Number, default: 0 },
    startsAt: Date,
    endsAt: Date,
    usageLimit: { type: Number, default: 0 },
    perUserLimit: { type: Number, default: 1 },
    usedCount: { type: Number, default: 0 },
    categories: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Category' }],
    firstOrderOnly: { type: Boolean, default: false },
    channels: { type: [String], enum: ['online', 'pos'], default: ['online'] },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);
export type CouponDoc = HydratedDocument<InferSchemaType<typeof couponSchema>>;
export const Coupon = mongoose.model('Coupon', couponSchema);
