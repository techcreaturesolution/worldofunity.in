export interface User {
  id: string;
  name: string;
  email?: string;
  mobile?: string;
  kind: 'customer' | 'staff';
  isOwner: boolean;
  permissions: string[];
  locations: string[];
}

export interface Category {
  _id: string;
  name: string;
  slug: string;
  parent: string | null;
  description?: string;
  image?: string;
  sortOrder: number;
  isActive: boolean;
  showInMenu?: boolean;
  productCount?: number;
}

export interface Brand {
  _id: string;
  name: string;
  slug: string;
  logo?: string;
  isActive: boolean;
}

export interface Variant {
  sku: string;
  barcode?: string;
  options: Record<string, string>;
  mrp: number;
  price: number;
  costPrice?: number;
  weightGrams?: number;
  isActive: boolean;
  stock?: number;
}

export interface Product {
  _id: string;
  name: string;
  slug: string;
  shortDescription?: string;
  description?: string;
  category: string | { _id: string; name: string; slug?: string };
  brand?: string | { _id: string; name: string; slug?: string } | null;
  images: string[];
  tags: string[];
  hsn?: string;
  gstRate: number;
  optionNames: string[];
  variants: Variant[];
  dimensions?: { length: number; breadth: number; height: number };
  isActive: boolean;
  isFeatured: boolean;
  onlineVisible: boolean;
  codAllowed: boolean;
  returnable: boolean;
  ratingAvg: number;
  ratingCount: number;
  inStock?: boolean;
  minPrice?: number;
  totalStock?: number;
  seo?: { title: string; description: string };
}

export interface Address {
  _id?: string;
  label?: string;
  name: string;
  phone: string;
  line1: string;
  line2?: string;
  landmark?: string;
  city: string;
  state: string;
  pincode: string;
  isDefault?: boolean;
}

export interface OrderItem {
  product: string;
  sku: string;
  name: string;
  variant: string;
  image: string;
  hsn?: string;
  qty: number;
  mrp: number;
  price: number;
  gstRate: number;
  discount: number;
  total: number;
  taxable: number;
  tax: number;
  returnedQty?: number;
}

export interface Order {
  _id: string;
  number: string;
  channel: 'online' | 'pos';
  customer?: { name?: string; email?: string; mobile?: string; gstin?: string };
  location?: string | { _id: string; name: string; code: string; shipwayWarehouseId?: string };
  items: OrderItem[];
  subtotal: number;
  discount: number;
  couponCode?: string;
  shippingCharge: number;
  codCharge: number;
  taxTotal: number;
  interState: boolean;
  total: number;
  paymentMethod: string;
  payments?: { method: string; amount: number; ref?: string }[];
  cashTendered?: number;
  changeDue?: number;
  paymentStatus: string;
  status: string;
  shippingAddress?: Address;
  refunds?: { amount: number; method: string; ref: string; reason: string; at: string }[];
  refundedTotal?: number;
  shipment?: { provider?: string; providerOrderId?: string; shipmentId?: string; awb?: string; courier?: string; labelUrl?: string; trackingUrl?: string; pickupScheduled?: boolean; status?: string; etd?: string; weightKg?: number; events?: { status: string; location: string; at: string }[] };
  timeline: { status: string; note: string; at: string; by?: string | { name: string } }[];
  cancelReason?: string;
  returnRequest?: { reason?: string; requestedAt?: string; note?: string };
  cashier?: { name: string } | string;
  note?: string;
  createdAt: string;
}

export interface Location {
  _id: string;
  name: string;
  code: string;
  type: 'warehouse' | 'store';
  phone: string;
  email: string;
  address: { line1: string; line2: string; city: string; state: string; pincode: string };
  gstin: string;
  image?: string;
  fulfilsOnline: boolean;
  shipwayWarehouseId: string;
  isActive: boolean;
}

export interface Quote {
  lines: (OrderItem & { available?: number; codAllowed: boolean })[];
  subtotal: number;
  mrpTotal: number;
  discount: number;
  couponCode: string;
  couponMessage: string;
  shippingCharge: number;
  codCharge: number;
  codAvailable: boolean;
  codReason: string;
  taxTotal: number;
  interState: boolean;
  total: number;
}

export interface StoreSettings {
  storeName: string;
  tagline: string;
  email: string;
  phone: string;
  address: string;
  logo: string;
  banners: { image: string; title: string; subtitle: string; link: string }[];
  shipping: { flatCharge: number; freeAbove: number };
  cod: { enabled: boolean; charge: number; maxOrder: number; minOrder: number };
  razorpay: { enabled: boolean; keyId: string; demo: boolean };
  courierDemo: boolean;
  returnWindowDays: number;
  policies: { shipping: string; returns: string; privacy: string; terms: string };
  social: { instagram: string; facebook: string; whatsapp: string };
}
