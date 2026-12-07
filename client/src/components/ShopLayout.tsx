import { useState, type FormEvent } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { useCart } from '../lib/cart';
import { useShop } from '../lib/settings';

export default function ShopLayout() {
  const { settings, categories } = useShop();
  const { user, logout } = useAuth();
  const { count } = useCart();
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const [menu, setMenu] = useState(false);
  const roots = categories.filter((c) => !c.parent && c.showInMenu !== false);

  const search = (e: FormEvent) => {
    e.preventDefault();
    if (q.trim()) nav(`/search?q=${encodeURIComponent(q.trim())}`);
  };

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3">
          <button className="md:hidden" onClick={() => setMenu(!menu)} aria-label="Menu">
            ☰
          </button>
          <Link to="/" className="flex items-center gap-2">
            {settings?.logo ? <img src={settings.logo} alt="" className="h-9" /> : <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 font-bold text-white">WU</span>}
            <span className="hidden text-lg font-bold text-slate-900 sm:block">{settings?.storeName || 'World of Unity'}</span>
          </Link>
          <form onSubmit={search} className="flex-1">
            <input className="input" placeholder="Search products, brands and more" value={q} onChange={(e) => setQ(e.target.value)} />
          </form>
          <nav className="flex items-center gap-3 text-sm font-medium">
            {user?.kind === 'staff' && (
              <Link to="/admin" className="btn-dark btn-sm">
                Admin
              </Link>
            )}
            {user?.kind === 'customer' ? (
              <Link to="/account" className="hover:text-brand-700">
                Hi, {user.name.split(' ')[0]}
              </Link>
            ) : !user ? (
              <Link to="/login" className="hover:text-brand-700">
                Sign in
              </Link>
            ) : null}
            {user && (
              <button onClick={() => (logout(), nav('/'))} className="hidden text-slate-500 hover:text-slate-800 sm:block">
                Logout
              </button>
            )}
            <Link to="/cart" className="relative rounded-lg bg-brand-50 px-3 py-1.5 text-brand-700">
              Cart
              {count > 0 && <span className="absolute -right-2 -top-2 rounded-full bg-brand-600 px-1.5 text-xs text-white">{count}</span>}
            </Link>
          </nav>
        </div>
        <div className={`${menu ? 'block' : 'hidden'} border-t border-slate-100 md:block`}>
          <div className="mx-auto flex max-w-7xl flex-col gap-1 overflow-x-auto px-4 py-2 text-sm md:flex-row md:gap-6">
            {roots.map((c) => (
              <NavLink key={c._id} to={`/category/${c.slug}`} onClick={() => setMenu(false)} className={({ isActive }) => `whitespace-nowrap ${isActive ? 'font-semibold text-brand-700' : 'text-slate-600 hover:text-brand-700'}`}>
                {c.name}
              </NavLink>
            ))}
          </div>
        </div>
      </header>
      <main className="flex-1">
        <Outlet />
      </main>
      <footer className="mt-12 bg-slate-900 text-slate-300">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 text-sm sm:grid-cols-2 md:grid-cols-4">
          <div>
            <div className="mb-2 text-lg font-bold text-white">{settings?.storeName}</div>
            <p>{settings?.tagline}</p>
            {settings?.address && <p className="mt-2 text-slate-400">{settings.address}</p>}
          </div>
          <div>
            <div className="mb-2 font-semibold text-white">Shop</div>
            {roots.slice(0, 6).map((c) => (
              <Link key={c._id} to={`/category/${c.slug}`} className="block hover:text-white">
                {c.name}
              </Link>
            ))}
          </div>
          <div>
            <div className="mb-2 font-semibold text-white">Help</div>
            <Link to="/account/orders" className="block hover:text-white">
              Track order
            </Link>
            <Link to="/page/shipping" className="block hover:text-white">
              Shipping policy
            </Link>
            <Link to="/page/returns" className="block hover:text-white">
              Returns &amp; refunds
            </Link>
            <Link to="/page/privacy" className="block hover:text-white">
              Privacy policy
            </Link>
            <Link to="/page/terms" className="block hover:text-white">
              Terms of sale
            </Link>
          </div>
          <div>
            <div className="mb-2 font-semibold text-white">Contact</div>
            {settings?.email && <div>{settings.email}</div>}
            {settings?.phone && <div>{settings.phone}</div>}
            {settings?.social?.whatsapp && (
              <a className="block hover:text-white" href={`https://wa.me/${settings.social.whatsapp.replace(/\D/g, '')}`} target="_blank" rel="noreferrer">
                WhatsApp us
              </a>
            )}
            <div className="mt-3 text-xs text-slate-400">Secure payments by Razorpay · Cash on Delivery available</div>
          </div>
        </div>
        <div className="border-t border-slate-800 py-4 text-center text-xs text-slate-500">© {new Date().getFullYear()} {settings?.storeName}. All rights reserved.</div>
      </footer>
    </div>
  );
}
