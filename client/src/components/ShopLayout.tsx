import { useEffect, useState, type FormEvent } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { useCart } from '../lib/cart';
import { inr } from '../lib/format';
import { useShop } from '../lib/settings';
import Icon from './Icon';

export function Logo({ light = false }: { light?: boolean }) {
  const { settings } = useShop();
  if (settings?.logo) return <img src={settings.logo} alt={settings.storeName} className="h-9" />;
  return (
    <span className="flex items-center gap-2">
      <span className="unity-gradient flex h-10 w-10 items-center justify-center rounded-2xl text-sm font-black text-white shadow-lg shadow-rose-500/30">WU</span>
      <span className="leading-none">
        <span className={`block text-lg font-extrabold tracking-tight ${light ? 'text-white' : 'text-night-900'}`}>{settings?.storeName || 'World of Unity'}</span>
        <span className={`block text-[10px] font-semibold uppercase tracking-[0.2em] ${light ? 'text-white/60' : 'text-slate-400'}`}>shop · together</span>
      </span>
    </span>
  );
}

export default function ShopLayout() {
  const { settings, categories } = useShop();
  const { user, logout } = useAuth();
  const { count, items } = useCart();
  const nav = useNavigate();
  const loc = useLocation();
  const [q, setQ] = useState('');
  const [mega, setMega] = useState<string | null>(null);
  const [drawer, setDrawer] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const roots = categories.filter((c) => !c.parent && c.showInMenu !== false);
  const children = (id: string) => categories.filter((c) => c.parent === id);
  const cartTotal = items.reduce((s, i) => s + i.price * i.qty, 0);

  useEffect(() => {
    const h = () => setScrolled(window.scrollY > 40);
    window.addEventListener('scroll', h);
    return () => window.removeEventListener('scroll', h);
  }, []);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [loc.pathname]);

  const search = (e: FormEvent) => {
    e.preventDefault();
    if (q.trim()) nav(`/search?q=${encodeURIComponent(q.trim())}`);
  };
  const close = () => (setDrawer(false), setMega(null));
  const strip = [
    settings ? `Free delivery on orders above ₹${settings.shipping.freeAbove}` : '',
    settings?.cod.enabled ? 'Cash on Delivery available' : 'Secure online payments',
    `${settings?.returnWindowDays ?? 7}-day easy returns`,
    'Visit our stores — same prices, same stock',
    'Pay with UPI · Cards · Net banking via Razorpay',
  ].filter(Boolean);

  return (
    <div className="flex min-h-screen flex-col bg-[#f6f5f2] pb-16 md:pb-0">
      <div className="overflow-hidden bg-night-900 py-1.5 text-[12px] font-medium text-white/80">
        <div className="flex w-max animate-marquee gap-12 whitespace-nowrap">
          {[...strip, ...strip].map((t, i) => (
            <span key={i} className="flex items-center gap-2">
              <span className="h-1 w-1 rounded-full bg-brand-500" />
              {t}
            </span>
          ))}
        </div>
      </div>

      <header className={`sticky top-0 z-40 border-b border-slate-200/70 bg-white/90 backdrop-blur transition ${scrolled ? 'shadow-soft' : ''}`} onMouseLeave={() => setMega(null)}>
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 md:gap-6">
          <button className="rounded-xl p-2 hover:bg-slate-100 md:hidden" onClick={() => setDrawer(true)} aria-label="Menu">
            <Icon name="menu" />
          </button>
          <Link to="/" onClick={close}>
            <Logo />
          </Link>
          <form onSubmit={search} className="relative hidden flex-1 md:block">
            <Icon name="search" className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
            <input className="w-full rounded-2xl border-0 bg-slate-100 py-3 pl-12 pr-28 text-sm outline-none ring-1 ring-transparent transition focus:bg-white focus:ring-brand-500" placeholder="Search for products, brands and more…" value={q} onChange={(e) => setQ(e.target.value)} />
            <button className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-xl bg-night-900 px-4 py-2 text-xs font-bold text-white hover:bg-night-700">Search</button>
          </form>
          <nav className="ml-auto flex items-center gap-1 text-sm font-semibold md:ml-0">
            {user?.kind === 'staff' && (
              <Link to="/admin" className="mr-1 hidden rounded-xl bg-night-900 px-3 py-2 text-xs text-white md:block">
                Admin panel
              </Link>
            )}
            <Link to={user ? (user.kind === 'staff' ? '/admin' : '/account') : '/login'} className="hidden items-center gap-2 rounded-xl px-3 py-2 hover:bg-slate-100 md:flex">
              <Icon name="user" />
              <span className="leading-tight">
                <span className="block text-[10px] font-medium text-slate-400">{user ? 'Hello' : 'Sign in'}</span>
                {user ? user.name.split(' ')[0] : 'Account'}
              </span>
            </Link>
            <Link to="/account/wishlist" className="hidden rounded-xl p-2 hover:bg-slate-100 md:block" aria-label="Wishlist">
              <Icon name="heart" />
            </Link>
            <Link to="/cart" className="relative flex items-center gap-2 rounded-xl bg-brand-50 px-3 py-2 text-brand-700 hover:bg-brand-100">
              <Icon name="cart" />
              <span className="hidden leading-tight lg:block">
                <span className="block text-[10px] font-medium text-brand-600/70">Cart</span>
                {inr(cartTotal)}
              </span>
              {count > 0 && <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">{count}</span>}
            </Link>
            {user && (
              <button onClick={() => (logout(), nav('/'))} className="hidden rounded-xl px-2 py-2 text-xs text-slate-400 hover:text-slate-700 lg:block">
                Logout
              </button>
            )}
          </nav>
        </div>
        <form onSubmit={search} className="relative px-4 pb-3 md:hidden">
          <Icon name="search" className="absolute left-7 top-1/2 h-5 w-5 -translate-y-[70%] text-slate-400" />
          <input className="w-full rounded-2xl bg-slate-100 py-2.5 pl-11 pr-4 text-sm outline-none focus:ring-2 focus:ring-brand-500" placeholder="Search products…" value={q} onChange={(e) => setQ(e.target.value)} />
        </form>
        <div className="hidden border-t border-slate-100 md:block">
          <div className="mx-auto flex max-w-7xl items-center gap-1 px-4 text-sm">
            <NavLink to="/search" className="flex items-center gap-2 rounded-lg py-2.5 pr-4 font-bold text-night-900" onMouseEnter={() => setMega(null)}>
              <Icon name="grid" className="h-4 w-4 text-brand-600" /> All products
            </NavLink>
            {roots.map((c) => (
              <NavLink key={c._id} to={`/category/${c.slug}`} onMouseEnter={() => setMega(c._id)} onClick={close} className={({ isActive }) => `relative px-3 py-2.5 font-medium transition ${isActive || mega === c._id ? 'text-brand-700' : 'text-slate-600 hover:text-night-900'}`}>
                {c.name}
                {mega === c._id && <span className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-brand-600" />}
              </NavLink>
            ))}
            <Link to="/search?sort=popular" className="ml-auto flex items-center gap-1 py-2.5 font-semibold text-rose-600">
              <Icon name="bolt" className="h-4 w-4" /> Best sellers
            </Link>
          </div>
          {mega && (
            <div className="absolute inset-x-0 top-full border-t border-slate-100 bg-white shadow-soft">
              <div className="mx-auto grid max-w-7xl grid-cols-[1fr_280px] gap-8 px-4 py-6">
                <div className="grid grid-cols-3 gap-x-8 gap-y-2">
                  {children(mega).map((s) => (
                    <div key={s._id}>
                      <Link to={`/category/${s.slug}`} onClick={close} className="font-bold text-night-900 hover:text-brand-700">
                        {s.name}
                      </Link>
                      {children(s._id).map((g) => (
                        <Link key={g._id} to={`/category/${g.slug}`} onClick={close} className="block py-0.5 text-sm text-slate-500 hover:text-brand-700">
                          {g.name}
                        </Link>
                      ))}
                    </div>
                  ))}
                  <Link to={`/category/${roots.find((r) => r._id === mega)?.slug}`} onClick={close} className="col-span-3 mt-2 inline-flex items-center gap-1 text-sm font-semibold text-brand-700">
                    Shop all {roots.find((r) => r._id === mega)?.name} <Icon name="chevron" className="h-4 w-4" />
                  </Link>
                </div>
                {(() => {
                  const c = roots.find((r) => r._id === mega);
                  return (
                    <Link to={`/category/${c?.slug}`} onClick={close} className="unity-gradient relative overflow-hidden rounded-2xl p-5 text-white">
                      {c?.image && <img src={c.image} alt="" className="absolute inset-0 h-full w-full object-cover opacity-40 mix-blend-overlay" />}
                      <div className="relative">
                        <div className="text-xs font-semibold uppercase tracking-widest text-white/80">Explore</div>
                        <div className="mt-1 text-2xl font-extrabold">{c?.name}</div>
                        <div className="mt-6 inline-block rounded-full bg-white px-4 py-1.5 text-xs font-bold text-night-900">Shop now</div>
                      </div>
                    </Link>
                  );
                })()}
              </div>
            </div>
          )}
        </div>
      </header>

      {drawer && (
        <div className="fixed inset-0 z-50 bg-night-900/50 md:hidden" onClick={() => setDrawer(false)}>
          <div className="h-full w-80 max-w-[85%] overflow-y-auto bg-white p-4" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <Logo />
              <button onClick={() => setDrawer(false)} aria-label="Close">
                <Icon name="close" />
              </button>
            </div>
            {roots.map((c) => (
              <div key={c._id} className="border-b border-slate-100 py-2">
                <Link to={`/category/${c.slug}`} onClick={close} className="font-bold text-night-900">
                  {c.name}
                </Link>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {children(c._id).map((s) => (
                    <Link key={s._id} to={`/category/${s.slug}`} onClick={close} className="chip">
                      {s.name}
                    </Link>
                  ))}
                </div>
              </div>
            ))}
            <div className="mt-4 space-y-2 text-sm">
              {user?.kind === 'staff' && (
                <Link to="/admin" className="block font-semibold">
                  Admin panel
                </Link>
              )}
              {user ? (
                <button onClick={() => (logout(), close(), nav('/'))}>Logout</button>
              ) : (
                <Link to="/login" onClick={close} className="btn-primary w-full">
                  Sign in / Register
                </Link>
              )}
            </div>
          </div>
        </div>
      )}

      <main className="flex-1">
        <Outlet />
      </main>

      <section className="mt-16 bg-white">
        <div className="mx-auto grid max-w-7xl gap-4 px-4 py-8 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ['truck', 'Fast delivery', 'Shipped by trusted courier partners'],
            ['cash', 'Cash on Delivery', 'Pay when your order arrives'],
            ['return', 'Easy returns', `${settings?.returnWindowDays ?? 7} days, no questions asked`],
            ['shield', 'Secure payments', 'UPI, cards & net banking via Razorpay'],
          ].map(([icon, title, sub]) => (
            <div key={title} className="flex items-center gap-4 rounded-2xl bg-[#f6f5f2] p-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white text-brand-600 shadow-sm">
                <Icon name={icon} className="h-6 w-6" />
              </span>
              <span>
                <span className="block font-bold text-night-900">{title}</span>
                <span className="text-xs text-slate-500">{sub}</span>
              </span>
            </div>
          ))}
        </div>
      </section>

      <footer className="bg-night-900 text-white/70">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 text-sm md:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
          <div>
            <Logo light />
            <p className="mt-4 max-w-xs">{settings?.tagline}</p>
            {settings?.address && (
              <p className="mt-3 flex gap-2 text-white/50">
                <Icon name="pin" className="mt-0.5 h-4 w-4 shrink-0" />
                {settings.address}
              </p>
            )}
            <div className="mt-4 flex gap-2">
              {settings?.social?.instagram && (
                <a className="chip border-white/10 bg-white/5 text-white" href={settings.social.instagram} target="_blank" rel="noreferrer">
                  Instagram
                </a>
              )}
              {settings?.social?.facebook && (
                <a className="chip border-white/10 bg-white/5 text-white" href={settings.social.facebook} target="_blank" rel="noreferrer">
                  Facebook
                </a>
              )}
              {settings?.social?.whatsapp && (
                <a className="chip border-white/10 bg-white/5 text-white" href={`https://wa.me/${settings.social.whatsapp.replace(/\D/g, '')}`} target="_blank" rel="noreferrer">
                  WhatsApp
                </a>
              )}
            </div>
          </div>
          <div>
            <div className="mb-3 font-bold text-white">Shop</div>
            {roots.slice(0, 7).map((c) => (
              <Link key={c._id} to={`/category/${c.slug}`} className="block py-1 hover:text-white">
                {c.name}
              </Link>
            ))}
          </div>
          <div>
            <div className="mb-3 font-bold text-white">Help</div>
            {[
              ['/account/orders', 'Track your order'],
              ['/stores', 'Our stores'],
              ['/page/shipping', 'Shipping policy'],
              ['/page/returns', 'Returns & refunds'],
              ['/page/privacy', 'Privacy policy'],
              ['/page/terms', 'Terms of sale'],
            ].map(([to, text]) => (
              <Link key={to} to={to} className="block py-1 hover:text-white">
                {text}
              </Link>
            ))}
          </div>
          <div>
            <div className="mb-3 font-bold text-white">Need help?</div>
            {settings?.phone && (
              <div className="flex items-center gap-2 py-1">
                <Icon name="phone" className="h-4 w-4" />
                {settings.phone}
              </div>
            )}
            {settings?.email && <div className="py-1">{settings.email}</div>}
            <div className="mt-4 rounded-2xl bg-white/5 p-4">
              <div className="text-xs uppercase tracking-widest text-white/40">We accept</div>
              <div className="mt-2 flex flex-wrap gap-2 text-xs font-bold">
                {['UPI', 'VISA', 'Mastercard', 'RuPay', 'NetBanking', 'COD'].map((m) => (
                  <span key={m} className="rounded-md bg-white px-2 py-1 text-night-900">
                    {m}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
        <div className="border-t border-white/10 py-5 text-center text-xs text-white/40">
          © {new Date().getFullYear()} {settings?.storeName}. Made with unity in India.
        </div>
      </footer>

      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-slate-200 bg-white/95 text-[10px] font-semibold text-slate-500 backdrop-blur md:hidden">
        {[
          ['/', 'home', 'Home'],
          ['/search', 'grid', 'Shop'],
          ['/account/wishlist', 'heart', 'Wishlist'],
          [user ? (user.kind === 'staff' ? '/admin' : '/account') : '/login', 'user', 'Account'],
          ['/cart', 'cart', 'Cart'],
        ].map(([to, icon, text]) => (
          <NavLink key={text} to={to} end={to === '/'} className={({ isActive }) => `relative flex flex-col items-center gap-0.5 py-2 ${isActive ? 'text-brand-600' : ''}`}>
            <Icon name={icon} />
            {text}
            {text === 'Cart' && count > 0 && <span className="absolute right-[30%] top-1 rounded-full bg-rose-500 px-1.5 text-[9px] text-white">{count}</span>}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
