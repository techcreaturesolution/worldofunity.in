import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useCart } from '../lib/cart';
import { imgUrl, inr, off } from '../lib/format';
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
    <Link
      to={`/product/${p.slug}`}
      onMouseEnter={() => {
        void import('../pages/shop/ProductPage');
      }}
      className="group relative flex animate-rise flex-col overflow-hidden rounded-2xl bg-white ring-1 ring-[#E5D7CE] transition duration-300 hover:-translate-y-1 hover:shadow-md hover:ring-[#C6522C]/70"
    >
      <div className="relative aspect-[3/4] overflow-hidden bg-[#F4EFEA]">
        {p.images?.[0] ? <img src={imgUrl(p.images[0], 600)} alt={p.name} className="h-full w-full object-cover object-top transition duration-500 group-hover:scale-105" loading="lazy" decoding="async" /> : null}
        {discount > 0 && <span className="absolute left-3 top-3 rounded-full bg-[#C6522C] px-2.5 py-0.5 text-[11px] font-bold text-white shadow-sm">−{discount}%</span>}
        <button
          onClick={toggleWish}
          aria-label="Wishlist"
          className={`absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-white/95 shadow-sm transition hover:scale-110 ${wish ? 'text-[#C6522C]' : 'text-slate-500 hover:text-[#C6522C]'}`}
        >
          <svg viewBox="0 0 24 24" fill={wish ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
            <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
          </svg>
        </button>
        {p.inStock === false ? (
          <span className="absolute inset-x-0 bottom-0 bg-white/90 py-2 text-center text-xs font-semibold text-slate-600 backdrop-blur">Out of stock</span>
        ) : (
          <button
            onClick={quickAdd}
            className="absolute inset-x-3 bottom-3 flex translate-y-14 items-center justify-center gap-2 rounded-full bg-[#1A1816]/95 py-2.5 text-xs font-semibold text-white opacity-0 shadow-md backdrop-blur transition duration-300 hover:bg-[#C6522C] group-hover:translate-y-0 group-hover:opacity-100"
          >
            <Icon name={added ? 'check' : 'bag'} className="h-3.5 w-3.5" />
            {added ? 'Added to bag' : single ? 'Add to bag' : 'Choose options'}
          </button>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-4">
        {brand && <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#C6522C]">{brand}</div>}
        <div className="line-clamp-2 text-sm font-semibold leading-snug text-slate-900 transition-colors group-hover:text-[#C6522C]">{p.name}</div>
        {p.ratingCount > 0 && (
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <span className="inline-flex items-center gap-0.5 rounded-md bg-emerald-600 px-1.5 py-0.5 text-[11px] font-bold text-white">
              {p.ratingAvg.toFixed(1)} <Icon name="star" className="h-3 w-3" />
            </span>
            <span>({p.ratingCount})</span>
          </div>
        )}
        <div className="mt-auto flex items-baseline gap-2 border-t border-slate-100 pt-2.5">
          <span className="text-base font-extrabold text-slate-900">{inr(v?.price)}</span>
          {discount > 0 && <span className="text-xs text-slate-400 line-through">{inr(v.mrp)}</span>}
          {p.variants.length > 1 && <span className="ml-auto rounded-full bg-[#FAF3EF] px-2 py-0.5 text-[10px] font-semibold text-[#C6522C]">{p.variants.length} options</span>}
        </div>
      </div>
    </Link>
  );
}
