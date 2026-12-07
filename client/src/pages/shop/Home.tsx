import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../../components/Icon';
import ProductCard from '../../components/ProductCard';
import { Loading } from '../../components/ui';
import { api } from '../../lib/api';
import { inr, off } from '../../lib/format';
import { useShop } from '../../lib/settings';
import type { Brand, Product } from '../../lib/types';

interface Offer {
  _id: string;
  code: string;
  description: string;
  type: string;
  value: number;
  minOrder: number;
}

const TINTS = ['from-orange-100 to-rose-100', 'from-sky-100 to-indigo-100', 'from-emerald-100 to-teal-100', 'from-violet-100 to-fuchsia-100', 'from-amber-100 to-yellow-100', 'from-pink-100 to-rose-100'];

function useCountdown() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const end = new Date(now);
  end.setHours(23, 59, 59, 999);
  const s = Math.max(0, Math.floor((end.getTime() - now) / 1000));
  return [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map((n) => String(n).padStart(2, '0'));
}

function Rail({ title, sub, href, items }: { title: string; sub?: string; href: string; items: Product[] | null }) {
  return (
    <section className="mx-auto mt-14 max-w-7xl px-4">
      <div className="mb-5 flex items-end justify-between">
        <div>
          <h2 className="section-title">{title}</h2>
          {sub && <p className="mt-1 text-sm text-slate-500">{sub}</p>}
        </div>
        <Link to={href} className="flex items-center gap-1 text-sm font-bold text-brand-700 hover:gap-2">
          View all <Icon name="chevron" className="h-4 w-4" />
        </Link>
      </div>
      {items === null ? (
        <Loading />
      ) : (
        <div className="no-scrollbar -mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-2">
          {items.map((p) => (
            <div key={p._id} className="w-[46%] shrink-0 snap-start sm:w-[31%] lg:w-[23%]">
              <ProductCard p={p} />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export default function Home() {
  const { settings, categories } = useShop();
  const [featured, setFeatured] = useState<Product[] | null>(null);
  const [popular, setPopular] = useState<Product[] | null>(null);
  const [newest, setNewest] = useState<Product[] | null>(null);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [slide, setSlide] = useState(0);
  const [copied, setCopied] = useState('');
  const [h, m, s] = useCountdown();

  useEffect(() => {
    api.get('/shop/products?featured=1&limit=8').then((r) => setFeatured(r.data.items));
    api.get('/shop/products?sort=popular&limit=10').then((r) => setPopular(r.data.items));
    api.get('/shop/products?sort=newest&limit=10').then((r) => setNewest(r.data.items));
    api.get('/shop/brands').then((r) => setBrands(r.data.brands));
    api.get('/shop/offers').then((r) => setOffers(r.data.offers));
  }, []);
  const banners = settings?.banners?.length ? settings.banners : [{ image: '', title: settings?.storeName || 'World of Unity', subtitle: settings?.tagline || '', link: '/search' }];
  useEffect(() => {
    const t = setInterval(() => setSlide((x) => (x + 1) % banners.length), 6000);
    return () => clearInterval(t);
  }, [banners.length]);

  const b = banners[slide % banners.length];
  const roots = categories.filter((c) => !c.parent);
  const deals = [...(popular || [])].sort((a, z) => off(z.variants[0].mrp, z.variants[0].price) - off(a.variants[0].mrp, a.variants[0].price)).slice(0, 4);
  const heroPicks = (featured || []).slice(0, 3);

  const copy = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopied(code);
    setTimeout(() => setCopied(''), 1500);
  };

  return (
    <div>
      {/* hero */}
      <section className="mx-auto max-w-7xl px-4 pt-5">
        <div className="grid gap-4 lg:grid-cols-[1.7fr_1fr]">
          <div className="relative min-h-[340px] overflow-hidden rounded-[28px] bg-night-900 text-white md:min-h-[420px]">
            {b.image ? <img src={b.image} alt="" className="absolute inset-0 h-full w-full object-cover opacity-50" /> : <div className="unity-gradient absolute -right-24 -top-24 h-96 w-96 rounded-full opacity-60 blur-3xl" />}
            <div className="absolute -bottom-32 -left-20 h-80 w-80 rounded-full bg-mint-500/30 blur-3xl" />
            <div className="relative flex h-full flex-col justify-between p-7 md:p-12">
              <div key={slide} className="animate-rise">
                <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold backdrop-blur">
                  <Icon name="bolt" className="h-3.5 w-3.5 text-brand-500" /> {settings?.storeName}
                </span>
                <h1 className="mt-4 max-w-xl text-4xl font-extrabold leading-[1.05] tracking-tight md:text-6xl">{b.title}</h1>
                {b.subtitle && <p className="mt-4 max-w-md text-base text-white/75 md:text-lg">{b.subtitle}</p>}
                <div className="mt-7 flex flex-wrap gap-3">
                  <Link to={b.link || '/search'} className="rounded-2xl bg-white px-6 py-3 text-sm font-bold text-night-900 transition hover:bg-brand-50">
                    Shop now
                  </Link>
                  <Link to="/stores" className="rounded-2xl border border-white/30 px-6 py-3 text-sm font-bold text-white hover:bg-white/10">
                    Find a store
                  </Link>
                </div>
              </div>
              <div className="mt-8 flex items-center gap-2">
                {banners.map((_, i) => (
                  <button key={i} onClick={() => setSlide(i)} aria-label={`Slide ${i + 1}`} className={`h-1.5 rounded-full transition-all ${i === slide % banners.length ? 'w-8 bg-white' : 'w-3 bg-white/40'}`} />
                ))}
              </div>
            </div>
            {heroPicks.length > 0 && (
              <div className="pointer-events-none absolute bottom-6 right-6 hidden gap-3 xl:flex">
                {heroPicks.map((p, i) => (
                  <img key={p._id} src={p.images[0]} alt="" className="h-36 w-28 rounded-2xl object-cover shadow-2xl ring-4 ring-white/10" style={{ transform: `translateY(${i % 2 ? -24 : 0}px) rotate(${(i - 1) * 4}deg)` }} />
                ))}
              </div>
            )}
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
            <Link to="/search?sort=popular" className="group relative overflow-hidden rounded-[28px] bg-gradient-to-br from-brand-500 to-rose-500 p-6 text-white">
              <div className="text-xs font-bold uppercase tracking-widest text-white/70">Deal of the day</div>
              <div className="mt-2 text-2xl font-extrabold leading-tight">Biggest savings, today only</div>
              <div className="mt-4 flex gap-2 font-mono text-lg font-bold">
                {[h, m, s].map((x, i) => (
                  <span key={i} className="rounded-xl bg-white/20 px-2.5 py-1 backdrop-blur">
                    {x}
                  </span>
                ))}
              </div>
              <Icon name="gift" className="absolute -bottom-4 -right-4 h-32 w-32 text-white/15 transition group-hover:rotate-12" />
            </Link>
            <Link to="/stores" className="group relative overflow-hidden rounded-[28px] bg-mint-500 p-6 text-night-900">
              <div className="text-xs font-bold uppercase tracking-widest text-night-900/60">Online + offline</div>
              <div className="mt-2 text-2xl font-extrabold leading-tight">Shop online, pick your store</div>
              <div className="mt-4 inline-flex items-center gap-1 text-sm font-bold">
                See store locations <Icon name="chevron" className="h-4 w-4" />
              </div>
              <Icon name="store" className="absolute -bottom-4 -right-4 h-32 w-32 text-night-900/10 transition group-hover:-rotate-6" />
            </Link>
          </div>
        </div>
      </section>

      {/* categories */}
      <section className="mx-auto mt-12 max-w-7xl px-4">
        <div className="mb-5 flex items-end justify-between">
          <h2 className="section-title">Shop by category</h2>
          <Link to="/search" className="text-sm font-bold text-brand-700">
            Browse all
          </Link>
        </div>
        <div className="no-scrollbar -mx-4 flex gap-4 overflow-x-auto px-4 pb-2 md:grid md:grid-cols-6 md:overflow-visible">
          {roots.map((c, i) => (
            <Link key={c._id} to={`/category/${c.slug}`} className="group flex w-28 shrink-0 flex-col items-center text-center md:w-auto">
              <div className={`relative aspect-square w-full overflow-hidden rounded-[26px] bg-gradient-to-br ${TINTS[i % TINTS.length]} p-3 transition group-hover:-translate-y-1 group-hover:shadow-soft`}>
                {c.image ? <img src={c.image} alt="" className="h-full w-full rounded-2xl object-cover" /> : <Icon name="grid" className="m-auto h-10 w-10 text-slate-400" />}
              </div>
              <div className="mt-2 text-sm font-bold text-night-900">{c.name}</div>
              {c.productCount ? <div className="text-[11px] text-slate-400">{c.productCount} items</div> : null}
            </Link>
          ))}
        </div>
      </section>

      {/* offers */}
      {offers.length > 0 && (
        <section className="mx-auto mt-12 max-w-7xl px-4">
          <div className="no-scrollbar flex gap-4 overflow-x-auto pb-1">
            {offers.map((o) => (
              <div key={o._id} className="relative flex min-w-[260px] flex-1 items-center gap-4 rounded-2xl border-2 border-dashed border-brand-200 bg-white p-4">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
                  <Icon name="tag" className="h-6 w-6" />
                </span>
                <div className="flex-1">
                  <div className="text-sm font-bold text-night-900">{o.description || o.code}</div>
                  <div className="text-xs text-slate-500">{o.minOrder ? `On orders above ${inr(o.minOrder)}` : 'No minimum order'}</div>
                </div>
                <button onClick={() => copy(o.code)} className="rounded-xl bg-night-900 px-3 py-2 font-mono text-xs font-bold text-white">
                  {copied === o.code ? 'Copied!' : o.code}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* deals */}
      {deals.length > 0 && (
        <section className="mx-auto mt-14 max-w-7xl px-4">
          <div className="rounded-[28px] bg-night-900 p-6 md:p-8">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold uppercase tracking-widest text-brand-500">Limited time</div>
                <h2 className="text-2xl font-extrabold text-white md:text-3xl">Top deals right now</h2>
              </div>
              <div className="flex items-center gap-2 text-sm text-white/70">
                Ends in
                {[h, m, s].map((x, i) => (
                  <span key={i} className="rounded-lg bg-white/10 px-2 py-1 font-mono font-bold text-white">
                    {x}
                  </span>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {deals.map((p) => (
                <ProductCard key={p._id} p={p} />
              ))}
            </div>
          </div>
        </section>
      )}

      <Rail title="Featured picks" sub="Hand-picked by our team" href="/search?featured=1" items={featured} />

      {/* promo pair */}
      <section className="mx-auto mt-14 grid max-w-7xl gap-4 px-4 md:grid-cols-2">
        {roots.slice(0, 2).map((c, i) => (
          <Link key={c._id} to={`/category/${c.slug}`} className={`group relative flex min-h-[200px] items-end overflow-hidden rounded-[28px] p-7 ${i ? 'bg-violet-600' : 'bg-brand-600'} text-white`}>
            {c.image && <img src={c.image} alt="" className="absolute inset-0 h-full w-full object-cover opacity-30 transition duration-700 group-hover:scale-105" />}
            <div className="relative">
              <div className="text-xs font-bold uppercase tracking-widest text-white/70">Collection</div>
              <div className="text-3xl font-extrabold">{c.name}</div>
              <div className="mt-3 inline-flex items-center gap-1 rounded-full bg-white px-4 py-1.5 text-xs font-bold text-night-900">
                Explore <Icon name="chevron" className="h-3.5 w-3.5" />
              </div>
            </div>
          </Link>
        ))}
      </section>

      <Rail title="Best sellers" sub="What everyone is buying" href="/search?sort=popular" items={popular} />

      {brands.length > 0 && (
        <section className="mx-auto mt-14 max-w-7xl px-4">
          <h2 className="section-title mb-5">Shop by brand</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {brands.map((br) => (
              <Link key={br._id} to={`/search?brand=${br.slug}`} className="flex h-20 items-center justify-center rounded-2xl bg-white px-4 text-center font-extrabold tracking-tight text-night-900 ring-1 ring-slate-200 transition hover:-translate-y-0.5 hover:shadow-soft">
                {br.logo ? <img src={br.logo} alt={br.name} className="max-h-10" /> : br.name}
              </Link>
            ))}
          </div>
        </section>
      )}

      <Rail title="New arrivals" sub="Fresh in this week" href="/search?sort=newest" items={newest} />

      <section className="mx-auto mt-16 max-w-7xl px-4">
        <div className="unity-gradient relative overflow-hidden rounded-[28px] p-8 text-white md:p-12">
          <div className="relative grid items-center gap-6 md:grid-cols-2">
            <div>
              <h2 className="text-3xl font-extrabold">Get 10% off your first order</h2>
              <p className="mt-2 text-white/80">Create an account and use code WELCOME10 at checkout. Track orders, save addresses and wishlist favourites.</p>
            </div>
            <div className="flex flex-wrap gap-3 md:justify-end">
              <Link to="/register" className="rounded-2xl bg-white px-6 py-3 text-sm font-bold text-night-900">
                Create free account
              </Link>
              <Link to="/search" className="rounded-2xl border border-white/40 px-6 py-3 text-sm font-bold">
                Start shopping
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
