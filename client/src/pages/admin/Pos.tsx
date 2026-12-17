import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Alert, Badge, Empty, Field, Loading, Modal, PageTitle } from '../../components/ui';
import { api, downloadFile, errorMessage } from '../../lib/api';
import { dateTime, imgUrl, inr, today } from '../../lib/format';
import type { Order, Quote } from '../../lib/types';
import { staggerStyle } from '../../lib/uiHelpers';
import { LocationPicker } from './Inventory';
import { useLocations } from '../../lib/useLocations';

interface Hit {
  product: string;
  name: string;
  image: string;
  sku: string;
  barcode: string;
  options: Record<string, string>;
  mrp: number;
  price: number;
  stock: number;
}
interface StoreInfo {
  name: string;
  address?: { line1?: string; city?: string; pincode?: string };
  phone?: string;
  gstin?: string;
}

const STORE_KEY = 'wou_pos_store';

function useStore() {
  const locations = useLocations();
  const [picked, setLoc] = useState(localStorage.getItem(STORE_KEY) || '');
  const loc = locations.some((l) => l._id === picked) ? picked : (locations.find((l) => l.type === 'store') || locations[0])?._id || '';
  useEffect(() => {
    if (loc) localStorage.setItem(STORE_KEY, loc);
  }, [loc]);
  return { loc, setLoc, locations };
}

export function Receipt({ order, store, storeName }: { order: Order; store: StoreInfo; storeName: string }) {
  return (
    <div className="print-area mx-auto w-[80mm] bg-white p-3 font-mono text-[11px] leading-tight text-black">
      <div className="text-center">
        <div className="text-sm font-bold">{storeName}</div>
        <div>{store.name}</div>
        <div>
          {store.address?.line1} {store.address?.city} {store.address?.pincode}
        </div>
        {store.phone && <div>Ph: {store.phone}</div>}
        {store.gstin && <div>GSTIN: {store.gstin}</div>}
        <div className="my-1 border-t border-dashed border-black" />
        <div>TAX INVOICE</div>
        <div>
          {order.number} · {dateTime(order.createdAt)}
        </div>
        {order.customer?.name && (
          <div>
            {order.customer.name} {order.customer.mobile}
          </div>
        )}
      </div>
      <div className="my-1 border-t border-dashed border-black" />
      {order.items.map((i) => (
        <div key={i.sku} className="mb-1">
          <div>
            {i.name} {i.variant && `(${i.variant})`}
          </div>
          <div className="flex justify-between">
            <span>
              {i.qty} x {i.price.toFixed(2)} {i.gstRate}%
            </span>
            <span>{(i.price * i.qty).toFixed(2)}</span>
          </div>
        </div>
      ))}
      <div className="my-1 border-t border-dashed border-black" />
      <div className="flex justify-between">
        <span>Subtotal</span>
        <span>{order.subtotal.toFixed(2)}</span>
      </div>
      {order.discount > 0 && (
        <div className="flex justify-between">
          <span>Discount</span>
          <span>-{order.discount.toFixed(2)}</span>
        </div>
      )}
      <div className="flex justify-between">
        <span>CGST+SGST incl.</span>
        <span>{order.taxTotal.toFixed(2)}</span>
      </div>
      <div className="flex justify-between text-sm font-bold">
        <span>TOTAL</span>
        <span>{order.total.toFixed(2)}</span>
      </div>
      {order.payments?.map((p, i) => (
        <div key={i} className="flex justify-between">
          <span>{p.method.toUpperCase()}</span>
          <span>{p.amount.toFixed(2)}</span>
        </div>
      ))}
      {(order.changeDue || 0) > 0 && (
        <div className="flex justify-between">
          <span>Change</span>
          <span>{order.changeDue!.toFixed(2)}</span>
        </div>
      )}
      <div className="my-1 border-t border-dashed border-black" />
      <div className="text-center">Thank you! Visit again · Shop online at worldofunity.in</div>
    </div>
  );
}

export function PosBilling() {
  const { loc, setLoc, locations } = useStore();
  const [q, setQ] = useState('');
  const [found, setHits] = useState<Hit[]>([]);
  const [cart, setCart] = useState<(Hit & { qty: number })[]>([]);
  const [customer, setCustomer] = useState({ name: '', mobile: '', gstin: '' });
  const [discount, setDiscount] = useState(0);
  const [coupon, setCoupon] = useState('');
  const [lastQuote, setQuote] = useState<Quote | null>(null);
  const [pay, setPay] = useState({ cash: '', upi: '', card: '', upiRef: '', cardRef: '' });
  const [error, setError] = useState('');
  const [done, setDone] = useState<{ order: Order; store: StoreInfo; storeName: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const addHit = (h: Hit) => {
    setCart((c) => (c.some((x) => x.sku === h.sku) ? c.map((x) => (x.sku === h.sku ? { ...x, qty: x.qty + 1 } : x)) : [...c, { ...h, qty: 1 }]));
    setQ('');
    setHits([]);
    input.current?.focus();
  };

  const search = async (exactOnly: boolean) => {
    if (!q.trim() || !loc) return;
    try {
      const r = await api.get(`/admin/pos/products?location=${loc}&q=${encodeURIComponent(q.trim())}`);
      if (r.data.exact && r.data.items.length === 1) addHit(r.data.items[0]);
      else if (!exactOnly) setHits(r.data.items);
      else setHits(r.data.items);
    } catch (e) {
      setError(errorMessage(e));
    }
  };
  useEffect(() => {
    if (q.trim().length < 2) return;
    const t = setTimeout(() => search(false), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const key = JSON.stringify([cart.map((c) => [c.sku, c.qty]), discount, coupon, loc]);
  useEffect(() => {
    if (!cart.length || !loc) return;
    api
      .post('/admin/pos/quote', { location: loc, items: cart.map((c) => ({ sku: c.sku, qty: c.qty })), discount, couponCode: coupon || undefined })
      .then((r) => (setQuote(r.data.quote), setError('')))
      .catch((e) => setError(errorMessage(e)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const quote = cart.length ? lastQuote : null;
  const hits = q.trim().length >= 2 ? found : [];
  const paid = Number(pay.cash || 0) + Number(pay.upi || 0) + Number(pay.card || 0);
  const due = quote ? Math.round((quote.total - paid) * 100) / 100 : 0;

  const complete = async () => {
    if (!quote) return;
    setBusy(true);
    setError('');
    const payments = [
      { method: 'cash', amount: Number(pay.cash || 0), ref: '' },
      { method: 'upi', amount: Number(pay.upi || 0), ref: pay.upiRef },
      { method: 'card', amount: Number(pay.card || 0), ref: pay.cardRef },
    ].filter((p) => p.amount > 0);
    try {
      const r = await api.post('/admin/pos/sales', { location: loc, items: cart.map((c) => ({ sku: c.sku, qty: c.qty })), customer, discount, couponCode: coupon || undefined, payments: payments.length ? payments : [{ method: 'cash', amount: 0 }] });
      setDone(r.data);
      setCart([]);
      setCustomer({ name: '', mobile: '', gstin: '' });
      setDiscount(0);
      setCoupon('');
      setPay({ cash: '', upi: '', card: '', upiRef: '', cardRef: '' });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const stockWarn = useMemo(() => cart.filter((c) => c.qty > c.stock), [cart]);

  return (
    <div>
      <PageTitle title="POS billing">
        <LocationPicker value={loc} onChange={(v) => (setLoc(v), setCart([]))} locations={locations} />
        <Link to="/admin/pos/sales" className="btn-outline">
          Today’s sales
        </Link>
      </PageTitle>
      <div className="grid gap-5 lg:grid-cols-[1fr_400px]">
        {/* Left: Scanner & Cart */}
        <div className="space-y-4">
          {/* Barcode / Search Card */}
          <div className="card animate-fade-up relative p-4" style={staggerStyle(0, 100)}>
            <div className="relative flex items-center">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="pointer-events-none absolute left-3.5 h-5 w-5 text-[#C6522C]">
                <path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2" />
                <path d="M7 8v8M11 8v8M15 8v8M18 8v8" />
              </svg>
              <input
                ref={input}
                autoFocus
                className="input h-12 pl-11 pr-20 text-base"
                placeholder="Scan barcode or type SKU / product name..."
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    if (hits.length === 1) addHit(hits[0]);
                    else search(true);
                  }
                }}
              />
              <span className="pointer-events-none absolute right-3 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-400">
                Enter ↵
              </span>
            </div>

            {hits.length > 0 && (
              <div className="absolute inset-x-4 top-full z-20 mt-1.5 max-h-80 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl">
                {hits.map((h) => (
                  <button
                    key={h.sku}
                    type="button"
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition hover:bg-[#FAF3EF]"
                    onClick={() => addHit(h)}
                  >
                    {h.image ? (
                      <img src={imgUrl(h.image, 120)} alt="" className="h-10 w-10 rounded-lg border border-slate-200 object-cover" decoding="async" />
                    ) : (
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-[10px] font-semibold text-slate-400">
                        SKU
                      </div>
                    )}
                    <span className="flex-1">
                      <span className="font-semibold text-slate-900">{h.name}</span>{' '}
                      <span className="text-xs text-slate-500">{Object.values(h.options || {}).join(' / ')}</span>
                      <span className="block text-xs text-slate-400">{h.sku}</span>
                    </span>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${h.stock > 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600'}`}>
                      {h.stock} in stock
                    </span>
                    <span className="font-bold text-slate-900">{inr(h.price)}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Bill Cart Card */}
          <div className="card animate-fade-up overflow-hidden" style={staggerStyle(1, 120)}>
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
              <div className="flex items-center gap-2.5">
                <h2 className="text-sm font-bold text-slate-900">Current bill</h2>
                <span className="rounded-full bg-[#FAF3EF] px-2.5 py-0.5 text-xs font-semibold text-[#C6522C] ring-1 ring-[#E5D7CE]">
                  {cart.reduce((s, x) => s + x.qty, 0)} items
                </span>
              </div>
              {cart.length > 0 && (
                <button type="button" className="text-xs font-semibold text-red-600 hover:underline" onClick={() => setCart([])}>
                  Clear bill
                </button>
              )}
            </div>

            {cart.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Item</th>
                      <th>Price</th>
                      <th>Qty</th>
                      <th>Amount</th>
                      <th className="text-right"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {cart.map((c) => (
                      <tr key={c.sku}>
                        <td>
                          <div className="flex items-center gap-2.5">
                            {c.image && <img src={imgUrl(c.image, 120)} alt="" className="h-9 w-9 rounded-lg border border-slate-200 object-cover" decoding="async" />}
                            <div>
                              <div className="font-semibold text-slate-900">{c.name}</div>
                              <div className="text-xs text-slate-400">
                                {c.sku} · <span className={c.qty > c.stock ? 'font-semibold text-red-600' : ''}>{c.stock} in stock</span>
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="font-medium text-slate-700">{inr(c.price)}</td>
                        <td>
                          <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 p-0.5">
                            <button
                              type="button"
                              className="flex h-7 w-7 items-center justify-center rounded-lg text-sm font-bold text-slate-600 transition hover:bg-white"
                              onClick={() => setCart(cart.map((x) => (x.sku === c.sku ? { ...x, qty: Math.max(1, x.qty - 1) } : x)))}
                            >
                              −
                            </button>
                            <input
                              className="w-10 bg-transparent text-center text-sm font-semibold text-slate-900 outline-none"
                              type="number"
                              min={1}
                              value={c.qty}
                              onChange={(e) => setCart(cart.map((x) => (x.sku === c.sku ? { ...x, qty: Math.max(1, Number(e.target.value)) } : x)))}
                            />
                            <button
                              type="button"
                              className="flex h-7 w-7 items-center justify-center rounded-lg text-sm font-bold text-slate-600 transition hover:bg-white"
                              onClick={() => setCart(cart.map((x) => (x.sku === c.sku ? { ...x, qty: x.qty + 1 } : x)))}
                            >
                              +
                            </button>
                          </div>
                        </td>
                        <td className="font-bold text-slate-900">{inr(c.price * c.qty)}</td>
                        <td className="text-right">
                          <button
                            type="button"
                            className="rounded-lg px-2 py-1 text-xs font-semibold text-red-600 transition hover:bg-red-50"
                            onClick={() => setCart(cart.filter((x) => x.sku !== c.sku))}
                          >
                            Remove
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FAF3EF] text-[#C6522C] ring-1 ring-[#E5D7CE]">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-6 w-6">
                    <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
                    <path d="M3 6h18M16 10a4 4 0 0 1-8 0" />
                  </svg>
                </div>
                <div className="text-sm font-semibold text-slate-700">No items in current bill</div>
                <div className="mt-1 text-xs text-slate-400">Scan a barcode or search SKU / product name above to start billing.</div>
              </div>
            )}
          </div>
          {stockWarn.length > 0 && <Alert kind="warn">Not enough stock at this store for {stockWarn.map((s) => s.sku).join(', ')}.</Alert>}
        </div>

        {/* Right: Customer & Payment */}
        <div className="card animate-fade-up h-fit space-y-4 p-5" style={staggerStyle(1, 140)}>
          <div className="border-b border-slate-100 pb-2.5">
            <h2 className="text-sm font-bold text-slate-900">Customer &amp; Offer</h2>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Customer mobile">
              <input className="input" placeholder="10-digit mobile" value={customer.mobile} onChange={(e) => setCustomer({ ...customer, mobile: e.target.value.replace(/\D/g, '').slice(0, 10) })} />
            </Field>
            <Field label="Customer name">
              <input className="input" placeholder="Walk-in" value={customer.name} onChange={(e) => setCustomer({ ...customer, name: e.target.value })} />
            </Field>
            <Field label="Customer GSTIN" className="col-span-2">
              <input className="input" placeholder="Optional GSTIN" value={customer.gstin} onChange={(e) => setCustomer({ ...customer, gstin: e.target.value.toUpperCase() })} />
            </Field>
            <Field label="Discount ₹">
              <input className="input" type="number" min={0} placeholder="0" value={discount || ''} onChange={(e) => setDiscount(Number(e.target.value))} />
            </Field>
            <Field label="Coupon">
              <input className="input font-mono" placeholder="CODE" value={coupon} onChange={(e) => setCoupon(e.target.value.toUpperCase())} />
            </Field>
          </div>
          {quote?.couponMessage && coupon && (
            <div className={`rounded-lg px-3 py-1.5 text-xs font-medium ${quote.couponCode ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600'}`}>
              {quote.couponMessage}
            </div>
          )}

          {/* Bill Summary */}
          <div className="space-y-1.5 rounded-2xl border border-[#E5D7CE] bg-[#FAF3EF] p-4 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Items subtotal</span>
              <span className="font-medium text-slate-800">{inr(quote?.subtotal)}</span>
            </div>
            {(quote?.discount || 0) > 0 && (
              <div className="flex justify-between font-medium text-emerald-700">
                <span>Discount</span>
                <span>− {inr(quote?.discount)}</span>
              </div>
            )}
            <div className="flex justify-between text-xs text-slate-500">
              <span>GST included</span>
              <span>{inr(quote?.taxTotal)}</span>
            </div>
            <div className="flex items-center justify-between border-t border-[#E5D7CE] pt-2 text-xl font-extrabold text-slate-900">
              <span>Total</span>
              <span className="text-[#C6522C]">{inr(quote?.total)}</span>
            </div>
          </div>

          {/* Payment Split */}
          <div className="space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-400">Payment split</div>
            <div className="grid grid-cols-3 gap-2.5">
              <Field label="Cash">
                <input className="input" type="number" min={0} placeholder="0" value={pay.cash} onChange={(e) => setPay({ ...pay, cash: e.target.value })} />
              </Field>
              <Field label="UPI">
                <input className="input" type="number" min={0} placeholder="0" value={pay.upi} onChange={(e) => setPay({ ...pay, upi: e.target.value })} />
              </Field>
              <Field label="Card">
                <input className="input" type="number" min={0} placeholder="0" value={pay.card} onChange={(e) => setPay({ ...pay, card: e.target.value })} />
              </Field>
              {Number(pay.upi) > 0 && <input className="input col-span-3" placeholder="UPI reference (optional)" value={pay.upiRef} onChange={(e) => setPay({ ...pay, upiRef: e.target.value })} />}
              {Number(pay.card) > 0 && <input className="input col-span-3" placeholder="Card slip / last 4 digits (optional)" value={pay.cardRef} onChange={(e) => setPay({ ...pay, cardRef: e.target.value })} />}
            </div>

            <div className="flex gap-2">
              {(['cash', 'upi', 'card'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  className="btn-outline btn-sm flex-1"
                  disabled={!quote}
                  onClick={() => setPay({ ...pay, cash: '', upi: '', card: '', [m]: String(quote?.total || 0) })}
                >
                  All {m.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          {quote && (
            <div className={`rounded-xl px-3.5 py-2 text-sm font-semibold ${due > 0 ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'}`}>
              {due > 0 ? `Amount due: ${inr(due)}` : `Change to return: ${inr(-due)}`}
            </div>
          )}
          {error && <Alert>{error}</Alert>}
          <button className="btn-primary w-full rounded-xl py-3.5 text-base font-bold shadow-sm" disabled={!quote || due > 0 || busy} onClick={complete}>
            {busy ? 'Saving…' : 'Complete sale'}
          </button>
        </div>
      </div>
      <Modal title="Sale completed" open={Boolean(done)} onClose={() => (setDone(null), input.current?.focus())}>
        {done && (
          <div>
            <Receipt {...done} />
            <div className="mt-4 flex gap-2">
              <button className="btn-primary" onClick={() => window.print()}>
                Print receipt
              </button>
              <button className="btn-outline" onClick={() => downloadFile(`/admin/orders/${done.order._id}/invoice`, `invoice-${done.order.number}.pdf`)}>
                A4 invoice
              </button>
              <button className="btn-outline" onClick={() => (setDone(null), input.current?.focus())}>
                New bill
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

interface Summary {
  bills: number;
  units: number;
  gross: number;
  discount: number;
  tax: number;
  refunds: number;
  net: number;
  byMethod: Record<string, number>;
  expectedCash: number;
}

export function PosSales() {
  const { loc, setLoc, locations } = useStore();
  const [day, setDay] = useState(today());
  const [q, setQ] = useState('');
  const [sales, setSales] = useState<Order[] | null>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  useEffect(() => {
    if (!loc) return;
    api.get(`/admin/pos/sales?location=${loc}&from=${day}&to=${day}${q ? `&q=${encodeURIComponent(q)}` : ''}`).then((r) => setSales(r.data.items));
    api.get(`/admin/pos/summary?location=${loc}&date=${day}`).then((r) => setSummary(r.data));
  }, [loc, day, q]);
  return (
    <div>
      <PageTitle title="Store sales">
        <LocationPicker value={loc} onChange={setLoc} locations={locations} />
        <input type="date" className="input w-auto" value={day} onChange={(e) => setDay(e.target.value)} />
        <Link to="/admin/pos" className="btn-primary">
          New bill
        </Link>
      </PageTitle>
      {summary && (
        <div className="mb-5 grid gap-4 lg:grid-cols-[1fr_290px]">
          <div className="animate-fade-up grid gap-4 rounded-3xl bg-white p-5 ring-1 ring-slate-200/70 sm:grid-cols-2 lg:grid-cols-4" style={staggerStyle(0, 120)}>
            <div className="animate-fade-up py-1 sm:pr-3" style={staggerStyle(0, 150)}>
              <div className="text-xs font-medium text-slate-500">Bills</div>
              <div className="mt-1.5 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">{summary.bills}</div>
              <div className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-100 text-[10px]">↗</span>
                {summary.units} units
              </div>
            </div>

            <div className="animate-fade-up border-t border-slate-300/70 py-1 pt-3 sm:border-l sm:border-t-0 sm:px-4 sm:pt-1" style={staggerStyle(1, 150)}>
              <div className="text-xs font-medium text-slate-500">Gross sales</div>
              <div className="mt-1.5 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">{inr(summary.gross)}</div>
              <div className="mt-2 text-xs font-medium text-slate-500">
                Discount {inr(summary.discount)} · GST {inr(summary.tax)}
              </div>
            </div>

            <div className="animate-fade-up border-t border-slate-300/70 py-1 pt-3 lg:border-l lg:border-t-0 lg:px-4 lg:pt-1" style={staggerStyle(2, 150)}>
              <div className="text-xs font-medium text-slate-500">Refunds</div>
              <div className="mt-1.5 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">{inr(summary.refunds)}</div>
              <div className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-100 text-[10px]">●</span>
                Returned bills
              </div>
            </div>

            <div className="animate-fade-up border-t border-slate-300/70 py-1 pt-3 sm:border-l sm:border-t-0 sm:px-4 sm:pt-1 lg:pr-1" style={staggerStyle(3, 150)}>
              <div className="text-xs font-medium text-slate-500">By method (Net)</div>
              <div className="mt-1.5 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">{inr(summary.net)}</div>
              <div className="mt-2 text-xs font-medium text-slate-500">
                Cash {inr(summary.byMethod.cash)} · UPI {inr(summary.byMethod.upi)} · Card {inr(summary.byMethod.card)}
              </div>
            </div>
          </div>

          <div className="animate-fade-up flex flex-col justify-between rounded-3xl bg-[#C6522C] p-5 text-white shadow-sm" style={staggerStyle(1, 150)}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-white/75">Cash Drawer</div>
                <div className="mt-0.5 text-sm font-semibold text-white/95">Expected cash</div>
              </div>
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/20 text-sm font-bold">₹</span>
            </div>
            <div className="my-2 text-3xl font-extrabold tracking-tight">{inr(summary.expectedCash)}</div>
            <div className="text-xs text-white/85">Cash sales minus cash refunds</div>
          </div>
        </div>
      )}

      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full max-w-xs">
          <input className="input pl-9" placeholder="Bill no or customer mobile" value={q} onChange={(e) => setQ(e.target.value)} />
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
        </div>
      </div>

      {!sales ? (
        <Loading />
      ) : (
        <div className="card animate-fade-up overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th>Bill</th>
                <th>Time</th>
                <th>Customer</th>
                <th>Items</th>
                <th>Total</th>
                <th>Paid by</th>
                <th>Cashier</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {sales.map((o, i) => (
                <tr key={o._id} className="animate-fade-up" style={staggerStyle(i)}>
                  <td>
                    <Link className="font-semibold text-[#C6522C] hover:underline" to={`/admin/pos/sales/${o._id}`}>
                      {o.number}
                    </Link>
                  </td>
                  <td className="text-xs text-slate-500">{dateTime(o.createdAt)}</td>
                  <td>
                    <div className="font-medium text-slate-900">{o.customer?.name || 'Walk-in'}</div>
                    {o.customer?.mobile && <div className="text-xs text-slate-400">{o.customer.mobile}</div>}
                  </td>
                  <td className="font-medium text-slate-700">{o.items.reduce((s, item) => s + item.qty, 0)}</td>
                  <td className="font-semibold text-slate-900">{inr(o.total)}</td>
                  <td className="text-xs text-slate-600">{o.payments?.map((p) => `${p.method.toUpperCase()} ${inr(p.amount)}`).join(' + ')}</td>
                  <td className="text-xs text-slate-600">{typeof o.cashier === 'object' ? o.cashier?.name : ''}</td>
                  <td>{(o.refundedTotal || 0) > 0 && <Badge status="refunded">Refund {inr(o.refundedTotal)}</Badge>}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!sales.length && <Empty>No bills on this day.</Empty>}
        </div>
      )}
    </div>
  );
}

export function PosSale() {
  const { id } = useParams();
  const [data, setData] = useState<{ order: Order; store: StoreInfo; storeName: string } | null>(null);
  const [ret, setRet] = useState<Record<string, number> | null>(null);
  const [reason, setReason] = useState('');
  const [method, setMethod] = useState('cash');
  const [error, setError] = useState('');
  const load = () => api.get(`/admin/pos/sales/${id}`).then((r) => setData(r.data));
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  if (!data) return <Loading />;
  const o = data.order;
  const submit = async () => {
    try {
      await api.post(`/admin/pos/sales/${id}/return`, {
        items: Object.entries(ret || {})
          .filter(([, q]) => q > 0)
          .map(([sku, qty]) => ({ sku, qty })),
        refundMethod: method,
        reason,
      });
      setRet(null);
      setReason('');
      load();
    } catch (e) {
      setError(errorMessage(e));
    }
  };
  return (
    <div>
      <PageTitle title={`Bill ${o.number}`}>
        <button className="btn-outline" onClick={() => window.print()}>
          Print receipt
        </button>
        <button className="btn-outline" onClick={() => downloadFile(`/admin/orders/${o._id}/invoice`, `invoice-${o.number}.pdf`)}>
          A4 invoice
        </button>
        <button className="btn-dark" onClick={() => (setError(''), setRet(Object.fromEntries(o.items.map((i) => [i.sku, 0]))))}>
          Return / exchange
        </button>
      </PageTitle>
      <div className="grid gap-6 md:grid-cols-[auto_1fr]">
        <div className="card p-2">
          <Receipt {...data} />
        </div>
        <div className="card p-4 text-sm">
          <div className="label">History</div>
          {o.timeline.map((t, i) => (
            <div key={i}>
              {dateTime(t.at)} — {t.status} {t.note}
            </div>
          ))}
          {o.refunds?.map((r, i) => (
            <div key={i} className="text-rose-700">
              Refund {inr(r.amount)} by {r.ref || r.method} · {r.reason}
            </div>
          ))}
        </div>
      </div>
      <Modal title="Return items" open={Boolean(ret)} onClose={() => setRet(null)}>
        {ret && (
          <div className="space-y-3">
            {o.items.map((i) => (
              <div key={i.sku} className="flex items-center justify-between text-sm">
                <span>
                  {i.name} ({i.qty - (i.returnedQty || 0)} returnable)
                </span>
                <input className="input w-20" type="number" min={0} max={i.qty - (i.returnedQty || 0)} value={ret[i.sku]} onChange={(e) => setRet({ ...ret, [i.sku]: Number(e.target.value) })} />
              </div>
            ))}
            <Field label="Refund via">
              <select className="input" value={method} onChange={(e) => setMethod(e.target.value)}>
                <option value="cash">Cash</option>
                <option value="upi">UPI</option>
                <option value="card">Card reversal</option>
              </select>
            </Field>
            <Field label="Reason">
              <input className="input" value={reason} onChange={(e) => setReason(e.target.value)} />
            </Field>
            <p className="text-xs text-slate-500">Items go back into this store’s stock. For an exchange, return here and create a new bill.</p>
            {error && <Alert>{error}</Alert>}
            <button className="btn-primary" disabled={reason.trim().length < 3} onClick={submit}>
              Confirm return
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
}
