export const PERMISSIONS = {
  DASHBOARD: 'dashboard.view',
  CATALOG: 'catalog.manage',
  ORDERS: 'orders.manage',
  SHIPPING: 'shipping.manage',
  CUSTOMERS: 'customers.manage',
  COUPONS: 'coupons.manage',
  REVIEWS: 'reviews.manage',
  INVENTORY: 'inventory.manage',
  POS: 'pos.use',
  REPORTS: 'reports.view',
  STAFF: 'staff.manage',
  SETTINGS: 'settings.manage',
  AUDIT: 'audit.view',
} as const;
export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];
export const ALL_PERMISSIONS = Object.values(PERMISSIONS) as Permission[];

export const PERMISSION_LABELS: Record<Permission, string> = {
  'dashboard.view': 'View dashboard',
  'catalog.manage': 'Products, categories and brands',
  'orders.manage': 'Online orders, cancellations, returns and refunds',
  'shipping.manage': 'Courier shipments (Shiprocket)',
  'customers.manage': 'Customers',
  'coupons.manage': 'Coupons and offers',
  'reviews.manage': 'Review moderation',
  'inventory.manage': 'Stores, stock, transfers and adjustments',
  'pos.use': 'Offline store billing (POS)',
  'reports.view': 'Reports and exports',
  'staff.manage': 'Staff users and roles',
  'settings.manage': 'Store settings, payments and shipping charges',
  'audit.view': 'Audit log',
};

/** Built-in roles created by the seed; admins can add custom roles too. */
export const DEFAULT_ROLES: { name: string; description: string; permissions: Permission[] }[] = [
  { name: 'Administrator', description: 'Full access', permissions: ALL_PERMISSIONS },
  { name: 'Product Manager', description: 'Catalogue, stock and reviews', permissions: ['dashboard.view', 'catalog.manage', 'inventory.manage', 'reviews.manage', 'reports.view'] },
  { name: 'Order Manager', description: 'Orders, shipping and customers', permissions: ['dashboard.view', 'orders.manage', 'shipping.manage', 'customers.manage', 'reports.view'] },
  { name: 'Store Manager', description: 'Offline store: billing, stock and store reports', permissions: ['dashboard.view', 'pos.use', 'inventory.manage', 'reports.view'] },
  { name: 'Cashier', description: 'Offline store billing only', permissions: ['pos.use'] },
];

export const ORDER_STATUS = [
  'pending_payment',
  'placed',
  'confirmed',
  'packed',
  'shipped',
  'out_for_delivery',
  'delivered',
  'cancelled',
  'return_requested',
  'returned',
  'completed',
] as const;
export type OrderStatus = (typeof ORDER_STATUS)[number];

/** Allowed manual status changes for online orders. Shipping states also come from courier tracking. */
export const ORDER_FLOW: Partial<Record<OrderStatus, OrderStatus[]>> = {
  placed: ['confirmed', 'cancelled'],
  confirmed: ['packed', 'cancelled'],
  packed: ['shipped', 'cancelled'],
  shipped: ['out_for_delivery', 'delivered'],
  out_for_delivery: ['delivered'],
  return_requested: ['returned', 'delivered'],
};

export const PAYMENT_METHODS = ['razorpay', 'cod', 'cash', 'upi', 'card'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const STOCK_REASONS = ['opening', 'purchase', 'adjustment', 'online_order', 'order_cancel', 'order_return', 'pos_sale', 'pos_return', 'transfer_out', 'transfer_in'] as const;
export type StockReason = (typeof STOCK_REASONS)[number];

export const INDIAN_STATES = [
  'Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh', 'Chhattisgarh',
  'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir',
  'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya',
  'Mizoram', 'Nagaland', 'Odisha', 'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura',
  'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
];
