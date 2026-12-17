import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Alert, Field, Loading } from '../../components/ui';
import { api, errorMessage } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useCart } from '../../lib/cart';
import { INDIAN_STATES, inr } from '../../lib/format';
import { payOrder } from '../../lib/payOrder';
import { useShop } from '../../lib/settings';
import type { Address, Order, Quote } from '../../lib/types';
import { cleanAddress, digitsOnly, validateAddress } from '../../lib/validate';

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
  const method = 'razorpay' as const;
  const [quote, setQuote] = useState<Quote | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const placingRef = useRef(false);
  const [savingAddr, setSavingAddr] = useState(false);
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
    if (placingRef.current || busy || !quote) return;
    if (!addressId) {
      const addrErr = validateAddress(form);
      if (addrErr) {
        setError(addrErr);
        return;
      }
    }
    placingRef.current = true;
    setError('');
    setBusy(true);
    try {
      const body = { items: items.map((i) => ({ sku: i.sku, qty: i.qty })), paymentMethod: method, couponCode: applied || undefined, note: note.trim(), ...(addressId ? { addressId } : { address: cleanAddress(form), saveAddress: save }) };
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
      placingRef.current = false;
      setBusy(false);
    }
  };

  const f = (k: keyof Address) => ({ value: (form[k] as string) || '', onChange: (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value }) });

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="mb-6 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">Checkout</h1>
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          {/* 1. Delivery Address */}
          <section className="rounded-2xl border border-[#E5D7CE] bg-white p-6 shadow-sm">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
              <div className="flex items-center gap-2.5">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#C6522C] text-xs font-bold text-white">1</span>
                <h2 className="text-base font-extrabold text-slate-900">Delivery address</h2>
              </div>
              {addresses.length > 0 && (
                <button
                  type="button"
                  onClick={() => setAddressId(addressId ? '' : addresses[0]._id || '')}
                  className="text-xs font-semibold text-[#C6522C] hover:underline"
                >
                  {addressId ? '+ Add new address' : 'Use saved address'}
                </button>
              )}
            </div>

            {addresses.length > 0 && (
              <div className="grid gap-3 sm:grid-cols-2">
                {addresses.map((a) => {
                  const selected = addressId === a._id;
                  return (
                    <button
                      key={a._id}
                      type="button"
                      onClick={() => setAddressId(a._id!)}
                      className={`flex flex-col justify-between rounded-xl border p-4 text-left text-sm transition ${
                        selected
                          ? 'border-[#C6522C] bg-[#FAF3EF]/70 ring-1 ring-[#C6522C]/30'
                          : 'border-[#E5D7CE] bg-white hover:border-[#C6522C]/50'
                      }`}
                    >
                      <div className="flex w-full items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900">{a.name}</span>
                          {a.label && (
                            <span className="rounded-full border border-[#E5D7CE] bg-white px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-600">
                              {a.label}
                            </span>
                          )}
                        </div>
                        <span
                          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[11px] font-bold ${
                            selected ? 'border-[#C6522C] bg-[#C6522C] text-white' : 'border-slate-300 bg-white text-transparent'
                          }`}
                        >
                          ✓
                        </span>
                      </div>
                      <div className="mt-1 text-xs font-medium text-slate-500">{a.phone}</div>
                      <div className="mt-2 text-xs leading-relaxed text-slate-600">
                        {[a.line1, a.line2, a.landmark].filter(Boolean).join(', ')}
                        <br />
                        <span className="font-medium text-slate-800">
                          {a.city}, {a.state} - {a.pincode}
                        </span>
                      </div>
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => setAddressId('')}
                  className={`flex min-h-[112px] flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed p-4 text-center text-sm transition ${
                    !addressId
                      ? 'border-[#C6522C] bg-[#FAF3EF]/70 text-[#C6522C]'
                      : 'border-[#D8C7BC] bg-slate-50/50 text-slate-600 hover:border-[#C6522C] hover:text-[#C6522C]'
                  }`}
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-lg font-bold shadow-sm ring-1 ring-[#E5D7CE]">
                    +
                  </span>
                  <span className="text-xs font-bold">Deliver to a new address</span>
                </button>
              </div>
            )}

            {!addressId && (
              <div className={`${addresses.length > 0 ? 'mt-5 border-t border-slate-100 pt-5' : ''} grid gap-3.5 sm:grid-cols-2`}>
                <Field label="Full name">
                  <input className="input" placeholder="Recipient full name" minLength={2} maxLength={80} {...f('name')} />
                </Field>
                <Field label="Mobile">
                  <input
                    className="input"
                    placeholder="10-digit mobile number"
                    inputMode="numeric"
                    maxLength={10}
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: digitsOnly(e.target.value, 10) })}
                  />
                </Field>
                <Field label="Address line 1" className="sm:col-span-2">
                  <input className="input" placeholder="House / Flat no., Building, Street" minLength={3} maxLength={200} {...f('line1')} />
                </Field>
                <Field label="Address line 2">
                  <input className="input" placeholder="Area, Colony (optional)" maxLength={200} {...f('line2')} />
                </Field>
                <Field label="Landmark">
                  <input className="input" placeholder="Near school, temple, etc." maxLength={100} {...f('landmark')} />
                </Field>
                <Field label="City">
                  <input className="input" placeholder="City" minLength={2} maxLength={80} {...f('city')} />
                </Field>
                <Field label="State">
                  <select className="input" {...f('state')}>
                    {INDIAN_STATES.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Pincode">
                  <input
                    className="input"
                    placeholder="6-digit pincode"
                    inputMode="numeric"
                    maxLength={6}
                    value={form.pincode}
                    onChange={(e) => setForm({ ...form, pincode: digitsOnly(e.target.value, 6) })}
                  />
                </Field>
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1 sm:col-span-2">
                  <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                    <input type="checkbox" checked={save} onChange={(e) => setSave(e.target.checked)} /> Save this address for future orders
                  </label>
                  <button
                    type="button"
                    disabled={savingAddr}
                    onClick={async () => {
                      const addrErr = validateAddress(form);
                      if (addrErr) {
                        setError(addrErr);
                        return;
                      }
                      setSavingAddr(true);
                      setError('');
                      try {
                        const r = await api.post('/account/addresses', { label: 'Home', ...cleanAddress(form), isDefault: addresses.length === 0 });
                        setAddresses(r.data.addresses);
                        const added = r.data.addresses[r.data.addresses.length - 1];
                        if (added?._id) setAddressId(added._id);
                        setForm(blank);
                      } catch (err) {
                        setError(errorMessage(err));
                      } finally {
                        setSavingAddr(false);
                      }
                    }}
                    className="btn-primary btn-sm px-5 py-2"
                  >
                    {savingAddr ? 'Saving…' : 'Save address'}
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* 2. Payment Method */}
          <section className="rounded-2xl border border-[#E5D7CE] bg-white p-6 shadow-sm">
            <div className="mb-4 flex items-center gap-2.5 border-b border-slate-100 pb-3.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#C6522C] text-xs font-bold text-white">2</span>
              <h2 className="text-base font-extrabold text-slate-900">Payment method</h2>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-xl border border-[#C6522C] bg-[#FAF3EF]/70 p-4 text-sm">
              <div className="flex items-center gap-3">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#C6522C] text-[11px] font-bold text-white">
                  ✓
                </span>
                <div>
                  <div className="font-bold text-slate-900">
                    Pay online — UPI, cards, net banking, wallets (Razorpay)
                    {settings?.razorpay.demo && <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-semibold text-amber-800">demo</span>}
                  </div>
                  <div className="text-xs text-slate-500">100% secure encrypted online checkout</div>
                </div>
              </div>
            </div>
            <Field label="Order note (optional)" className="mt-4">
              <input className="input" placeholder="Any delivery instructions..." value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />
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
            <input className="input" placeholder="Coupon code" value={coupon} onChange={(e) => setCoupon(e.target.value.trim().toUpperCase())} />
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
          <button type="button" className="btn-primary mt-4 w-full py-3 font-bold" disabled={busy || !quote} onClick={place}>
            {busy ? (
              <span className="inline-flex items-center gap-2">
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                Processing…
              </span>
            ) : (
              `Pay ${quote ? inr(quote.total) : ''}`
            )}
          </button>
          <Link to="/cart" className="mt-2 block text-center text-xs text-slate-500 hover:underline">
            Back to cart
          </Link>
        </aside>
      </div>
    </div>
  );
}
