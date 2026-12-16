import mongoose, { type InferSchemaType } from 'mongoose';
import { cached } from '../utils/cache.js';

const settingsSchema = new mongoose.Schema(
  {
    _id: { type: String, default: 'store' },
    storeName: { type: String, default: 'World of Unity' },
    tagline: { type: String, default: 'Shop online or visit our stores' },
    legalName: { type: String, default: 'World of Unity' },
    gstin: { type: String, default: '' },
    email: { type: String, default: 'support@worldofunity.in' },
    phone: { type: String, default: '' },
    address: { type: String, default: '' },
    /** Home state for GST: same-state orders get CGST+SGST, others IGST. */
    state: { type: String, default: 'Gujarat' },
    logo: { type: String, default: '' },
    banners: [{ _id: false, image: String, title: String, subtitle: String, link: String }],
    invoicePrefix: { type: String, default: 'WOU' },
    shipping: {
      flatCharge: { type: Number, default: 60 },
      freeAbove: { type: Number, default: 999 },
    },
    cod: {
      enabled: { type: Boolean, default: true },
      charge: { type: Number, default: 40 },
      minOrder: { type: Number, default: 0 },
      maxOrder: { type: Number, default: 10000 },
    },
    razorpayEnabled: { type: Boolean, default: true },
    returnWindowDays: { type: Number, default: 7 },
    policies: {
      shipping: { type: String, default: 'Orders are dispatched within 1-2 business days and delivered by our courier partners.' },
      returns: { type: String, default: 'Unused items can be returned within the return window from delivery.' },
      privacy: { type: String, default: 'We only use your details to process orders and never sell them.' },
      terms: { type: String, default: 'By placing an order you agree to our terms of sale.' },
    },
    social: { instagram: { type: String, default: '' }, facebook: { type: String, default: '' }, whatsapp: { type: String, default: '' } },
  },
  { timestamps: true },
);
export type SettingsAttrs = InferSchemaType<typeof settingsSchema>;
export const Settings = mongoose.model('Settings', settingsSchema);

export async function getSettings() {
  return cached('shop:settingsDoc', 120_000, async () => (await Settings.findById('store')) ?? (await Settings.create({ _id: 'store' })));
}
