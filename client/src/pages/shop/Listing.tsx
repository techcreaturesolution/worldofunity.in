import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import ProductCard from '../../components/ProductCard';
import { Empty, Loading, Pager } from '../../components/ui';
import { api, errorMessage } from '../../lib/api';
import { useShop } from '../../lib/settings';
import type { Brand, Category, Product } from '../../lib/types';

interface Result {
  category: Category | null;
  items: Product[];
  total: number;
  page: number;
  pages: number;
  priceRange: { min: number; max: number };
}

export default function Listing() {
  const { slug } = useParams();
  const [params, setParams] = useSearchParams();
  const { categories } = useShop();
  const [brands, setBrands] = useState<Brand[]>([]);
  const [data, setData] = useState<Result | null>(null);
  const [error, setError] = useState('');
  const [min, setMin] = useState(params.get('minPrice') || '');
  const [max, setMax] = useState(params.get('maxPrice') || '');
  const [filters, setFilters] = useState(false);

  useEffect(() => {
    api.get('/shop/brands').then((r) => setBrands(r.data.brands));
  }, []);

  const query = params.toString();
  useEffect(() => {
    const qs = new URLSearchParams(query);
    if (slug) qs.set('category', slug);
    let live = true;
    api
      .get(`/shop/products?${qs}`)
      .then((r) => live && (setData(r.data), setError('')))
      .catch((e) => live && setError(errorMessage(e)));
    return () => {
      live = false;
    };
  }, [slug, query]);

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
  const title = current?.name || (params.get('q') ? `Results for "${params.get('q')}"` : 'All products');

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <div className="mb-1 text-xs font-medium text-slate-400">
        <Link to="/" className="hover:underline">
          Home
        </Link>
        {parent && (
          <>
            {' / '}
            <Link to={`/category/${parent.slug}`} className="hover:underline">
              {parent.name}
            </Link>
          </>
        )}
        {current && ` / ${current.name}`}
      </div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3 rounded-[28px] bg-white p-6 ring-1 ring-slate-200/70">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-night-900">{title}</h1>
          {current?.description && <p className="mt-1 max-w-2xl text-sm text-slate-500">{current.description}</p>}
        </div>
        {children.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {children.map((c) => (
              <Link key={c._id} to={`/category/${c.slug}`} className="chip hover:border-brand-500 hover:text-brand-700">
                {c.name}
              </Link>
            ))}
          </div>
        )}
      </div>
      <button className="btn-outline mb-4 md:hidden" onClick={() => setFilters(!filters)}>
        {filters ? 'Hide filters' : 'Filters'}
      </button>
      <div className="grid gap-6 md:grid-cols-[240px_1fr]">
        <aside className={`${filters ? 'block' : 'hidden'} h-fit space-y-6 rounded-2xl bg-white p-5 text-sm ring-1 ring-slate-200/70 md:sticky md:top-36 md:block`}>
          {children.length > 0 && (
            <div>
              <div className="label">Categories</div>
              {children.map((c) => (
                <Link key={c._id} to={`/category/${c.slug}`} className="block py-0.5 hover:text-brand-700">
                  {c.name}
                </Link>
              ))}
            </div>
          )}
          <div>
            <div className="label">Price</div>
            <div className="flex gap-2">
              <input className="input" placeholder="Min" value={min} onChange={(e) => setMin(e.target.value.replace(/\D/g, ''))} />
              <input className="input" placeholder="Max" value={max} onChange={(e) => setMax(e.target.value.replace(/\D/g, ''))} />
            </div>
            <button
              className="btn-outline btn-sm mt-2"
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
              Apply
            </button>
          </div>
          {brands.length > 0 && (
            <div>
              <div className="label">Brand</div>
              {brands.map((b) => (
                <label key={b._id} className="flex items-center gap-2 py-0.5">
                  <input
                    type="checkbox"
                    checked={selectedBrands.includes(b.slug)}
                    onChange={(e) => set('brand', (e.target.checked ? [...selectedBrands, b.slug] : selectedBrands.filter((x) => x !== b.slug)).join(',') || null)}
                  />
                  {b.name}
                </label>
              ))}
            </div>
          )}
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={Boolean(params.get('inStock'))} onChange={(e) => set('inStock', e.target.checked ? '1' : null)} />
            In stock only
          </label>
        </aside>
        <section>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-night-900">{data ? `${data.total} products` : ''}</span>
              {selectedBrands.map((b) => (
                <button key={b} className="chip" onClick={() => set('brand', selectedBrands.filter((x) => x !== b).join(',') || null)}>
                  {b} ×
                </button>
              ))}
              {(params.get('minPrice') || params.get('maxPrice')) && (
                <button className="chip" onClick={() => { const n = new URLSearchParams(params); n.delete('minPrice'); n.delete('maxPrice'); setParams(n); setMin(''); setMax(''); }}>
                  ₹{params.get('minPrice') || 0} – ₹{params.get('maxPrice') || '∞'} ×
                </button>
              )}
              {params.get('inStock') && (
                <button className="chip" onClick={() => set('inStock', null)}>
                  In stock ×
                </button>
              )}
            </div>
            <select className="input w-auto" value={params.get('sort') || 'newest'} onChange={(e) => set('sort', e.target.value)}>
              <option value="newest">Newest</option>
              <option value="popular">Popularity</option>
              <option value="price_asc">Price: low to high</option>
              <option value="price_desc">Price: high to low</option>
              <option value="rating">Customer rating</option>
            </select>
          </div>
          {error ? (
            <Empty>{error}</Empty>
          ) : !data ? (
            <Loading />
          ) : data.items.length === 0 ? (
            <Empty>No products match your filters.</Empty>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-4">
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
