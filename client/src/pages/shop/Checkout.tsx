import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Alert, Field, Loading } from '../../components/ui';
import { api, errorMessage } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useCart } from '../../lib/cart';
import { INDIAN_STATES, inr } from '../../lib/format';
import { payOrder } from '../../lib/payOrder';
import { useShop } from '../../lib/settings';
import type { Address, Order, Quote } from '../../lib/types';

const blank: Address = { name: '', phone: '', line1: '', line2: '', landmark: '', city: '', state: 'Gujarat', pincode: '' };

export default function Checkout() {
  const { user, loading } = useAuth();
  const { items, clear } = useCart();
  const { settings } = useShop();
  const nav = useNavigate();
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [addressId, setAddressId] = useState('');
  const [form, setForm] = useState<Address>(blank);
  const [save, setSave] = useState(true);
  const [coupon, setCoupon] = useState('');
  const [applied, setApplied] = useState('');
  const [methodChoice, setMethod] = useState<'razorpay' | 'cod'>('razorpay');
  const method = settings && !settings.razorpay.enabled ? 'cod' : methodChoice;
  const [quote, setQuote] = useState<Quote | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');

  useEffect(() => {
    if (user?.kind !== 'customer') return;
    api.get('/account/profile').then((r) => {
      setAddresses(r.data.addresses);
      const def = r.data.addresses.find((a: Address) => a.isDefault) || r.data.addresses[0];
      if (def) setAddressId(def._id);
    });
  }, [user]);

  const state = addressId ? addresses.find((a) => a._id === addressId)?.state : form.state;
  const refresh = useCallback(() => {
    if (!items.length) return;
    api
      .post('/shop/cart/quote', { items: items.map((i) => ({ sku: i.sku, qty: i.qty })), couponCode: applied || undefined, shipState: state, paymentMethod: method })
      .then((r) => setQuote(r.data.quote))
      .catch((e) => setError(errorMessage(e)));
  }, [items, applied, state, method]);
  useEffect(refresh, [refresh]);

  if (loading) return <Loading />;
  if (!user) return <Navigate to="/login?next=/checkout" replace />;
  if (user.kind !== 'customer') return <div className="mx-auto max-w-xl p-8"><Alert kind="warn">Staff accounts cannot place online orders. Sign in with a customer account.</Alert></div>;
  if (!items.length) return <Navigate to="/cart" replace />;

  const place = async () => {
    setError('');
    setBusy(true);
    try {
      const body = { items: items.map((i) => ({ sku: i.sku, qty: i.qty })), paymentMethod: method, couponCode: applied || undefined, note, ...(addressId ? { addressId } : { address: form, saveAddress: save }) };
      const r = await api.post('/orders', body);
      const order: Order = r.data.order;
      clear();
      if (method === 'razorpay') {
        try {
          await payOrder(order._id, r.data.razorpay, order.number);
        } catch (e) {
          nav(`/account/orders/${order._id}?payment=failed&reason=${encodeURIComponent((e as Error).message)}`);
          return;
        }
      }
      nav(`/account/orders/${order._id}?placed=1`);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const f = (k: keyof Address) => ({ value: (form[k] as string) || '', onChange: (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value }) });

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <h1 className="mb-4 text-2xl font-bold">Checkout</h1>
      <div className="grid gap-6 md:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <section className="card p-5">
            <h2 className="mb-3 font-bold">1. Delivery address</h2>
            <div className="space-y-2">
              {addresses.map((a) => (
                <label key={a._id} className={`flex cursor-pointer gap-3 rounded-lg border p-3 text-sm ${addressId === a._id ? 'border-brand-500 bg-brand-50' : 'border-slate-200'}`}>
                  <input type="radio" checked={addressId === a._id} onChange={() => setAddressId(a._id!)} />
                  <span>
                    <b>{a.name}</b> · {a.phone}
                    <br />
                    {[a.line1, a.line2, a.landmark].filter(Boolean).join(', ')}, {a.city}, {a.state} - {a.pincode}
                  </span>
                </label>
              ))}
              <label className={`flex cursor-pointer gap-3 rounded-lg border p-3 text-sm ${!addressId ? 'border-brand-500 bg-brand-50' : 'border-slate-200'}`}>
                <input type="radio" checked={!addressId} onChange={() => setAddressId('')} /> Deliver to a new address
              </label>
            </div>
            {!addressId && (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <Field label="Full name">
                  <input className="input" {...f('name')} />
                </Field>
                <Field label="Mobile">
                  <input className="input" maxLength={10} {...f('phone')} />
                </Field>
                <Field label="Address line 1" className="sm:col-span-2">
                  <input className="input" {...f('line1')} />
                </Field>
                <Field label="Address line 2">
                  <input className="input" {...f('line2')} />
                </Field>
                <Field label="Landmark">
                  <input className="input" {...f('landmark')} />
                </Field>
                <Field label="City">
                  <input className="input" {...f('city')} />
                </Field>
                <Field label="State">
                  <select className="input" {...f('state')}>
                    {INDIAN_STATES.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Pincode">
                  <input className="input" maxLength={6} {...f('pincode')} />
                </Field>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={save} onChange={(e) => setSave(e.target.checked)} /> Save this address
                </label>
              </div>
            )}
          </section>

          <section className="card p-5">
            <h2 className="mb-3 font-bold">2. Payment method</h2>
            <div className="space-y-2 text-sm">
              {settings?.razorpay.enabled && (
                <label className={`flex cursor-pointer gap-3 rounded-lg border p-3 ${method === 'razorpay' ? 'border-brand-500 bg-brand-50' : 'border-slate-200'}`}>
                  <input type="radio" checked={method === 'razorpay'} onChange={() => setMethod('razorpay')} />
                  <span>
                    <b>Pay online</b> — UPI, cards, net banking, wallets (Razorpay){settings.razorpay.demo && <span className="ml-2 rounded bg-amber-100 px-1.5 text-xs text-amber-800">demo</span>}
                  </span>
                </label>
              )}
              <label className={`flex gap-3 rounded-lg border p-3 ${quote && !quote.codAvailable ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'} ${method === 'cod' ? 'border-brand-500 bg-brand-50' : 'border-slate-200'}`}>
                <input type="radio" disabled={Boolean(quote && !quote.codAvailable)} checked={method === 'cod'} onChange={() => setMethod('cod')} />
                <span>
                  <b>Cash on Delivery</b>
                  {settings?.cod.charge ? ` (+${inr(settings.cod.charge)} COD charge)` : ''}
                  {quote && !quote.codAvailable && <span className="block text-xs text-red-600">{quote.codReason}</span>}
                </span>
              </label>
            </div>
            <Field label="Order note (optional)" className="mt-4">
              <input className="input" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />
            </Field>
          </section>
        </div>

        <aside className="card h-fit p-5 text-sm">
          <h2 className="mb-3 font-bold">Order summary</h2>
          {quote?.lines.map((l) => (
            <div key={l.sku} className="flex justify-between gap-2 py-1">
              <span>
                {l.qty} × {l.name}
                {l.variant && <span className="block text-xs text-slate-500">{l.variant}</span>}
              </span>
              <span>{inr(l.price * l.qty)}</span>
            </div>
          ))}
          <div className="mt-3 flex gap-2">
            <input className="input" placeholder="Coupon code" value={coupon} onChange={(e) => setCoupon(e.target.value.toUpperCase())} />
            {applied ? (
              <button className="btn-outline" onClick={() => (setApplied(''), setCoupon(''))}>
                Remove
              </button>
            ) : (
              <button className="btn-outline" onClick={() => setApplied(coupon)} disabled={!coupon}>
                Apply
              </button>
            )}
          </div>
          {applied && quote?.couponMessage && <div className={`mt-1 text-xs ${quote.couponCode ? 'text-green-700' : 'text-red-600'}`}>{quote.couponMessage}</div>}
          {quote && (
            <div className="mt-4 space-y-1 border-t pt-3">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>{inr(quote.subtotal)}</span>
              </div>
              {quote.discount > 0 && (
                <div className="flex justify-between text-green-700">
                  <span>Coupon ({quote.couponCode})</span>
                  <span>− {inr(quote.discount)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Shipping</span>
                <span>{quote.shippingCharge ? inr(quote.shippingCharge) : 'FREE'}</span>
              </div>
              {quote.codCharge > 0 && (
                <div className="flex justify-between">
                  <span>COD charge</span>
                  <span>{inr(quote.codCharge)}</span>
                </div>
              )}
              <div className="flex justify-between text-xs text-slate-500">
                <span>GST included ({quote.interState ? 'IGST' : 'CGST + SGST'})</span>
                <span>{inr(quote.taxTotal)}</span>
              </div>
              <div className="flex justify-between border-t pt-2 text-base font-bold">
                <span>Total</span>
                <span>{inr(quote.total)}</span>
              </div>
            </div>
          )}
          {error && (
            <div className="mt-3">
              <Alert>{error}</Alert>
            </div>
          )}
          <button className="btn-primary mt-4 w-full" disabled={busy || !quote} onClick={place}>
            {busy ? 'Placing order…' : method === 'cod' ? 'Place order' : `Pay ${quote ? inr(quote.total) : ''}`}
          </button>
          <Link to="/cart" className="mt-2 block text-center text-xs text-slate-500 hover:underline">
            Back to cart
          </Link>
        </aside>
      </div>
    </div>
  );
}
