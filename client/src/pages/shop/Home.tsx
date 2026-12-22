import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../../components/Icon';
import ProductCard from '../../components/ProductCard';
import { Loading } from '../../components/ui';
import { api } from '../../lib/api';
import { imgUrl, inr } from '../../lib/format';
import { useShop } from '../../lib/settings';
import { HOME_CACHE_KEY, seedHomeMeta } from '../../lib/shopCache';
import type { Brand, Category, Product } from '../../lib/types';

interface Offer {
  _id: string;
  code: string;
  description: string;
  type: string;
  value: number;
  minOrder: number;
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

function CategoryStyleRail({ cat, allCategories, isFirst }: { cat: Category; allCategories: Category[]; isFirst: boolean }) {
  const [index, setIndex] = useState(0);
  const [animate, setAnimate] = useState(true);
  const [selectedSubId, setSelectedSubId] = useState('');

  const rawSubs = allCategories.filter((c) => c.parent === cat._id);
  const subCats = [...rawSubs].sort((a, b) => {
    const ag = /girl/i.test(a.name) ? 0 : /boy/i.test(a.name) ? 1 : 2;
    const bg = /girl/i.test(b.name) ? 0 : /boy/i.test(b.name) ? 1 : 2;
    return ag - bg;
  });
  const hasNested = subCats.some((s) => allCategories.some((g) => g.parent === s._id));
  const activeSub = hasNested ? subCats.find((s) => s._id === selectedSubId) || subCats[0] || null : null;
  const activeChildren = activeSub ? allCategories.filter((c) => c.parent === activeSub._id) : [];
  const cards = activeSub ? (activeChildren.length > 0 ? activeChildren : [activeSub]) : subCats.length > 0 ? subCats : [cat];
  const canAutoPlay = cards.length > 4;
  const loopCards = canAutoPlay ? [...cards, ...cards.slice(0, 4)] : cards;

  useEffect(() => {
    if (!canAutoPlay) return;
    const t = setInterval(() => {
      setAnimate(true);
      setIndex((i) => i + 1);
    }, 2800);
    return () => clearInterval(t);
  }, [canAutoPlay, cards.length, activeSub?._id]);

  const onTransitionEnd = () => {
    if (canAutoPlay && index >= cards.length) {
      setAnimate(false);
      setIndex(0);
    }
  };

  return (
    <section id={`cat-${cat._id}`} className="mx-auto mt-12 max-w-7xl scroll-mt-24 px-4">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-400">
            {cat.name} · Shop by category
          </div>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#1A1816] md:text-3xl">
            {isFirst ? 'Find Your Perfect Style' : cat.name}
          </h2>
          {hasNested && subCats.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {subCats.map((sub) => {
                const active = activeSub?._id === sub._id;
                return (
                  <button
                    key={sub._id}
                    type="button"
                    onClick={() => {
                      setAnimate(false);
                      setIndex(0);
                      setSelectedSubId(sub._id);
                    }}
                    className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                      active ? 'bg-[#C6522C] text-white shadow-sm' : 'bg-white text-[#1A1816] ring-1 ring-slate-200 hover:ring-[#C6522C]'
                    }`}
                  >
                    {sub.name}
                  </button>
                );
              })}
            </div>
          )}
        </div>
        <Link to={`/category/${(activeSub || cat).slug}`} className="text-xs font-semibold text-[#1A1816] hover:underline">
          View All {(activeSub || cat).name} →
        </Link>
      </div>
      <div className="overflow-hidden">
        <div
          onTransitionEnd={onTransitionEnd}
          className={`-mx-2 flex [transform:translateX(calc(var(--idx)*-50%))] sm:[transform:translateX(calc(var(--idx)*-33.3333%))] lg:[transform:translateX(calc(var(--idx)*-25%))] ${animate ? 'transition-transform duration-700 ease-out' : ''}`}
          style={{ '--idx': index } as React.CSSProperties}
        >
          {loopCards.map((c, idx) => {
            const targetUrl =
              c._id === cat._id
                ? `/category/${cat.slug}`
                : activeSub && c.parent === activeSub._id
                  ? `/category/${activeSub.slug}?sub=${encodeURIComponent(c.slug)}`
                  : `/category/${cat.slug}?sub=${encodeURIComponent(c.slug)}`;
            return (
            <div key={`${c._id}-${idx}`} className="w-1/2 shrink-0 px-2 sm:w-1/3 lg:w-1/4">
              <Link to={targetUrl} className="group relative block aspect-[3/4] overflow-hidden rounded-2xl bg-[#EAE3DC]">
                {c.image ? (
                  <img src={imgUrl(c.image, 600)} alt={c.name} className="h-full w-full object-cover transition duration-500 group-hover:scale-105" loading="lazy" decoding="async" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center">
                    <Icon name="grid" className="h-12 w-12 text-slate-400" />
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-4 text-white">
                  <div className="text-base font-bold leading-snug">{c.name}</div>
                  <div className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-white/85 group-hover:text-white">
                    Explore Now <span>→</span>
                  </div>
                </div>
              </Link>
            </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

interface HomeCache {
  featured: Product[] | null;
  popular: Product[] | null;
  newest: Product[] | null;
  brands: Brand[];
  offers: Offer[];
}

function readHomeCache(): HomeCache {
  try {
    const raw = localStorage.getItem(HOME_CACHE_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<HomeCache>;
      return {
        featured: p.featured ?? null,
        popular: p.popular ?? null,
        newest: p.newest ?? null,
        brands: p.brands ?? [],
        offers: p.offers ?? [],
      };
    }
  } catch {
    // ignore invalid cache
  }
  return { featured: null, popular: null, newest: null, brands: [], offers: [] };
}

export default function Home() {
  const { settings, categories } = useShop();
  const [initial] = useState<HomeCache>(readHomeCache);
  const [featured, setFeatured] = useState<Product[] | null>(initial.featured);
  const [popular, setPopular] = useState<Product[] | null>(initial.popular);
  const [newest, setNewest] = useState<Product[] | null>(initial.newest);
  const [brands, setBrands] = useState<Brand[]>(initial.brands);
  const [offers, setOffers] = useState<Offer[]>(initial.offers);
  const [slide, setSlide] = useState(0);
  const [selectedHeroId, setSelectedHeroId] = useState<string>('');
  const [copied, setCopied] = useState('');
  const subSectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    api.get('/shop/home').then((r) => {
      const next: HomeCache = {
        featured: r.data.featured,
        popular: r.data.popular,
        newest: r.data.newest,
        brands: r.data.brands,
        offers: r.data.offers,
      };
      setFeatured(next.featured);
      setPopular(next.popular);
      setNewest(next.newest);
      setBrands(next.brands);
      setOffers(next.offers);
      seedHomeMeta(next.offers, next.brands);
      try {
        localStorage.setItem(HOME_CACHE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
    });
  }, []);
  const banners = settings?.banners?.length ? settings.banners : [{ image: '', title: settings?.storeName || 'World of Unity', subtitle: settings?.tagline || '', link: '/search' }];
  const roots = categories.filter((c) => !c.parent);
  const heroSlidesCount = Math.max(1, roots.length || banners.length);
  useEffect(() => {
    if (selectedHeroId) return;
    const t = setInterval(() => setSlide((x) => (x + 1) % heroSlidesCount), 6000);
    return () => clearInterval(t);
  }, [heroSlidesCount, selectedHeroId]);

  const b = banners[slide % banners.length];
  const activeHeroCat = roots.find((c) => c._id === selectedHeroId) || roots[slide % Math.max(1, roots.length)] || null;
  const heroImage = activeHeroCat?.image || b.image;
  const stripItems = roots;

  const onHeroImageClick = () => {
    if (activeHeroCat) {
      setSelectedHeroId(activeHeroCat._id);
      document.getElementById(`cat-${activeHeroCat._id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      subSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const copy = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopied(code);
    setTimeout(() => setCopied(''), 1500);
  };

  return (
    <div className="bg-[#FAF3EF]">
      {/* Full-Width Main Category Hero Banner */}
      <section className="relative bg-[#F2ECE6]">
        <div className="relative w-full overflow-hidden">
          <button
            type="button"
            onClick={onHeroImageClick}
            title={activeHeroCat ? `Click to view ${activeHeroCat.name} sub-categories` : 'Explore categories'}
            className="group relative block h-[320px] w-full overflow-hidden bg-[#E7DFD7] sm:h-[420px] lg:h-[500px]"
          >
            {heroImage ? (
              <img src={imgUrl(heroImage, 1600)} alt={activeHeroCat?.name || 'Category banner'} className="h-full w-full object-cover" fetchPriority="high" decoding="async" />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-slate-400">
                <Icon name="grid" className="h-16 w-16" />
              </div>
            )}
          </button>

          {roots.length > 1 && (
            <div className="absolute right-4 top-1/2 flex -translate-y-1/2 flex-col items-center gap-2 rounded-full bg-white/85 px-1.5 py-2.5 text-[11px] font-bold text-slate-600 backdrop-blur">
              {roots.map((c, i) => (
                <button
                  key={c._id}
                  type="button"
                  onClick={() => (setSelectedHeroId(c._id), setSlide(i))}
                  className={`transition ${activeHeroCat?._id === c._id ? 'text-[#1A1816] underline underline-offset-4' : 'text-slate-400 hover:text-slate-700'}`}
                >
                  {String(i + 1).padStart(2, '0')}
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Floating Circular Sub-Category Strip */}
      <section ref={subSectionRef} id="sub-categories" className="relative z-10 mx-auto -mt-12 max-w-6xl px-4">
        <div className="rounded-2xl bg-[#C6522C] px-5 py-6 shadow-sm md:px-10">
          <div className="no-scrollbar flex items-start justify-start gap-8 overflow-x-auto pt-1.5 pb-1 sm:justify-evenly md:gap-10">
            {stripItems.map((c) => (
              <Link key={c._id} to={`/category/${c.slug}`} className="group flex w-24 shrink-0 flex-col items-center text-center sm:w-28">
                <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full bg-white ring-2 ring-white/80 transition group-hover:-translate-y-0.5 group-hover:ring-white sm:h-24 sm:w-24">
                  {c.image ? (
                    <img src={imgUrl(c.image, 360)} alt={c.name} className="h-full w-full object-cover transition duration-300 group-hover:scale-105" loading="lazy" decoding="async" />
                  ) : (
                    <Icon name="grid" className="h-7 w-7 text-[#C6522C]" />
                  )}
                </div>
                <span className="mt-2.5 text-xs font-semibold leading-tight text-white/95 group-hover:text-white sm:text-sm">{c.name}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Per-Main-Category Horizontal Auto-Play Sections */}
      {roots.map((cat, idx) => (
        <CategoryStyleRail
          key={cat._id}
          cat={cat}
          allCategories={categories}
          isFirst={idx === 0}
        />
      ))}

      {/* 2-Column Editorial Promo Pair */}
      <section className="mx-auto mt-12 grid max-w-7xl gap-4 px-4 md:grid-cols-2">
        <Link to="/search?sort=popular" className="group relative flex min-h-[210px] items-center justify-between overflow-hidden rounded-2xl bg-[#F2ECE5] p-7">
          <div className="relative z-10 max-w-xs">
            <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-500">Limited time offer</div>
            <div className="mt-2 text-2xl font-bold leading-tight text-[#1A1816] md:text-3xl">Biggest Savings, Today Only</div>
            <div className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#1A1816] px-4 py-2 text-xs font-semibold text-white transition group-hover:bg-slate-800">
              Shop The Sale →
            </div>
          </div>
          {roots[0]?.image && <img src={imgUrl(roots[0].image, 500)} alt="" className="absolute bottom-0 right-0 h-full w-44 object-cover opacity-85 transition duration-500 group-hover:scale-105" loading="lazy" decoding="async" />}
        </Link>
        <Link to="/search?sort=newest" className="group relative flex min-h-[210px] items-center justify-between overflow-hidden rounded-2xl bg-[#EFEBE4] p-7">
          <div className="relative z-10 max-w-xs">
            <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-500">New arrivals</div>
            <div className="mt-2 text-2xl font-bold leading-tight text-[#1A1816] md:text-3xl">Fresh Styles Just Landed</div>
            <div className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#1A1816] px-4 py-2 text-xs font-semibold text-white transition group-hover:bg-slate-800">
              Explore New In →
            </div>
          </div>
          {roots[1]?.image && <img src={imgUrl(roots[1].image, 500)} alt="" className="absolute bottom-0 right-0 h-full w-44 object-cover opacity-85 transition duration-500 group-hover:scale-105" loading="lazy" decoding="async" />}
        </Link>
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

      <Rail title="Featured picks" sub="Hand-picked by our team" href="/search?featured=1" items={featured} />

      {/* promo pair */}
      <section className="mx-auto mt-14 grid max-w-7xl gap-4 px-4 md:grid-cols-2">
        {roots.slice(0, 2).map((c, i) => (
          <Link key={c._id} to={`/category/${c.slug}`} className={`group relative flex min-h-[200px] items-end overflow-hidden rounded-[28px] p-7 ${i ? 'bg-violet-600' : 'bg-brand-600'} text-white`}>
            {c.image && <img src={imgUrl(c.image, 800)} alt="" className="absolute inset-0 h-full w-full object-cover opacity-30 transition duration-700 group-hover:scale-105" loading="lazy" decoding="async" />}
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
                {br.logo ? <img src={imgUrl(br.logo, 240)} alt={br.name} className="max-h-10" loading="lazy" decoding="async" /> : br.name}
              </Link>
            ))}
          </div>
        </section>
      )}

      <Rail title="New arrivals" sub="Fresh in this week" href="/search?sort=newest" items={newest} />

      <section className="mx-auto mt-16 max-w-7xl px-4">
        <div className="relative overflow-hidden rounded-[28px] bg-[#C6522C] p-8 text-white shadow-sm md:p-12">
          <div className="relative grid items-center gap-6 md:grid-cols-2">
            <div>
              <h2 className="text-3xl font-extrabold">Welcome to {settings?.storeName?.trim() || 'World of Unity'}</h2>
              <p className="mt-2 text-white/85">Create your free account for faster checkout, live order tracking, saved addresses, and your personal wishlist.</p>
            </div>
            <div className="flex flex-wrap gap-3 md:justify-end">
              <Link to="/register" className="rounded-2xl bg-white px-6 py-3 text-sm font-bold text-[#C6522C] transition hover:bg-[#FAF3EF]">
                Create free account
              </Link>
              <Link to="/search" className="rounded-2xl border border-white/50 px-6 py-3 text-sm font-bold text-white transition hover:bg-white/10">
                Start shopping
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
