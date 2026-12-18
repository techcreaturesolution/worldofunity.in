import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { useCart } from '../lib/cart';
import { imgUrl } from '../lib/format';
import { useShop } from '../lib/settings';
import { useWishlist } from '../lib/wishlist';
import Icon from './Icon';

const prefetch = {
  shop: () => void import('../pages/shop/Listing'),
  cart: () => void import('../pages/shop/Cart'),
  about: () => void import('../pages/shop/About'),
  stores: () => void import('../pages/shop/Stores'),
  account: () => void import('../pages/account/Account'),
};

export function Logo({ light = false }: { light?: boolean }) {
  const { settings } = useShop();
  const src = settings?.logo ? imgUrl(settings.logo, 320) : '/logo-png.webp';
  return <img src={src} alt={settings?.storeName || 'World of Unity'} className={`h-11 w-auto object-contain ${light ? 'brightness-0 invert' : ''}`} decoding="async" />;
}

export default function ShopLayout() {
  const { settings, categories } = useShop();
  const { user, logout } = useAuth();
  const { count } = useCart();
  const { count: wishlistCount } = useWishlist();
  const nav = useNavigate();
  const loc = useLocation();
  const [q, setQ] = useState('');
  const [mega, setMega] = useState<string | null>(null);
  const [drawer, setDrawer] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [navVisible, setNavVisible] = useState(true);
  const lastScrollY = useRef(0);
  const headerRef = useRef<HTMLElement>(null);
  const roots = categories.filter((c) => !c.parent && c.showInMenu !== false);
  const children = (id: string) => categories.filter((c) => c.parent === id);
  const storeName = settings?.storeName?.trim() || 'World of Unity';
  const supportEmail = settings?.email?.trim() || 'worldofunity25@gmail.com';
  const supportPhone = settings?.phone?.trim() || '+91 94268 01194';
  const storeAddress =
    settings?.address?.trim() || 'Near Unity Food Court, PitruVandan Premises, Near Mota Chiloda Circle, NH 48, Shiholi Moti, Gandhinagar, Gujarat - 382355';
  const catLink = (name: string) => {
    const clean = name.trim().toLowerCase();
    const hit = categories.find((c) => c.name.trim().toLowerCase() === clean || c.slug.replace(/-/g, ' ') === clean);
    return hit ? `/category/${hit.slug}` : `/search?q=${encodeURIComponent(name)}`;
  };

  useEffect(() => {
    const h = () => {
      const y = window.scrollY;
      setScrolled(y > 40);
      if (y < 80) {
        setNavVisible(true);
      } else if (y > lastScrollY.current + 6) {
        setNavVisible(false);
        setMega(null);
      } else if (y < lastScrollY.current - 6) {
        setNavVisible(true);
      }
      lastScrollY.current = y;
    };
    window.addEventListener('scroll', h, { passive: true });
    return () => window.removeEventListener('scroll', h);
  }, []);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [loc.pathname]);
  useEffect(() => {
    if (!searchOpen) return;
    const onDown = (e: MouseEvent) => {
      if (!headerRef.current?.contains(e.target as Node)) setSearchOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setSearchOpen(false);
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [searchOpen]);

  const search = (e: FormEvent) => {
    e.preventDefault();
    if (q.trim()) {
      setSearchOpen(false);
      nav(`/search?q=${encodeURIComponent(q.trim())}`);
    }
  };
  const close = () => (setDrawer(false), setMega(null));

  return (
    <div className="flex min-h-screen flex-col bg-white pb-16 md:pb-0">
      <header
        ref={headerRef}
        className={`sticky top-0 z-40 border-b border-[#E5D7CE] bg-[#FAF3EF] transition-transform duration-300 ease-out ${navVisible || searchOpen ? 'translate-y-0' : '-translate-y-full'} ${scrolled && (navVisible || searchOpen) ? 'shadow-soft' : ''}`}
        onMouseLeave={() => setMega(null)}
      >
        <div className="mx-auto grid max-w-7xl grid-cols-[1fr_auto_1fr] items-center gap-4 px-4 py-3">
          {/* Left: Mobile menu button / Desktop nav links */}
          <div className="flex items-center">
            <button className="rounded-xl p-2 hover:bg-slate-100 lg:hidden" onClick={() => setDrawer(true)} aria-label="Menu">
              <Icon name="menu" />
            </button>
            <nav className="hidden items-center gap-6 text-sm font-medium text-slate-900 lg:flex">
              <NavLink to="/" end onClick={close} className={({ isActive }) => `nav-link-rtl py-1 transition hover:opacity-80 ${isActive ? 'nav-link-active font-semibold' : ''}`}>
                Home
              </NavLink>
              <NavLink
                to="/search"
                onMouseEnter={() => {
                  setMega(null);
                  prefetch.shop();
                }}
                onClick={close}
                className={({ isActive }) => `nav-link-rtl py-1 transition hover:opacity-80 ${isActive || loc.pathname.startsWith('/category') ? 'nav-link-active font-semibold' : ''}`}
              >
                Shop
              </NavLink>
              <NavLink to="/search?sort=popular" onMouseEnter={prefetch.shop} onClick={close} className="nav-link-rtl py-1 transition hover:opacity-80">
                Trending
              </NavLink>
              <NavLink to="/page/about" onMouseEnter={prefetch.about} onClick={close} className={({ isActive }) => `nav-link-rtl py-1 transition hover:opacity-80 ${isActive ? 'nav-link-active font-semibold' : ''}`}>
                About us
              </NavLink>
              <NavLink to="/stores" onMouseEnter={prefetch.stores} onClick={close} className={({ isActive }) => `nav-link-rtl py-1 transition hover:opacity-80 ${isActive ? 'nav-link-active font-semibold' : ''}`}>
                Contact us
              </NavLink>
            </nav>
          </div>

          {/* Center: Brand logo */}
          <Link to="/" onClick={close} className="flex items-center justify-center">
            <Logo />
          </Link>

          {/* Right: Admin, Search, Divider, Account, Wishlist, Cart */}
          <div className="flex items-center justify-end gap-3 text-slate-900">
            {user?.kind === 'staff' && (
              <Link to="/admin" className="nav-link-rtl hidden py-1 text-sm font-semibold text-slate-900 transition hover:opacity-80 md:block">
                Admin
              </Link>
            )}
            <button type="button" onClick={() => setSearchOpen((v) => !v)} className="rounded-full p-2 transition hover:opacity-75" aria-label="Search">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.3-4.3" />
              </svg>
            </button>
            <span className="hidden h-5 w-px bg-[#E5D7CE] sm:block" />
            <Link to={user ? (user.kind === 'staff' ? '/admin' : '/account') : '/login'} onMouseEnter={user?.kind === 'customer' ? prefetch.account : undefined} className="hidden rounded-full p-2 transition hover:opacity-75 sm:block" aria-label={user ? user.name : 'Account'} title={user ? user.name : 'Account'}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
                <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
            </Link>
            <Link to="/account/wishlist" onMouseEnter={prefetch.account} className="relative hidden rounded-full p-2 transition hover:opacity-75 sm:flex sm:items-center" aria-label="Wishlist">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
                <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
              </svg>
              <span className="-ml-1 -mt-3 flex h-4 min-w-4 items-center justify-center rounded-full bg-slate-900 px-1 text-[10px] font-bold text-white">{wishlistCount}</span>
            </Link>
            <Link to="/cart" onMouseEnter={prefetch.cart} className="relative flex items-center rounded-full p-2 transition hover:opacity-75" aria-label="Cart">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
                <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
                <path d="M3 6h18" />
                <path d="M16 10a4 4 0 0 1-8 0" />
              </svg>
              <span className="-ml-1 -mt-3 flex h-4 min-w-4 items-center justify-center rounded-full bg-slate-900 px-1 text-[10px] font-bold text-white">{count}</span>
            </Link>
            {user && (
              <button onClick={() => (logout(), nav('/'))} className="hidden rounded-lg px-2 py-1 text-xs font-medium text-slate-900 transition hover:opacity-75 lg:block">
                Logout
              </button>
            )}
          </div>
        </div>

        {searchOpen && (
          <div className="animate-shutter-down border-t border-[#E5D7CE] bg-[#FAF3EF] px-4 py-3.5">
            <form onSubmit={search} className="relative mx-auto flex max-w-2xl items-center rounded-full border border-[#E5D7CE] bg-white p-1.5 shadow-sm transition focus-within:border-[#C6522C] focus-within:ring-2 focus-within:ring-[#C6522C]/15">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className="ml-3 h-4 w-4 shrink-0 text-[#C6522C]">
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.3-4.3" />
              </svg>
              <input
                autoFocus
                className="w-full bg-transparent px-3 py-1.5 text-sm text-[#C6522C] placeholder:text-[#C6522C]/60 outline-none"
                placeholder="Search for products, brands and more…"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
              {q && (
                <button type="button" onClick={() => setQ('')} className="mr-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-700" aria-label="Clear">
                  ×
                </button>
              )}
              <button className="shrink-0 rounded-full bg-[#C6522C] px-5 py-2 text-xs font-semibold text-white transition hover:bg-[#b04623]">Search</button>
            </form>
          </div>
        )}

        <div className="border-t border-[#E5D7CE] bg-[#FAF3EF]">
          <div className="mx-auto flex max-w-7xl items-center gap-1 overflow-x-auto px-4 text-sm whitespace-nowrap text-slate-900">
            <NavLink
              to="/search"
              onMouseEnter={() => {
                setMega(null);
                prefetch.shop();
              }}
              onClick={close}
              className={({ isActive }) => `nav-link-rtl shrink-0 py-2.5 mr-4 font-semibold transition hover:opacity-80 ${isActive ? 'nav-link-active' : ''}`}
            >
              All Categories
            </NavLink>
            {roots.map((c) => (
              <NavLink
                key={c._id}
                to={`/category/${c.slug}`}
                onMouseEnter={() => {
                  setMega(c._id);
                  prefetch.shop();
                }}
                onClick={close}
                className={({ isActive }) => `nav-link-rtl shrink-0 px-3 py-2.5 font-medium text-slate-900 transition hover:opacity-80 ${isActive || mega === c._id ? 'nav-link-active' : ''}`}
              >
                {c.name}
              </NavLink>
            ))}
          </div>
          {mega && (
            <div className="animate-shutter-down absolute inset-x-0 top-full hidden border-t border-b border-[#E5D7CE] bg-[#FAF3EF] md:block">
              <div className="mx-auto max-w-7xl px-4 py-6">
                <div className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-900">
                  {roots.find((r) => r._id === mega)?.name} Categories
                </div>
                <div className="grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-3 md:grid-cols-4">
                  {children(mega).map((s) => (
                    <div key={s._id} className="py-1.5">
                      <Link to={`/category/${s.slug}`} onClick={close} className="nav-link-rtl inline-block pb-0.5 text-sm font-semibold text-slate-900 transition hover:opacity-80">
                        {s.name}
                      </Link>
                      {children(s._id).map((g) => (
                        <div key={g._id}>
                          <Link to={`/category/${g.slug}`} onClick={close} className="nav-link-rtl inline-block py-0.5 text-xs text-slate-600 hover:text-slate-900">
                            {g.name}
                          </Link>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
                <Link to={`/category/${roots.find((r) => r._id === mega)?.slug}`} onClick={close} className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-slate-900 hover:underline">
                  Shop all {roots.find((r) => r._id === mega)?.name} <Icon name="chevron" className="h-4 w-4" />
                </Link>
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
            ['tag', 'Authentic quality', 'Curated fashion & lifestyle styles'],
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

      <footer className="relative bg-night-900 text-white/75">
        <div className="mx-auto max-w-7xl px-4 pt-12 pb-8">
          {/* Top Row: Logo + Description */}
          <div className="grid items-center gap-6 border-b border-white/10 pb-10 md:grid-cols-[260px_1fr]">
            <Link to="/" className="inline-block">
              <img src={settings?.logo ? imgUrl(settings.logo, 320) : '/logo-png.webp'} alt={storeName} className="h-14 w-auto object-contain brightness-0 invert" loading="lazy" decoding="async" />
            </Link>
            <p className="max-w-3xl text-sm leading-relaxed text-white/75">
              {settings?.tagline?.trim() ||
                'World Of Unity is your one-stop online shopping destination for fashion, kids wear, footwear, toys, jewelry, perfumes, and lifestyle products. We provide quality products at affordable prices with trusted service and secure shopping.'}
            </p>
          </div>

          {/* Bottom 5-Column Grid */}
          <div className="grid gap-8 pt-10 text-sm sm:grid-cols-2 lg:grid-cols-[1.35fr_1fr_1fr_1fr_1.4fr]">
            <div>
              <h2 className="text-3xl font-extrabold leading-tight tracking-tight text-[#E86D43]">
                Fashion &amp;
                <br />
                Lifestyle for
                <br />
                Everyone
              </h2>
            </div>

            <div>
              <div className="mb-3.5 text-base font-bold text-white">For All</div>
              <ul className="space-y-2.5">
                {['New Born Wear', 'Toys', 'Kids Wear', 'Perfume', 'Handloom Items'].map((item) => (
                  <li key={item}>
                    <Link to={catLink(item)} className="transition hover:text-white">
                      {item}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <div className="mb-3.5 text-base font-bold text-white">Women&apos;s</div>
              <ul className="space-y-2.5">
                {['Ladies Wear', 'Ladies Footwear', 'Imitation Jewellery', 'Hair Accessories', 'Purse'].map((item) => (
                  <li key={item}>
                    <Link to={catLink(item)} className="transition hover:text-white">
                      {item}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <div className="mb-3.5 text-base font-bold text-white">Useful links</div>
              <ul className="space-y-2.5">
                {[
                  ['/page/about', 'About Us'],
                  ['/stores', 'Contact Us'],
                  ['/page/shipping', 'Shipping Policy'],
                  ['/page/returns', 'Refund & Returns'],
                  ['/page/privacy', 'Privacy Policy'],
                  ['/page/terms', 'Terms & Conditions'],
                ].map(([to, text]) => (
                  <li key={to}>
                    <Link to={to} className="transition hover:text-white">
                      {text}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <div className="mb-3.5 text-base font-bold text-white">Got a question?</div>
              <div className="space-y-2.5 text-sm leading-relaxed text-white/75">
                <div>
                  Email:{' '}
                  <a href={`mailto:${supportEmail}`} className="hover:text-white">
                    {supportEmail}
                  </a>
                </div>
                <div>
                  Call Us:{' '}
                  <a href={`tel:${supportPhone.replace(/[^\d+]/g, '')}`} className="hover:text-white">
                    {supportPhone}
                  </a>
                </div>
                <p className="pt-1 text-white/65">{storeAddress}</p>
              </div>
            </div>
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-6 text-xs text-white/55">
            <span>
              © {new Date().getFullYear()} {storeName}. All rights reserved.
            </span>
            <span>Secure online payments · UPI · Cards · Net Banking · Razorpay</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Scroll to top"
          className="fixed bottom-20 right-5 z-30 flex h-10 w-10 items-center justify-center rounded-full border border-[#E5D7CE] bg-white text-slate-700 shadow-md transition hover:border-[#C6522C] hover:text-[#C6522C] md:bottom-6"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
            <path d="m18 15-6-6-6 6" />
          </svg>
        </button>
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
            {text === 'Wishlist' && wishlistCount > 0 && <span className="absolute right-[26%] top-1 rounded-full bg-[#C6522C] px-1.5 text-[9px] text-white">{wishlistCount}</span>}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
