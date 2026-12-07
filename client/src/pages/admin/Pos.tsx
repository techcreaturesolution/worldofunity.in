import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Alert, Badge, Empty, Field, Loading, Modal, PageTitle, Stat } from '../../components/ui';
import { api, downloadFile, errorMessage } from '../../lib/api';
import { dateTime, inr, today } from '../../lib/format';
import type { Order, Quote } from '../../lib/types';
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
      <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
        <div className="space-y-4">
          <div className="card relative p-4">
            <input
              ref={input}
              autoFocus
              className="input text-lg"
              placeholder="Scan barcode or type SKU / product name, then Enter"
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
            {hits.length > 0 && (
              <div className="absolute inset-x-4 top-full z-10 mt-1 max-h-80 overflow-y-auto rounded-lg border bg-white shadow-lg">
                {hits.map((h) => (
                  <button key={h.sku} className="flex w-full items-center gap-3 border-b px-3 py-2 text-left text-sm hover:bg-brand-50" onClick={() => addHit(h)}>
                    {h.image && <img src={h.image} alt="" className="h-8 w-8 rounded object-cover" />}
                    <span className="flex-1">
                      {h.name} <span className="text-xs text-slate-500">{Object.values(h.options || {}).join(' / ')}</span>
                      <span className="block text-xs text-slate-400">{h.sku}</span>
                    </span>
                    <span className={h.stock > 0 ? 'text-xs text-green-700' : 'text-xs text-red-600'}>{h.stock} in stock</span>
                    <b>{inr(h.price)}</b>
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="card overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Price</th>
                  <th>Qty</th>
                  <th>Amount</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {cart.map((c) => (
                  <tr key={c.sku}>
                    <td>
                      {c.name}
                      <div className="text-xs text-slate-500">
                        {c.sku} · {c.stock} in stock
                      </div>
                    </td>
                    <td>{inr(c.price)}</td>
                    <td>
                      <input className="input w-20" type="number" min={1} value={c.qty} onChange={(e) => setCart(cart.map((x) => (x.sku === c.sku ? { ...x, qty: Math.max(1, Number(e.target.value)) } : x)))} />
                    </td>
                    <td>{inr(c.price * c.qty)}</td>
                    <td>
                      <button className="text-red-600" onClick={() => setCart(cart.filter((x) => x.sku !== c.sku))}>
                        ✕
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!cart.length && <Empty>Scan an item to start a bill.</Empty>}
          </div>
          {stockWarn.length > 0 && <Alert kind="warn">Not enough stock at this store for {stockWarn.map((s) => s.sku).join(', ')}.</Alert>}
        </div>

        <div className="card h-fit space-y-3 p-4">
          <div className="grid grid-cols-2 gap-2">
            <Field label="Customer mobile">
              <input className="input" value={customer.mobile} onChange={(e) => setCustomer({ ...customer, mobile: e.target.value.replace(/\D/g, '').slice(0, 10) })} />
            </Field>
            <Field label="Customer name">
              <input className="input" value={customer.name} onChange={(e) => setCustomer({ ...customer, name: e.target.value })} />
            </Field>
            <Field label="Customer GSTIN" className="col-span-2">
              <input className="input" value={customer.gstin} onChange={(e) => setCustomer({ ...customer, gstin: e.target.value.toUpperCase() })} />
            </Field>
            <Field label="Discount ₹">
              <input className="input" type="number" min={0} value={discount || ''} onChange={(e) => setDiscount(Number(e.target.value))} />
            </Field>
            <Field label="Coupon">
              <input className="input" value={coupon} onChange={(e) => setCoupon(e.target.value.toUpperCase())} />
            </Field>
          </div>
          {quote?.couponMessage && coupon && <div className={`text-xs ${quote.couponCode ? 'text-green-700' : 'text-red-600'}`}>{quote.couponMessage}</div>}
          <div className="space-y-1 border-t pt-3 text-sm">
            <div className="flex justify-between">
              <span>Items</span>
              <span>{inr(quote?.subtotal)}</span>
            </div>
            {(quote?.discount || 0) > 0 && (
              <div className="flex justify-between text-green-700">
                <span>Discount</span>
                <span>− {inr(quote?.discount)}</span>
              </div>
            )}
            <div className="flex justify-between text-xs text-slate-500">
              <span>GST included</span>
              <span>{inr(quote?.taxTotal)}</span>
            </div>
            <div className="flex justify-between text-2xl font-bold">
              <span>Total</span>
              <span>{inr(quote?.total)}</span>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2 border-t pt-3">
            <Field label="Cash">
              <input className="input" type="number" min={0} value={pay.cash} onChange={(e) => setPay({ ...pay, cash: e.target.value })} />
            </Field>
            <Field label="UPI">
              <input className="input" type="number" min={0} value={pay.upi} onChange={(e) => setPay({ ...pay, upi: e.target.value })} />
            </Field>
            <Field label="Card">
              <input className="input" type="number" min={0} value={pay.card} onChange={(e) => setPay({ ...pay, card: e.target.value })} />
            </Field>
            {Number(pay.upi) > 0 && <input className="input col-span-3" placeholder="UPI reference (optional)" value={pay.upiRef} onChange={(e) => setPay({ ...pay, upiRef: e.target.value })} />}
            {Number(pay.card) > 0 && <input className="input col-span-3" placeholder="Card slip / last 4 digits (optional)" value={pay.cardRef} onChange={(e) => setPay({ ...pay, cardRef: e.target.value })} />}
          </div>
          <div className="flex gap-2">
            {(['cash', 'upi', 'card'] as const).map((m) => (
              <button key={m} className="btn-outline btn-sm flex-1" disabled={!quote} onClick={() => setPay({ ...pay, cash: '', upi: '', card: '', [m]: String(quote?.total || 0) })}>
                All {m.toUpperCase()}
              </button>
            ))}
          </div>
          {quote && <div className={`text-sm font-semibold ${due > 0 ? 'text-red-600' : 'text-green-700'}`}>{due > 0 ? `Due ${inr(due)}` : `Change ${inr(-due)}`}</div>}
          {error && <Alert>{error}</Alert>}
          <button className="btn-primary w-full py-3 text-base" disabled={!quote || due > 0 || busy} onClick={complete}>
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
        <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Stat label="Bills" value={summary.bills} sub={`${summary.units} units`} />
          <Stat label="Gross" value={inr(summary.gross)} sub={`Discount ${inr(summary.discount)} · GST ${inr(summary.tax)}`} />
          <Stat label="Refunds" value={inr(summary.refunds)} />
          <Stat label="By method" value={inr(summary.net)} sub={`Cash ${inr(summary.byMethod.cash)} · UPI ${inr(summary.byMethod.upi)} · Card ${inr(summary.byMethod.card)}`} />
          <Stat label="Expected cash in drawer" value={inr(summary.expectedCash)} sub="Cash sales minus cash refunds" />
        </div>
      )}
      <input className="input mb-3 max-w-xs" placeholder="Bill no or customer mobile" value={q} onChange={(e) => setQ(e.target.value)} />
      {!sales ? (
        <Loading />
      ) : (
        <div className="card overflow-x-auto">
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
              {sales.map((o) => (
                <tr key={o._id}>
                  <td>
                    <Link className="link" to={`/admin/pos/sales/${o._id}`}>
                      {o.number}
                    </Link>
                  </td>
                  <td>{dateTime(o.createdAt)}</td>
                  <td>
                    {o.customer?.name} {o.customer?.mobile}
                  </td>
                  <td>{o.items.reduce((s, i) => s + i.qty, 0)}</td>
                  <td>{inr(o.total)}</td>
                  <td className="text-xs">{o.payments?.map((p) => `${p.method.toUpperCase()} ${inr(p.amount)}`).join(' + ')}</td>
                  <td>{typeof o.cashier === 'object' ? o.cashier?.name : ''}</td>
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
