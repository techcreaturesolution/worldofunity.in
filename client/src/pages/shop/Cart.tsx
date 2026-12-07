import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Alert, Empty } from '../../components/ui';
import { api, errorMessage } from '../../lib/api';
import { useCart } from '../../lib/cart';
import { inr } from '../../lib/format';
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

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <h1 className="mb-4 text-2xl font-bold">Shopping cart</h1>
      {error && <Alert>{error}</Alert>}
      <div className="grid gap-6 md:grid-cols-[1fr_320px]">
        <div className="card divide-y divide-slate-100">
          {items.map((i) => {
            const line = quote?.lines.find((l) => l.sku === i.sku);
            return (
              <div key={i.sku} className="flex gap-4 p-4">
                <Link to={`/product/${i.slug}`} className="h-20 w-20 shrink-0 overflow-hidden rounded bg-slate-100">
                  {i.image && <img src={i.image} alt="" className="h-full w-full object-cover" />}
                </Link>
                <div className="flex-1">
                  <Link to={`/product/${i.slug}`} className="font-medium hover:text-brand-700">
                    {i.name}
                  </Link>
                  {i.variant && <div className="text-xs text-slate-500">{i.variant}</div>}
                  <div className="mt-1 text-sm">
                    <b>{inr(line?.price ?? i.price)}</b> {i.mrp > i.price && <span className="text-xs text-slate-400 line-through">{inr(i.mrp)}</span>}
                  </div>
                  {line && (line.available ?? 0) < i.qty && <div className="text-xs text-red-600">{line.available ? `Only ${line.available} available` : 'Out of stock'}</div>}
                  <div className="mt-2 flex items-center gap-2">
                    <button className="btn-outline btn-sm" onClick={() => setQty(i.sku, i.qty - 1)}>
                      −
                    </button>
                    <span className="w-6 text-center text-sm">{i.qty}</span>
                    <button className="btn-outline btn-sm" onClick={() => setQty(i.sku, i.qty + 1)}>
                      +
                    </button>
                    <button className="ml-4 text-xs text-red-600 hover:underline" onClick={() => remove(i.sku)}>
                      Remove
                    </button>
                  </div>
                </div>
                <div className="text-right font-semibold">{inr(line?.total ?? i.price * i.qty)}</div>
              </div>
            );
          })}
        </div>
        <div className="card h-fit p-4 text-sm">
          <div className="mb-3 text-base font-bold">Price details</div>
          {quote && (
            <div className="space-y-2">
              <div className="flex justify-between">
                <span>MRP total</span>
                <span>{inr(quote.mrpTotal)}</span>
              </div>
              {quote.mrpTotal > quote.subtotal && (
                <div className="flex justify-between text-green-700">
                  <span>Discount on MRP</span>
                  <span>− {inr(quote.mrpTotal - quote.subtotal)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Shipping</span>
                <span>{quote.shippingCharge ? inr(quote.shippingCharge) : 'FREE'}</span>
              </div>
              <div className="flex justify-between border-t pt-2 text-base font-bold">
                <span>Total</span>
                <span>{inr(quote.total)}</span>
              </div>
              <div className="text-xs text-slate-500">Apply coupons at checkout. GST included.</div>
            </div>
          )}
          <button className="btn-primary mt-4 w-full" disabled={!quote || short.length > 0} onClick={() => nav('/checkout')}>
            Checkout
          </button>
        </div>
      </div>
    </div>
  );
}
