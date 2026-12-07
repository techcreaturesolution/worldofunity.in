import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useCart } from '../lib/cart';
import { inr, off } from '../lib/format';
import type { Product } from '../lib/types';
import Icon from './Icon';

type CardProduct = Pick<Product, 'name' | 'slug' | 'images' | 'variants' | 'ratingAvg' | 'ratingCount'> & { _id?: string; inStock?: boolean; brand?: Product['brand']; optionNames?: string[] };

export default function ProductCard({ p }: { p: CardProduct }) {
  const v = [...p.variants].sort((a, b) => a.price - b.price)[0];
  const discount = v ? off(v.mrp, v.price) : 0;
  const { user } = useAuth();
  const cart = useCart();
  const nav = useNavigate();
  const [wish, setWish] = useState(false);
  const [added, setAdded] = useState(false);
  const single = p.variants.length === 1 && !(p.optionNames || []).length;
  const brand = p.brand && typeof p.brand === 'object' ? p.brand.name : '';

  const toggleWish = async (e: React.MouseEvent) => {
    e.preventDefault();
    if (user?.kind !== 'customer' || !p._id) return nav(`/login?next=/product/${p.slug}`);
    const r = await api.post(`/account/wishlist/${p._id}`);
    setWish(r.data.inWishlist);
  };
  const quickAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    if (!single) return nav(`/product/${p.slug}`);
    cart.add({ sku: v.sku, qty: 1, name: p.name, slug: p.slug, image: p.images[0] || '', variant: '', price: v.price, mrp: v.mrp });
    setAdded(true);
    setTimeout(() => setAdded(false), 1500);
  };

  return (
    <Link to={`/product/${p.slug}`} className="group relative flex animate-rise flex-col overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200/70 transition duration-300 hover:-translate-y-1 hover:shadow-soft hover:ring-slate-300">
      <div className="relative aspect-[4/5] overflow-hidden bg-slate-100">
        {p.images?.[0] ? <img src={p.images[0]} alt={p.name} className="h-full w-full object-cover transition duration-500 group-hover:scale-105" loading="lazy" /> : null}
        {discount > 0 && <span className="absolute left-3 top-3 rounded-full bg-night-900/90 px-2.5 py-1 text-[11px] font-bold text-white">−{discount}%</span>}
        <button onClick={toggleWish} aria-label="Wishlist" className={`absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 shadow transition hover:scale-110 ${wish ? 'text-rose-500' : 'text-slate-400 hover:text-rose-500'}`}>
          <Icon name="heart" className="h-4 w-4" />
        </button>
        {p.inStock === false ? (
          <span className="absolute inset-x-0 bottom-0 bg-white/85 py-2 text-center text-xs font-semibold text-slate-600 backdrop-blur">Out of stock</span>
        ) : (
          <button onClick={quickAdd} className="absolute inset-x-3 bottom-3 flex translate-y-14 items-center justify-center gap-2 rounded-xl bg-night-900 py-2.5 text-xs font-bold text-white opacity-0 transition duration-300 group-hover:translate-y-0 group-hover:opacity-100">
            <Icon name={added ? 'check' : 'cart'} className="h-4 w-4" />
            {added ? 'Added' : single ? 'Add to cart' : 'Choose options'}
          </button>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3.5">
        {brand && <div className="text-[11px] font-bold uppercase tracking-wider text-brand-600">{brand}</div>}
        <div className="line-clamp-2 text-sm font-semibold leading-snug text-night-900">{p.name}</div>
        {p.ratingCount > 0 && (
          <div className="flex items-center gap-1 text-xs text-slate-500">
            <span className="inline-flex items-center gap-0.5 rounded bg-green-600 px-1.5 py-0.5 font-bold text-white">
              {p.ratingAvg.toFixed(1)} <Icon name="star" className="h-3 w-3" />
            </span>
            ({p.ratingCount})
          </div>
        )}
        <div className="mt-auto flex items-baseline gap-2 pt-1">
          <span className="text-base font-extrabold text-night-900">{inr(v?.price)}</span>
          {discount > 0 && <span className="text-xs text-slate-400 line-through">{inr(v.mrp)}</span>}
          {p.variants.length > 1 && <span className="ml-auto text-[11px] text-slate-400">{p.variants.length} options</span>}
        </div>
      </div>
    </Link>
  );
}
