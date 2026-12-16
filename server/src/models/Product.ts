import mongoose, { type HydratedDocument, type InferSchemaType } from 'mongoose';

const variantSchema = new mongoose.Schema(
  {
    sku: { type: String, required: true, trim: true, uppercase: true },
    barcode: { type: String, trim: true, default: '' },
    /** e.g. { Size: 'M', Colour: 'Blue' }; empty for single-variant products. */
    options: { type: Map, of: String, default: {} },
    mrp: { type: Number, required: true, min: 0 },
    /** Selling price, GST inclusive. */
    price: { type: Number, required: true, min: 0 },
    costPrice: { type: Number, min: 0, default: 0 },
    weightGrams: { type: Number, min: 0, default: 500 },
    isActive: { type: Boolean, default: true },
  },
  { _id: false },
);

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true },
    shortDescription: { type: String, default: '' },
    description: { type: String, default: '' },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
    brand: { type: mongoose.Schema.Types.ObjectId, ref: 'Brand', default: null, index: true },
    images: [{ type: String }],
    tags: [{ type: String, lowercase: true, trim: true }],
    hsn: { type: String, default: '' },
    gstRate: { type: Number, enum: [0, 3, 5, 12, 18, 28], default: 18 },
    optionNames: [{ type: String }],
    variants: { type: [variantSchema], validate: [(v: unknown[]) => v.length > 0, 'At least one variant (SKU) is required'] },
    /** Package dimensions (cm) used for courier booking. */
    dimensions: {
      length: { type: Number, default: 20 },
      breadth: { type: Number, default: 15 },
      height: { type: Number, default: 5 },
    },
    isActive: { type: Boolean, default: true, index: true },
    isFeatured: { type: Boolean, default: false },
    /** Offline-only items are billable at the POS but hidden from the website. */
    onlineVisible: { type: Boolean, default: true },
    codAllowed: { type: Boolean, default: true },
    returnable: { type: Boolean, default: true },
    ratingAvg: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },
    soldCount: { type: Number, default: 0 },
    seo: { title: { type: String, default: '' }, description: { type: String, default: '' } },
  },
  { timestamps: true },
);
productSchema.index({ 'variants.sku': 1 }, { unique: true });
productSchema.index({ 'variants.barcode': 1 });
productSchema.index({ name: 'text', tags: 'text', shortDescription: 'text' });
productSchema.index({ isActive: 1, onlineVisible: 1, category: 1, createdAt: -1 });
productSchema.index({ isActive: 1, onlineVisible: 1, soldCount: -1, createdAt: -1 });
productSchema.index({ isActive: 1, onlineVisible: 1, isFeatured: 1, createdAt: -1 });

export type ProductAttrs = InferSchemaType<typeof productSchema>;
export type ProductDoc = HydratedDocument<ProductAttrs>;
export const Product = mongoose.model('Product', productSchema);

export function variantLabel(options: Map<string, string> | Record<string, string> | undefined | null): string {
  if (!options) return '';
  const entries = options instanceof Map ? [...options.entries()] : Object.entries(options);
  return entries.map(([k, v]) => `${k}: ${v}`).join(', ');
}
