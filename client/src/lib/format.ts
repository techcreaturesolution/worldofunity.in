export const inr = (n: number | undefined | null) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
export const date = (d: string | Date | undefined) => (d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '');
export const dateTime = (d: string | Date | undefined) => (d ? new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');
export const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
export const label = (s: string | undefined) => (s || '').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
export const off = (mrp: number, price: number) => (mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0);

/** Optimizes Cloudinary image URLs with automatic WebP/AVIF format, quality, and max width. */
export const imgUrl = (src: string | undefined | null, width = 800): string => {
  if (!src) return '';
  if (!src.includes('res.cloudinary.com') || !src.includes('/upload/') || src.includes('f_auto')) return src;
  return src.replace('/upload/', `/upload/f_auto,q_auto,w_${width},c_limit/`);
};

export const STATUS_COLOURS: Record<string, string> = {
  pending_payment: 'bg-amber-100 text-amber-800',
  placed: 'bg-blue-100 text-blue-800',
  confirmed: 'bg-indigo-100 text-indigo-800',
  packed: 'bg-violet-100 text-violet-800',
  shipped: 'bg-cyan-100 text-cyan-800',
  out_for_delivery: 'bg-teal-100 text-teal-800',
  delivered: 'bg-green-100 text-green-800',
  completed: 'bg-green-100 text-green-800',
  cancelled: 'bg-slate-200 text-slate-600',
  return_requested: 'bg-orange-100 text-orange-800',
  returned: 'bg-rose-100 text-rose-800',
  paid: 'bg-green-100 text-green-800',
  pending: 'bg-amber-100 text-amber-800',
  failed: 'bg-red-100 text-red-800',
  refunded: 'bg-rose-100 text-rose-800',
  partially_refunded: 'bg-rose-100 text-rose-800',
  REQUESTED: 'bg-amber-100 text-amber-800',
  APPROVING: 'bg-blue-100 text-blue-800',
  REJECTED: 'bg-red-100 text-red-800',
  PICKUP_SCHEDULED: 'bg-indigo-100 text-indigo-800',
  OUT_FOR_PICKUP: 'bg-violet-100 text-violet-800',
  SHIPMENT_PICKED_UP: 'bg-cyan-100 text-cyan-800',
  IN_TRANSIT: 'bg-sky-100 text-sky-800',
  AT_WAREHOUSE: 'bg-teal-100 text-teal-800',
  QC_PASSED: 'bg-emerald-100 text-emerald-800',
  QC_FAILED: 'bg-red-100 text-red-800',
  PICKUP_QC_FAILED: 'bg-orange-100 text-orange-800',
  SENDING_BACK: 'bg-amber-100 text-amber-800',
  SENT_BACK: 'bg-slate-200 text-slate-700',
  REFUNDING: 'bg-blue-100 text-blue-800',
  REFUNDED: 'bg-green-100 text-green-800',
  CANCELLED: 'bg-slate-200 text-slate-600',
  CLOSED: 'bg-slate-200 text-slate-700',
};

export const INDIAN_STATES = [
  'Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh', 'Chhattisgarh',
  'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir',
  'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya',
  'Mizoram', 'Nagaland', 'Odisha', 'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura',
  'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
];
