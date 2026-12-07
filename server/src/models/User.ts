import mongoose, { type HydratedDocument, type InferSchemaType } from 'mongoose';

const addressSchema = new mongoose.Schema(
  {
    label: { type: String, default: 'Home' },
    name: { type: String, required: true },
    phone: { type: String, required: true },
    line1: { type: String, required: true },
    line2: { type: String, default: '' },
    landmark: { type: String, default: '' },
    city: { type: String, required: true },
    state: { type: String, required: true },
    pincode: { type: String, required: true },
    country: { type: String, default: 'India' },
    isDefault: { type: Boolean, default: false },
  },
  { _id: true },
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, lowercase: true, trim: true, unique: true, sparse: true },
    mobile: { type: String, trim: true, unique: true, sparse: true },
    passwordHash: { type: String, required: true, select: false },
    kind: { type: String, enum: ['customer', 'staff'], default: 'customer', index: true },
    /** Staff only. The owner account cannot be disabled or demoted. */
    role: { type: mongoose.Schema.Types.ObjectId, ref: 'Role' },
    isOwner: { type: Boolean, default: false },
    /** Staff only: stores/warehouses this user may bill or manage stock for. Empty = all locations. */
    locations: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Location' }],
    status: { type: String, enum: ['active', 'disabled'], default: 'active' },
    addresses: [addressSchema],
    wishlist: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Product' }],
    passwordChangedAt: Date,
    resetTokenHash: { type: String, select: false },
    resetTokenExpires: { type: Date, select: false },
    lastLoginAt: Date,
  },
  { timestamps: true },
);

export type UserAttrs = InferSchemaType<typeof userSchema>;
export type UserDoc = HydratedDocument<UserAttrs>;
export const User = mongoose.model('User', userSchema);

export function publicUser(u: UserDoc, permissions: string[] = []) {
  return {
    id: String(u._id),
    name: u.name,
    email: u.email,
    mobile: u.mobile,
    kind: u.kind,
    isOwner: u.isOwner,
    permissions,
    locations: (u.locations || []).map(String),
  };
}
