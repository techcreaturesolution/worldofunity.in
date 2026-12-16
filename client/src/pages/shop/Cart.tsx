import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Alert, Empty } from '../../components/ui';
import { api, errorMessage } from '../../lib/api';
import { useCart } from '../../lib/cart';
import { imgUrl, inr } from '../../lib/format';
import type { Quote } from '../../lib/types';

export default function Cart() {
  const { items, setQty, remove } = useCart();
  const nav = useNavigate();
  const [quote, setQuote] = useState<Quote | null>(null);
  const [error, setError] = useState('');
  const key = items.map((i) => `${i.sku}:${i.qty}`).join(',');

  useEffect(() => {
    if (!items.length) return;
    api
      .post('/shop/cart/quote', { items: items.map((i) => ({ sku: i.sku, qty: i.qty })) })
      .then((r) => (setQuote(r.data.quote), setError('')))
      .catch((e) => setError(errorMessage(e)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  if (!items.length)
    return (
      <Empty>
        <div className="text-lg font-semibold">Your cart is empty</div>
        <Link to="/" className="btn-primary mt-4">
          Continue shopping
        </Link>
      </Empty>
    );

  const short = quote?.lines.filter((l) => (l.available ?? 0) < l.qty) || [];

  const totalQty = items.reduce((s, i) => s + i.qty, 0);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">Your cart</h1>
          <span className="rounded-full border border-[#E5D7CE] bg-white px-3 py-0.5 text-xs font-semibold text-[#C6522C]">
            {totalQty} {totalQty === 1 ? 'item' : 'items'}
          </span>
        </div>
        <Link to="/search" className="text-xs font-semibold text-[#C6522C] hover:underline">
          ← Continue shopping
        </Link>
      </div>

      {error && <Alert>{error}</Alert>}

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-[#E5D7CE] bg-white shadow-sm">
          {items.map((i) => {
            const line = quote?.lines.find((l) => l.sku === i.sku);
            return (
              <div key={i.sku} className="flex gap-4 p-5">
                <Link to={`/product/${i.slug}`} className="h-24 w-24 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                  {i.image && <img src={imgUrl(i.image, 240)} alt={i.name} className="h-full w-full object-cover" loading="lazy" decoding="async" />}
                </Link>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <Link to={`/product/${i.slug}`} className="text-base font-bold text-slate-900 hover:text-[#C6522C]">
                        {i.name}
                      </Link>
                      {i.variant && <div className="mt-0.5 text-xs text-slate-500">{i.variant}</div>}
                    </div>
                    <div className="text-base font-extrabold text-slate-900">{inr(line?.total ?? i.price * i.qty)}</div>
                  </div>

                  <div className="mt-1.5 flex items-baseline gap-2 text-sm">
                    <span className="font-semibold text-slate-800">{inr(line?.price ?? i.price)}</span>
                    {i.mrp > i.price && <span className="text-xs text-slate-400 line-through">{inr(i.mrp)}</span>}
                  </div>
                  {line && (line.available ?? 0) < i.qty && (
                    <div className="mt-1 text-xs font-semibold text-red-600">{line.available ? `Only ${line.available} available` : 'Out of stock'}</div>
                  )}

                  <div className="mt-3 flex items-center gap-4">
                    <div className="inline-flex items-center rounded-xl border border-[#E5D7CE] bg-[#FAF3EF]/60 p-0.5">
                      <button
                        type="button"
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-sm font-bold text-slate-700 transition hover:bg-white"
                        onClick={() => setQty(i.sku, i.qty - 1)}
                      >
                        −
                      </button>
                      <span className="w-8 text-center text-sm font-semibold text-slate-900">{i.qty}</span>
                      <button
                        type="button"
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-sm font-bold text-slate-700 transition hover:bg-white"
                        onClick={() => setQty(i.sku, i.qty + 1)}
                      >
                        +
                      </button>
                    </div>
                    <button type="button" className="text-xs font-semibold text-red-600 hover:underline" onClick={() => remove(i.sku)}>
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="h-fit rounded-2xl border border-[#E5D7CE] bg-white p-5 text-sm shadow-sm md:sticky md:top-24">
          <div className="mb-4 border-b border-slate-100 pb-3 text-base font-extrabold text-slate-900">Price details</div>
          {quote && (
            <div className="space-y-2.5 text-slate-600">
              <div className="flex justify-between">
                <span>MRP total</span>
                <span className="font-medium text-slate-900">{inr(quote.mrpTotal)}</span>
              </div>
              {quote.mrpTotal > quote.subtotal && (
                <div className="flex justify-between font-medium text-emerald-700">
                  <span>Discount on MRP</span>
                  <span>− {inr(quote.mrpTotal - quote.subtotal)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Shipping</span>
                <span className="font-medium text-emerald-700">{quote.shippingCharge ? inr(quote.shippingCharge) : 'FREE'}</span>
              </div>
              <div className="mt-2 flex items-center justify-between rounded-xl bg-[#FAF3EF] px-3.5 py-3 text-base font-extrabold text-slate-900">
                <span>Total</span>
                <span className="text-[#C6522C]">{inr(quote.total)}</span>
              </div>
              <div className="pt-1 text-xs text-slate-500">Apply coupons at checkout. GST included.</div>
            </div>
          )}
          <button
            type="button"
            className="btn-primary mt-4 w-full rounded-xl py-3.5 text-sm font-bold shadow-sm"
            disabled={!quote || short.length > 0}
            onClick={() => nav('/checkout')}
          >
            Proceed to checkout
          </button>
        </div>
      </div>
    </div>
  );
}
