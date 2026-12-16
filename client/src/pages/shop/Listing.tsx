import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import Icon from '../../components/Icon';
import ProductCard from '../../components/ProductCard';
import { Empty, Loading, Pager } from '../../components/ui';
import { api, errorMessage } from '../../lib/api';
import { imgUrl } from '../../lib/format';
import { useShop } from '../../lib/settings';
import { getCachedBrands, getInitialBrands, getListingCache, setListingCache, type ListingResult } from '../../lib/shopCache';
import type { Brand } from '../../lib/types';

export default function Listing() {
  const { slug } = useParams();
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const { categories } = useShop();
  const [brands, setBrands] = useState<Brand[]>(getInitialBrands);
  const query = params.toString();
  const activeSub = params.get('sub') || '';
  const requestKey = `${slug || ''}?${query}`;
  const [result, setResult] = useState<{ key: string; data: ListingResult } | null>(() => {
    const hit = getListingCache(requestKey);
    return hit ? { key: requestKey, data: hit } : null;
  });
  const [errorState, setErrorState] = useState<{ key: string; message: string } | null>(null);
  const [min, setMin] = useState(params.get('minPrice') || '');
  const [max, setMax] = useState(params.get('maxPrice') || '');
  const [filters, setFilters] = useState(false);

  useEffect(() => {
    let live = true;
    getCachedBrands()
      .then((list) => live && setBrands(list))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    const cached = getListingCache(requestKey);
    const qs = new URLSearchParams(query);
    const catSlug = qs.get('sub') || slug;
    qs.delete('sub');
    if (catSlug) qs.set('category', catSlug);
    let live = true;
    const req = cached
      ? Promise.resolve({ data: cached })
      : api.get(`/shop/products?${qs}`).then((r) => {
          setListingCache(requestKey, r.data);
          return r;
        });
    req
      .then((r) => {
        if (!live) return;
        setResult({ key: requestKey, data: r.data });
        setErrorState(null);
      })
      .catch((e) => {
        if (!live) return;
        setErrorState({ key: requestKey, message: errorMessage(e) });
      });
    return () => {
      live = false;
    };
  }, [slug, query, requestKey]);

  const data = result?.data ?? null;
  const error = errorState?.key === requestKey ? errorState.message : '';
  const fetching = result?.key !== requestKey && errorState?.key !== requestKey;

  const set = (k: string, v: string | null) => {
    const n = new URLSearchParams(params);
    if (v) n.set(k, v);
    else n.delete(k);
    if (k !== 'page') n.delete('page');
    setParams(n);
  };

  const current = slug ? categories.find((c) => c.slug === slug) : null;
  const children = current ? categories.filter((c) => c.parent === current._id) : categories.filter((c) => !c.parent);
  const parent = current?.parent ? categories.find((c) => c._id === current.parent) : null;
  const selectedBrands = (params.get('brand') || '').split(',').filter(Boolean);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <div className="mb-6 flex flex-wrap items-center gap-1.5 text-sm font-medium text-slate-500 sm:text-base">
        <Link to="/" className="hover:text-slate-900 hover:underline">
          Home
        </Link>
        {parent && (
          <>
            <span>/</span>
            <Link to={`/category/${parent.slug}`} className="hover:text-slate-900 hover:underline">
              {parent.name}
            </Link>
          </>
        )}
        {current ? (
          <>
            <span>/</span>
            <span className="font-bold text-slate-900">{current.name}</span>
          </>
        ) : (
          <>
            <span>/</span>
            <span className="font-bold text-slate-900">{params.get('q') ? `Results for "${params.get('q')}"` : 'All products'}</span>
          </>
        )}
      </div>
      {children.length > 0 && (
        <section className="mb-6">
          <div className="no-scrollbar flex items-stretch gap-3 overflow-x-auto p-1">
            {current && (
              <button
                type="button"
                onClick={() => set('sub', null)}
                className={`flex w-28 shrink-0 flex-col items-center rounded-2xl p-2.5 text-center transition sm:w-36 ${
                  !activeSub
                    ? 'bg-[#C6522C] text-white shadow-sm'
                    : 'bg-white text-slate-800 ring-1 ring-[#E5D7CE] hover:ring-[#C6522C]'
                }`}
              >
                <div className={`flex aspect-square w-full items-center justify-center rounded-xl ${!activeSub ? 'bg-white/15' : 'bg-[#FAF3EF]'}`}>
                  <Icon name="grid" className={`h-7 w-7 ${!activeSub ? 'text-white' : 'text-[#C6522C]'}`} />
                </div>
                <span className="mt-2.5 line-clamp-2 text-xs font-semibold leading-tight sm:text-sm">All {current.name}</span>
              </button>
            )}
            {children.map((c) => {
              const selected = activeSub === c.slug;
              return (
                <button
                  key={c._id}
                  type="button"
                  onClick={() => (current ? set('sub', selected ? null : c.slug) : nav(`/category/${c.slug}`))}
                  className={`group flex w-28 shrink-0 flex-col items-center rounded-2xl p-2.5 text-center transition sm:w-36 ${
                    selected
                      ? 'bg-[#C6522C] text-white shadow-sm'
                      : 'bg-white text-slate-900 ring-1 ring-[#E5D7CE] hover:ring-[#C6522C]'
                  }`}
                >
                  <div className={`aspect-square w-full overflow-hidden rounded-xl ${selected ? 'ring-1 ring-white/40' : 'bg-[#FAF3EF]'}`}>
                    {c.image ? (
                      <img src={imgUrl(c.image, 400)} alt={c.name} className="h-full w-full object-cover object-top transition duration-300 group-hover:scale-105" loading="lazy" decoding="async" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center">
                        <Icon name="grid" className={`h-7 w-7 ${selected ? 'text-white' : 'text-[#C6522C]'}`} />
                      </div>
                    )}
                  </div>
                  <span className="mt-2.5 line-clamp-2 text-xs font-semibold leading-tight sm:text-sm">{c.name}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <button className="btn-outline btn-sm md:hidden" onClick={() => setFilters(!filters)}>
            {filters ? 'Hide filters' : 'Filters'}
          </button>
          <span className="font-semibold text-slate-900">{data ? `${data.total} products` : ''}</span>
          {fetching && data && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FAF3EF] px-2.5 py-0.5 text-xs font-medium text-[#C6522C]">
              <span className="h-2 w-2 animate-pulse rounded-full bg-[#C6522C]" />
              Updating…
            </span>
          )}
          {activeSub && (
            <button className="chip border-[#C6522C] bg-[#C6522C]/10 text-[#C6522C]" onClick={() => set('sub', null)}>
              {children.find((c) => c.slug === activeSub)?.name || activeSub} ×
            </button>
          )}
          {selectedBrands.map((b) => (
            <button key={b} className="chip hover:border-[#C6522C] hover:text-[#C6522C]" onClick={() => set('brand', selectedBrands.filter((x) => x !== b).join(',') || null)}>
              {b} ×
            </button>
          ))}
          {(params.get('minPrice') || params.get('maxPrice')) && (
            <button
              className="chip hover:border-[#C6522C] hover:text-[#C6522C]"
              onClick={() => {
                const n = new URLSearchParams(params);
                n.delete('minPrice');
                n.delete('maxPrice');
                setParams(n);
                setMin('');
                setMax('');
              }}
            >
              ₹{params.get('minPrice') || 0} – ₹{params.get('maxPrice') || '∞'} ×
            </button>
          )}
          {params.get('inStock') && (
            <button className="chip hover:border-[#C6522C] hover:text-[#C6522C]" onClick={() => set('inStock', null)}>
              In stock ×
            </button>
          )}
        </div>
        <select className="input w-auto rounded-xl border-[#E5D7CE] bg-white" value={params.get('sort') || 'newest'} onChange={(e) => set('sort', e.target.value)}>
          <option value="newest">Newest</option>
          <option value="popular">Popularity</option>
          <option value="price_asc">Price: low to high</option>
          <option value="price_desc">Price: high to low</option>
          <option value="rating">Customer rating</option>
        </select>
      </div>

      <div className="grid items-start gap-6 md:grid-cols-[260px_1fr]">
        <aside className={`${filters ? 'block' : 'hidden'} h-fit space-y-5 rounded-2xl border border-[#E5D7CE] bg-white p-5 text-sm shadow-sm md:sticky md:top-28 md:block`}>
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <span className="text-sm font-bold text-slate-900">Filters</span>
            {(selectedBrands.length > 0 || params.get('minPrice') || params.get('maxPrice') || params.get('inStock')) && (
              <button
                type="button"
                onClick={() => {
                  const n = new URLSearchParams(params);
                  n.delete('brand');
                  n.delete('minPrice');
                  n.delete('maxPrice');
                  n.delete('inStock');
                  n.delete('page');
                  setParams(n);
                  setMin('');
                  setMax('');
                }}
                className="text-xs font-semibold text-[#C6522C] hover:underline"
              >
                Clear all
              </button>
            )}
          </div>

          <div>
            <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">Price range</div>
            <div className="grid grid-cols-2 gap-2">
              <div className="relative">
                <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">₹</span>
                <input className="input pl-6 text-sm" placeholder="Min" value={min} onChange={(e) => setMin(e.target.value.replace(/\D/g, ''))} />
              </div>
              <div className="relative">
                <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">₹</span>
                <input className="input pl-6 text-sm" placeholder="Max" value={max} onChange={(e) => setMax(e.target.value.replace(/\D/g, ''))} />
              </div>
            </div>
            <button
              type="button"
              className="mt-2.5 w-full rounded-xl bg-[#C6522C] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#b04623]"
              onClick={() => {
                const n = new URLSearchParams(params);
                if (min) n.set('minPrice', min);
                else n.delete('minPrice');
                if (max) n.set('maxPrice', max);
                else n.delete('maxPrice');
                n.delete('page');
                setParams(n);
              }}
            >
              Apply price
            </button>
          </div>

          {brands.length > 0 && (
            <div className="border-t border-slate-100 pt-4">
              <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">Brand</div>
              <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
                {brands.map((b) => (
                  <label key={b._id} className="flex cursor-pointer items-center gap-2.5 rounded-lg py-1 text-slate-700 hover:text-slate-950">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-[#C6522C]"
                      checked={selectedBrands.includes(b.slug)}
                      onChange={(e) => set('brand', (e.target.checked ? [...selectedBrands, b.slug] : selectedBrands.filter((x) => x !== b.slug)).join(',') || null)}
                    />
                    <span>{b.name}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          <div className="border-t border-slate-100 pt-4">
            <label className="flex cursor-pointer items-center justify-between text-slate-700 hover:text-slate-950">
              <span className="font-medium">In stock only</span>
              <input
                type="checkbox"
                className="h-4 w-4 accent-[#C6522C]"
                checked={Boolean(params.get('inStock'))}
                onChange={(e) => set('inStock', e.target.checked ? '1' : null)}
              />
            </label>
          </div>
        </aside>
        <section>
          {error ? (
            <Empty>{error}</Empty>
          ) : !data || (fetching && data.items.length === 0) ? (
            <Loading />
          ) : data.items.length === 0 ? (
            <Empty>No products match your filters.</Empty>
          ) : (
            <>
              <div className={`grid grid-cols-2 gap-4 transition-opacity duration-200 lg:grid-cols-3 xl:grid-cols-4 ${fetching ? 'pointer-events-none opacity-60' : 'opacity-100'}`}>
                {data.items.map((p) => (
                  <ProductCard key={p._id} p={p} />
                ))}
              </div>
              <Pager page={data.page} pages={data.pages} onPage={(p) => set('page', String(p))} />
            </>
          )}
        </section>
      </div>
    </div>
  );
}
