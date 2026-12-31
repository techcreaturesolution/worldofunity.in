import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Loading } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { AdminSubNavContext } from '../../lib/uiHelpers';

const NAV: { to: string; label: string; perm: string; group: string }[] = [
  { to: '/admin', label: 'Dashboard', perm: 'dashboard.view', group: 'Overview' },
  { to: '/admin/reports', label: 'Reports', perm: 'reports.view', group: 'Overview' },
  { to: '/admin/orders', label: 'Online orders', perm: 'orders.manage', group: 'Sales' },
  { to: '/admin/returns', label: 'Returns', perm: 'orders.manage', group: 'Sales' },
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

const GROUP_ICONS: Record<string, string> = {
  Overview: 'M4 4h7v7H4V4Zm9 0h7v7h-7V4ZM4 13h7v7H4v-7Zm9 0h7v7h-7v-7Z',
  Sales: 'M7 18c-1.1 0-1.99.9-1.99 2S5.9 22 7 22s2-.9 2-2-.9-2-2-2Zm10 0c-1.1 0-1.99.9-1.99 2s.89 2 1.99 2 2-.9 2-2-.9-2-2-2ZM7.17 14.75l.03-.12.9-1.63h7.45c.75 0 1.41-.41 1.75-1.03l3.58-6.49A1 1 0 0 0 20 4H5.21l-.94-2H1v2h2l3.6 7.59-1.35 2.44C4.52 15.37 5.48 17 7 17h12v-2H7.42c-.14 0-.25-.11-.25-.25Z',
  'Offline store': 'M4 4h16l1 5a3 3 0 0 1-5 2.2A3 3 0 0 1 12 12a3 3 0 0 1-4-.8A3 3 0 0 1 3 9l1-5Zm1 9.5V20h14v-6.5a5 5 0 0 1-3-.5 5 5 0 0 1-4 1 5 5 0 0 1-4-1 5 5 0 0 1-3 .5Z',
  Catalogue: 'M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4',
  Inventory: 'M3 6h11v9H3V6Zm11 3h4l3 3v3h-7V9ZM6.5 19a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Zm11 0a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z',
  Admin: 'M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.49.49 0 0 0-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54a.48.48 0 0 0-.48-.41h-3.84a.48.48 0 0 0-.48.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96a.49.49 0 0 0-.59.22L2.74 8.87a.48.48 0 0 0 .12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.26.41.48.41h3.84c.24 0 .44-.17.48-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32a.49.49 0 0 0-.12-.61l-2.01-1.58ZM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6Z',
};

function GroupIcon({ group, className = 'h-5 w-5' }: { group: string; className?: string }) {
  const d = GROUP_ICONS[group] || GROUP_ICONS.Overview;
  const stroke = group === 'Catalogue';
  return (
    <svg viewBox="0 0 24 24" fill={stroke ? 'none' : 'currentColor'} stroke={stroke ? 'currentColor' : 'none'} strokeWidth={stroke ? 1.8 : 0} strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d={d} />
    </svg>
  );
}

function groupForPath(pathname: string, items: typeof NAV): string {
  const exact = items.find((i) => i.to === pathname);
  if (exact) return exact.group;
  const prefix = items
    .filter((i) => i.to !== '/admin')
    .sort((a, b) => b.to.length - a.to.length)
    .find((i) => pathname.startsWith(i.to));
  return prefix?.group || items[0]?.group || 'Overview';
}

export function AdminLayout() {
  const { user, loading, can, logout } = useAuth();
  const nav = useNavigate();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(t);
  }, []);

  if (loading) return <Loading />;
  if (!user) return <Navigate to="/login?next=/admin" replace />;
  if (user.kind !== 'staff') return <Navigate to="/" replace />;

  const items = NAV.filter((n) => can(n.perm));
  const groups = [...new Set(items.map((i) => i.group))];
  const activeGroup = groupForPath(pathname, items);
  const subItems = items.filter((i) => i.group === activeGroup);
  const initials = user.name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const onSearch = (e: FormEvent) => {
    e.preventDefault();
    const q = search.trim();
    if (!q) return;
    nav(`/admin/orders?q=${encodeURIComponent(q)}`);
  };

  const timeStr = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  const dateStr = now.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' });

  return (
    <div className="flex min-h-screen bg-[#FAF3EF] text-slate-900">
      {open && <div className="fixed inset-0 z-30 bg-slate-900/40 md:hidden" onClick={() => setOpen(false)} />}

      {/* Left Curved Terracotta Icon Sidebar */}
      <aside className={`${open ? 'flex' : 'hidden'} fixed inset-y-0 left-0 z-40 w-[86px] shrink-0 flex-col bg-[#FAF3EF] md:sticky md:top-0 md:flex md:h-screen`}>
        <Link to="/admin" onClick={() => setOpen(false)} className="flex h-16 items-center justify-center">
          <span className="text-sm font-black tracking-wider text-[#C6522C]">WOU</span>
        </Link>

        <div className="flex flex-1 flex-col items-center justify-between rounded-tr-[40px] bg-[#C6522C] py-5 text-white shadow-lg">
          <div className="flex w-full flex-col items-center gap-3">
            {/* User Avatar */}
            <Link
              to="/admin/settings"
              title={`${user.name}${user.isOwner ? ' (Owner)' : ''}`}
              className="mb-2 flex h-11 w-11 items-center justify-center rounded-full border-2 border-white/80 bg-white text-xs font-extrabold text-[#C6522C] shadow"
            >
              {initials}
            </Link>

            {/* Main Group Icons */}
            <div className="relative flex flex-col items-center gap-3">
              {groups.length > 0 && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 h-11 w-11 rounded-2xl bg-white/25 shadow-sm ring-1 ring-white/40 transition-transform duration-300 ease-out"
                  style={{ transform: `translateY(${Math.max(0, groups.indexOf(activeGroup)) * 56}px)` }}
                />
              )}
              {groups.map((g) => {
                const first = items.find((i) => i.group === g);
                if (!first) return null;
                const isActive = g === activeGroup;
                return (
                  <button
                    key={g}
                    type="button"
                    title={g}
                    onClick={() => (nav(first.to), setOpen(false))}
                    className={`group relative z-10 flex h-11 w-11 items-center justify-center rounded-2xl transition-colors duration-200 ${
                      isActive ? 'text-white' : 'text-white/75 hover:bg-white/15 hover:text-white'
                    }`}
                  >
                    <GroupIcon group={g} />
                    <span className="pointer-events-none absolute left-14 z-50 hidden whitespace-nowrap rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-medium text-white shadow-lg group-hover:block">
                      {g}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bottom Actions */}
          <div className="flex flex-col items-center gap-2 pt-4">
            <Link
              to="/"
              title="View store"
              className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/15 text-white/90 transition hover:bg-white/25"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4">
                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14L21 3" />
              </svg>
            </Link>
            <button
              type="button"
              title="Logout"
              onClick={() => (logout(), nav('/login'))}
              className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/15 text-white/90 transition hover:bg-white/25"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
              </svg>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 bg-[#FAF3EF]/95 px-4 py-3 backdrop-blur-md md:px-7 md:py-4">
          <div className="flex items-center gap-3">
            <button className="rounded-xl bg-white p-2 text-slate-700 shadow-sm md:hidden" onClick={() => setOpen(!open)} aria-label="Menu">
              ☰
            </button>
            <form onSubmit={onSearch} className="relative flex items-center">
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search orders..."
                className="h-10 w-48 rounded-xl border border-slate-200/80 bg-white pl-3.5 pr-11 text-sm outline-none transition focus:border-[#C6522C] sm:w-64"
              />
              <button
                type="submit"
                aria-label="Search"
                className="absolute right-1 flex h-8 w-8 items-center justify-center rounded-lg bg-[#C6522C] text-white transition hover:bg-[#b04623]"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" className="h-4 w-4">
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.5-3.5" />
                </svg>
              </button>
            </form>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-xs sm:text-sm">
            <div className="hidden items-center gap-2 rounded-xl border border-slate-200/80 bg-white px-3.5 py-2 text-slate-600 lg:flex">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4 text-slate-400">
                <circle cx="12" cy="12" r="9" />
                <path d="M12 7v5l3 2" />
              </svg>
              <span className="font-semibold text-slate-800">{timeStr}</span>
              <span className="text-slate-400">·</span>
              <span>{dateStr}</span>
            </div>
            <Link to="/" className="rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-[#C6522C] hover:text-[#C6522C]">
              View store ↗
            </Link>
            <div className="flex items-center gap-2 rounded-xl border border-slate-200/80 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#C6522C]/15 text-[10px] font-bold text-[#C6522C]">{initials}</span>
              <span className="hidden sm:inline">{user.name}</span>
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-x-clip p-4 pt-1 md:px-7 md:py-5 md:pt-1">
          <AdminSubNavContext.Provider value={subItems}>
            <div key={pathname}>
              <Outlet />
            </div>
          </AdminSubNavContext.Provider>
        </main>
      </div>
    </div>
  );
}
