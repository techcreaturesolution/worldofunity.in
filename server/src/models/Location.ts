import mongoose, { type InferSchemaType } from 'mongoose';

/** A warehouse or offline store that holds stock. */
const locationSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    type: { type: String, enum: ['warehouse', 'store'], default: 'store' },
    phone: { type: String, default: '' },
    email: { type: String, default: '' },
    address: {
      line1: { type: String, default: '' },
      line2: { type: String, default: '' },
      city: { type: String, default: '' },
      state: { type: String, default: '' },
      pincode: { type: String, default: '' },
    },
    gstin: { type: String, default: '' },
    image: { type: String, default: '' },
    /** Exactly one location ships online orders. */
    fulfilsOnline: { type: Boolean, default: false },
    /** Pickup location nickname as registered in Shiprocket. */
    shiprocketPickup: { type: String, default: '' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);
export type LocationAttrs = InferSchemaType<typeof locationSchema>;
export const Location = mongoose.model('Location', locationSchema);
