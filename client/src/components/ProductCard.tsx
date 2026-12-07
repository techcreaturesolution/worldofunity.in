import { Link } from 'react-router-dom';
import { inr, off } from '../lib/format';
import type { Product } from '../lib/types';
import { Stars } from './ui';

export default function ProductCard({ p }: { p: Pick<Product, 'name' | 'slug' | 'images' | 'variants' | 'ratingAvg' | 'ratingCount'> & { inStock?: boolean } }) {
  const v = [...p.variants].sort((a, b) => a.price - b.price)[0];
  const discount = v ? off(v.mrp, v.price) : 0;
  return (
    <Link to={`/product/${p.slug}`} className="card group flex flex-col overflow-hidden transition hover:shadow-md">
      <div className="relative aspect-square overflow-hidden bg-slate-100">
        {p.images?.[0] ? <img src={p.images[0]} alt={p.name} className="h-full w-full object-cover transition group-hover:scale-105" loading="lazy" /> : null}
        {discount > 0 && <span className="absolute left-2 top-2 rounded bg-green-600 px-1.5 py-0.5 text-xs font-bold text-white">{discount}% OFF</span>}
        {p.inStock === false && <span className="absolute inset-x-0 bottom-0 bg-slate-900/70 py-1 text-center text-xs font-semibold text-white">Out of stock</span>}
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3">
        <div className="line-clamp-2 text-sm font-medium text-slate-800">{p.name}</div>
        {p.ratingCount > 0 && <Stars value={p.ratingAvg} count={p.ratingCount} />}
        <div className="mt-auto flex items-baseline gap-2">
          <span className="font-bold text-slate-900">{inr(v?.price)}</span>
          {discount > 0 && <span className="text-xs text-slate-400 line-through">{inr(v.mrp)}</span>}
        </div>
      </div>
    </Link>
  );
}
