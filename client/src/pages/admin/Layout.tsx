import { useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useNavigate } from 'react-router-dom';
import { Loading } from '../../components/ui';
import { useAuth } from '../../lib/auth';

const NAV: { to: string; label: string; perm: string; group: string }[] = [
  { to: '/admin', label: 'Dashboard', perm: 'dashboard.view', group: 'Overview' },
  { to: '/admin/reports', label: 'Reports', perm: 'reports.view', group: 'Overview' },
  { to: '/admin/orders', label: 'Online orders', perm: 'orders.manage', group: 'Sales' },
  { to: '/admin/shipments', label: 'Shipments', perm: 'shipping.manage', group: 'Sales' },
  { to: '/admin/customers', label: 'Customers', perm: 'customers.manage', group: 'Sales' },
  { to: '/admin/coupons', label: 'Coupons', perm: 'coupons.manage', group: 'Sales' },
  { to: '/admin/pos', label: 'POS billing', perm: 'pos.use', group: 'Offline store' },
  { to: '/admin/pos/sales', label: 'Store sales', perm: 'pos.use', group: 'Offline store' },
  { to: '/admin/products', label: 'Products', perm: 'catalog.manage', group: 'Catalogue' },
  { to: '/admin/categories', label: 'Categories', perm: 'catalog.manage', group: 'Catalogue' },
  { to: '/admin/brands', label: 'Brands', perm: 'catalog.manage', group: 'Catalogue' },
  { to: '/admin/reviews', label: 'Reviews', perm: 'reviews.manage', group: 'Catalogue' },
  { to: '/admin/stock', label: 'Stock', perm: 'inventory.manage', group: 'Inventory' },
  { to: '/admin/transfers', label: 'Transfers', perm: 'inventory.manage', group: 'Inventory' },
  { to: '/admin/movements', label: 'Stock ledger', perm: 'inventory.manage', group: 'Inventory' },
  { to: '/admin/locations', label: 'Stores & warehouses', perm: 'settings.manage', group: 'Inventory' },
  { to: '/admin/staff', label: 'Staff users', perm: 'staff.manage', group: 'Admin' },
  { to: '/admin/roles', label: 'Roles & permissions', perm: 'staff.manage', group: 'Admin' },
  { to: '/admin/settings', label: 'Store settings', perm: 'settings.manage', group: 'Admin' },
  { to: '/admin/audit', label: 'Audit log', perm: 'audit.view', group: 'Admin' },
];

export function AdminLayout() {
  const { user, loading, can, logout } = useAuth();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  if (loading) return <Loading />;
  if (!user) return <Navigate to="/login?next=/admin" replace />;
  if (user.kind !== 'staff') return <Navigate to="/" replace />;
  const items = NAV.filter((n) => can(n.perm));
  const groups = [...new Set(items.map((i) => i.group))];
  return (
    <div className="flex min-h-screen">
      <aside className={`${open ? 'block' : 'hidden'} fixed inset-y-0 z-40 w-60 overflow-y-auto bg-slate-900 text-slate-300 md:static md:block`}>
        <Link to="/admin" className="flex items-center gap-2 px-4 py-4 text-white">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-sm font-bold">WU</span>
          <span className="font-bold">Admin</span>
        </Link>
        {groups.map((g) => (
          <div key={g} className="px-2 pb-2">
            <div className="px-2 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">{g}</div>
            {items
              .filter((i) => i.group === g)
              .map((i) => (
                <NavLink key={i.to} to={i.to} end={i.to === '/admin' || i.to === '/admin/pos'} onClick={() => setOpen(false)} className={({ isActive }) => `block rounded-md px-3 py-1.5 text-sm ${isActive ? 'bg-slate-700 text-white' : 'hover:bg-slate-800 hover:text-white'}`}>
                  {i.label}
                </NavLink>
              ))}
          </div>
        ))}
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-2 text-sm">
          <button className="md:hidden" onClick={() => setOpen(!open)}>
            ☰
          </button>
          <Link to="/" className="text-slate-500 hover:text-slate-800">
            View store ↗
          </Link>
          <div className="flex items-center gap-3">
            <span>
              {user.name} {user.isOwner && <span className="text-xs text-slate-500">(owner)</span>}
            </span>
            <button className="btn-outline btn-sm" onClick={() => (logout(), nav('/login'))}>
              Logout
            </button>
          </div>
        </header>
        <main className="flex-1 p-4 md:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
