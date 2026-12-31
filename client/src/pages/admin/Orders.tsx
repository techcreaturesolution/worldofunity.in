import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Alert, Badge, Empty, Field, Loading, Modal, PageTitle, Pager } from '../../components/ui';
import { api, downloadFile, errorMessage } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { dateTime, inr, label } from '../../lib/format';
import type { Order } from '../../lib/types';
import { staggerStyle } from '../../lib/uiHelpers';
import { safeHttpUrl } from '../../lib/validate';

const STATUSES = ['placed', 'confirmed', 'packed', 'shipped', 'out_for_delivery', 'delivered', 'return_requested', 'returned', 'cancelled', 'pending_payment'];

export function OrderList({ shipments = false }: { shipments?: boolean }) {
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState<{ items: Order[]; total: number; pages: number } | null>(null);
  const { can } = useAuth();
  const qs = new URLSearchParams(params);
  qs.set('channel', 'online');
  if (shipments && !qs.get('status')) qs.set('needsShipment', '1');
  const key = qs.toString();
  useEffect(() => {
    api.get(`/admin/orders?${key}`).then((r) => setData(r.data));
  }, [key]);
  const set = (k: string, v: string) => {
    const n = new URLSearchParams(params);
    if (v) n.set(k, v);
    else n.delete(k);
    if (k !== 'page') n.delete('page');
    setParams(n);
  };
  const activeStatus = params.get('status') || '';
  const hasFilters = Boolean(params.get('q') || params.get('status') || params.get('paymentMethod') || params.get('from') || params.get('to'));

  return (
    <div>
      <PageTitle title={shipments ? 'Shipments to create' : 'Online orders'}>
        {can('reports.view') && (
          <button className="btn-outline" onClick={() => downloadFile(`/admin/orders/export?${key}`, 'orders.csv')}>
            Export CSV
          </button>
        )}
      </PageTitle>

      {!shipments && (
        <div className="animate-fade-up mb-3 flex flex-wrap items-center gap-1.5" style={{ animationDelay: '90ms' }}>
          {[
            { key: '', label: 'All orders' },
            { key: 'placed', label: 'Placed' },
            { key: 'confirmed', label: 'Confirmed' },
            { key: 'packed', label: 'Packed' },
            { key: 'shipped', label: 'Shipped' },
            { key: 'delivered', label: 'Delivered' },
            { key: 'return_requested', label: 'Returns' },
            { key: 'cancelled', label: 'Cancelled' },
          ].map((tab) => {
            const active = activeStatus === tab.key;
            return (
              <button
                key={tab.key || 'all'}
                type="button"
                onClick={() => set('status', tab.key)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-[#C6522C] text-white shadow-sm'
                    : 'border border-slate-200/80 bg-white text-slate-600 hover:border-[#C6522C]/40 hover:text-[#C6522C]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      )}

      <div className="card animate-fade-up mb-4 flex flex-wrap items-center justify-between gap-3 p-3.5" style={{ animationDelay: '110ms' }}>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-64">
            <input
              className="input pl-9"
              placeholder="Order no, name, mobile, AWB"
              defaultValue={params.get('q') || ''}
              onKeyDown={(e) => e.key === 'Enter' && set('q', (e.target as HTMLInputElement).value)}
            />
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
          </div>
          {!shipments && (
            <select className="input w-auto" value={activeStatus} onChange={(e) => set('status', e.target.value)}>
              <option value="">All statuses</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {label(s)}
                </option>
              ))}
            </select>
          )}
          <select className="input w-auto" value={params.get('paymentMethod') || ''} onChange={(e) => set('paymentMethod', e.target.value)}>
            <option value="">All payments</option>
            <option value="razorpay">Razorpay</option>
            <option value="cod">COD</option>
          </select>
          <input type="date" className="input w-auto" value={params.get('from') || ''} onChange={(e) => set('from', e.target.value)} />
          <input type="date" className="input w-auto" value={params.get('to') || ''} onChange={(e) => set('to', e.target.value)} />
          {hasFilters && (
            <button type="button" className="btn-outline btn-sm text-slate-600" onClick={() => setParams(new URLSearchParams())}>
              Clear
            </button>
          )}
        </div>
        {data && (
          <span className="rounded-full bg-[#FAF3EF] px-3 py-1 text-xs font-semibold text-[#C6522C] ring-1 ring-[#E5D7CE]">
            {data.total} {data.total === 1 ? 'order' : 'orders'}
          </span>
        )}
      </div>

      {!data ? (
        <Loading />
      ) : (
        <div key={key} className="card animate-fade-up overflow-x-auto" style={{ animationDelay: '130ms' }}>
          <table className="table">
            <thead>
              <tr>
                <th>Order</th>
                <th>Date</th>
                <th>Customer</th>
                <th>Ship to</th>
                <th>Total</th>
                <th>Payment</th>
                <th>Status</th>
                <th>Courier</th>
                <th className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((o, i) => (
                <tr key={o._id} className="animate-fade-up" style={staggerStyle(i, 150)}>
                  <td>
                    <Link className="font-semibold text-[#C6522C] hover:underline" to={`/admin/orders/${o._id}`}>
                      {o.number}
                    </Link>
                    <div className="text-[11px] text-slate-400">
                      {o.items?.reduce((s, item) => s + item.qty, 0) || 0} item(s)
                    </div>
                  </td>
                  <td className="whitespace-nowrap text-xs text-slate-500">{dateTime(o.createdAt)}</td>
                  <td>
                    <div className="font-semibold text-slate-900">{o.customer?.name}</div>
                    <div className="text-xs text-slate-400">{o.customer?.mobile}</div>
                  </td>
                  <td className="text-slate-600">
                    {o.shippingAddress?.city}, {o.shippingAddress?.pincode}
                  </td>
                  <td className="font-bold text-slate-900">{inr(o.total)}</td>
                  <td>
                    <Badge status={o.paymentStatus}>{o.paymentMethod === 'cod' ? 'COD' : 'Prepaid'} · {label(o.paymentStatus)}</Badge>
                  </td>
                  <td>
                    <Badge status={o.status} />
                  </td>
                  <td className="text-xs text-slate-500">
                    {o.shipment?.awb ? (
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                        {o.shipment.courier} · {o.shipment.awb}
                      </span>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="text-right">
                    <Link className="btn-outline btn-sm" to={`/admin/orders/${o._id}`}>
                      View
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!data.items.length && <Empty>No orders found.</Empty>}
        </div>
      )}
      {data && <Pager page={Number(params.get('page') || 1)} pages={data.pages} onPage={(p) => set('page', String(p))} />}
    </div>
  );
}

interface Courier {
  courierId: number;
  name: string;
  rate: number;
  etd: string;
  estimatedDays: number;
  cod: boolean;
  rating: number;
}

export function OrderDetail() {
  const { id } = useParams();
  const { can } = useAuth();
  const [data, setData] = useState<{ order: Order; nextStatuses: string[]; courierDemo: boolean; customerOrders: number } | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [modal, setModal] = useState<'cancel' | 'return' | 'refund' | 'ship' | null>(null);
  const [text, setText] = useState('');
  const [amount, setAmount] = useState('');
  const [ref, setRef] = useState('');
  const [returnQty, setReturnQty] = useState<Record<string, number>>({});
  const [couriers, setCouriers] = useState<Courier[] | null>(null);
  const [courierId, setCourierId] = useState<number | undefined>();
  const [warehouseId, setWarehouseId] = useState('');
  const [returnWarehouseId, setReturnWarehouseId] = useState('');
  const [pkg, setPkg] = useState({ weightKg: '', length: '', breadth: '', height: '' });
  const [ratesLoading, setRatesLoading] = useState(false);
  const [chargeableKg, setChargeableKg] = useState<number | null>(null);
  const [ratesError, setRatesError] = useState('');
  const ratesSeq = useRef(0);
  const [busy, setBusy] = useState(false);
  const load = () => api.get(`/admin/orders/${id}`).then((r) => setData(r.data));
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  useEffect(() => {
    if (modal !== 'ship' || !id) return;
    const seq = ++ratesSeq.current;
    const w = Number(pkg.weightKg);
    const l = Number(pkg.length);
    const b = Number(pkg.breadth);
    const h = Number(pkg.height);
    const timer = window.setTimeout(async () => {
      setRatesLoading(true);
      setRatesError('');
      try {
        const q = new URLSearchParams();
        if (w >= 0.05) q.set('weightKg', String(w));
        if (l >= 0.5 && b >= 0.5 && h >= 0.5) {
          q.set('length', String(l));
          q.set('breadth', String(b));
          q.set('height', String(h));
        }
        const r = await api.get(`/admin/orders/${id}/couriers${q.toString() ? `?${q}` : ''}`);
        if (ratesSeq.current !== seq) return;
        const list: Courier[] = r.data.couriers || [];
        setCouriers(list);
        setChargeableKg(typeof r.data.chargeableWeightKg === 'number' ? r.data.chargeableWeightKg : null);
        setCourierId((prev) => (prev !== undefined && list.some((c) => c.courierId === prev) ? prev : undefined));
      } catch (e) {
        if (ratesSeq.current !== seq) return;
        setRatesError(errorMessage(e));
        setCouriers([]);
      } finally {
        if (ratesSeq.current === seq) setRatesLoading(false);
      }
    }, 500);
    return () => window.clearTimeout(timer);
  }, [modal, id, pkg.weightKg, pkg.length, pkg.breadth, pkg.height]);
  if (!data) return <Loading />;
  const o = data.order;

  const run = async (fn: () => Promise<unknown>) => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const res = (await fn()) as { data?: { refundError?: string; pickupError?: string; message?: string } } | undefined;
      setModal(null);
      setText('');
      setAmount('');
      setRef('');
      await load();
      if (res?.data?.refundError) setError(`Order cancelled, but auto-refund failed: ${res.data.refundError}`);
      else if (res?.data?.pickupError) setError(`Shipment & AWB created, but pickup scheduling failed: ${res.data.pickupError}`);
      else if (res?.data?.message) setNotice(res.data.message);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const openShip = () => {
    const locWh = typeof o.location === 'object' && o.location ? o.location.shipwayWarehouseId || '' : '';
    setCouriers(null);
    setCourierId(undefined);
    setWarehouseId(locWh);
    setReturnWarehouseId(locWh);
    setChargeableKg(null);
    setRatesError('');
    setPkg({ weightKg: String(o.shipment?.weightKg || 0.5), length: '', breadth: '', height: '' });
    setModal('ship');
  };
  const pushWithoutAwb = () => {
    if (!confirm(`Push order ${o.number} to Shipway without generating an AWB? It will appear in "New / Unassigned".`)) return;
    run(() =>
      api.post(`/admin/orders/${id}/ship`, {
        autoGenerateAWB: false,
        weightKg: num(pkg.weightKg) || o.shipment?.weightKg || 0.5,
        length: num(pkg.length),
        breadth: num(pkg.breadth),
        height: num(pkg.height),
      }),
    );
  };
  const num = (s: string) => (s ? Number(s) : undefined);

  return (
    <div>
      <PageTitle title={`Order ${o.number}`}>
        <button className="btn-outline" onClick={() => downloadFile(`/admin/orders/${o._id}/invoice`, `invoice-${o.number}.pdf`)}>
          Invoice PDF
        </button>
        {safeHttpUrl(o.shipment?.labelUrl) && (
          <a className="btn-outline" href={safeHttpUrl(o.shipment?.labelUrl)!} target="_blank" rel="noopener noreferrer">
            Shipping label
          </a>
        )}
      </PageTitle>
      {notice && (
        <div className="mb-3">
          <Alert kind="success">{notice}</Alert>
        </div>
      )}
      {error && (
        <div className="mb-3">
          <Alert>{error}</Alert>
        </div>
      )}
      <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
        <div className="space-y-5">
          {/* Status & Actions */}
          <div className="card rounded-2xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge status={o.status} />
                <Badge status={o.paymentStatus}>
                  {o.paymentMethod.toUpperCase()} · {label(o.paymentStatus)}
                </Badge>
              </div>
              <span className="text-xs font-medium text-slate-500">Placed {dateTime(o.createdAt)}</span>
            </div>
            {o.returnRequest?.reason && o.status === 'return_requested' && (
              <div className="mt-4">
                <Alert kind="warn">Return requested: {o.returnRequest.reason}</Alert>
              </div>
            )}
            {o.shipment?.providerOrderId && !o.shipment?.awb && (
              <div className="mt-4">
                <Alert kind="info">
                  Pushed to Shipway (New / Unassigned — no AWB yet) · Ref: <span className="font-mono font-semibold">{o.shipment.providerOrderId}</span>
                </Alert>
              </div>
            )}
            <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4 empty:hidden">
              {can('orders.manage') &&
                data.nextStatuses
                  .filter((s) => !['cancelled', 'returned'].includes(s) && !(o.status === 'return_requested' && s === 'delivered'))
                  .map((s) => (
                    <button key={s} className="btn-dark btn-sm" disabled={busy} onClick={() => run(() => api.post(`/admin/orders/${id}/status`, { status: s }))}>
                      Mark {label(s)}
                    </button>
                  ))}
              {can('shipping.manage') && ['placed', 'confirmed', 'packed'].includes(o.status) && !o.shipment?.awb && (
                <>
                  <button className="btn-primary btn-sm" disabled={busy} onClick={openShip}>
                    Ship with Shipway (Auto AWB)
                  </button>
                  <button className="btn-outline btn-sm" disabled={busy} onClick={pushWithoutAwb}>
                    Push Order (Without AWB)
                  </button>
                </>
              )}
              {can('shipping.manage') && o.shipment?.awb && !o.shipment.pickupScheduled && (
                <button className="btn-outline btn-sm" onClick={() => run(() => api.post(`/admin/orders/${id}/pickup`))}>
                  Schedule pickup
                </button>
              )}
              {can('shipping.manage') && o.shipment?.awb && !data.courierDemo && (
                <button className="btn-outline btn-sm" onClick={() => run(() => api.post(`/admin/orders/${id}/track`))}>
                  Refresh tracking
                </button>
              )}
              {can('orders.manage') && ['pending_payment', 'placed', 'confirmed', 'packed'].includes(o.status) && (
                <button className="btn-outline btn-sm text-red-600" onClick={() => setModal('cancel')}>
                  Cancel order
                </button>
              )}
              {can('orders.manage') && ['return_requested', 'delivered'].includes(o.status) && (
                <button className="btn-outline btn-sm" onClick={() => (setReturnQty(Object.fromEntries(o.items.map((i) => [i.sku, i.qty - (i.returnedQty || 0)]))), setModal('return'))}>
                  Receive return
                </button>
              )}
              {can('orders.manage') && o.status === 'return_requested' && (
                <button className="btn-outline btn-sm" onClick={() => { const note = prompt('Reason for rejecting the return'); if (note) run(() => api.post(`/admin/orders/${id}/reject-return`, { note })); }}>
                  Reject return
                </button>
              )}
              {can('orders.manage') && ['paid', 'partially_refunded'].includes(o.paymentStatus) && (
                <button className="btn-outline btn-sm" onClick={() => setModal('refund')}>
                  Refund
                </button>
              )}
            </div>
          </div>

          {/* Shipment */}
          {o.shipment?.awb && (
            <div className="card rounded-2xl p-5 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2.5">
                  <h2 className="text-sm font-bold text-slate-900">Shipment Details</h2>
                  {o.shipment.status && (
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-slate-700">
                      {o.shipment.status}
                    </span>
                  )}
                </div>
                {safeHttpUrl(o.shipment.trackingUrl) && (
                  <a className="link text-xs font-medium" href={safeHttpUrl(o.shipment.trackingUrl)!} target="_blank" rel="noopener noreferrer">
                    Public tracking page ↗
                  </a>
                )}
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-xl bg-slate-50/80 px-3 py-2.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Courier</div>
                  <div className="mt-0.5 font-semibold text-slate-900">{o.shipment.courier || '—'}</div>
                </div>
                <div className="rounded-xl bg-slate-50/80 px-3 py-2.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">AWB Number</div>
                  <div className="mt-0.5 break-all font-mono text-xs font-bold text-slate-900">{o.shipment.awb}</div>
                </div>
                <div className="rounded-xl bg-slate-50/80 px-3 py-2.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Shipway ID</div>
                  <div className="mt-0.5 break-all font-mono text-xs font-medium text-slate-700">{o.shipment.providerOrderId || o.shipment.shipmentId || '—'}</div>
                </div>
                <div className="rounded-xl bg-slate-50/80 px-3 py-2.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Pickup</div>
                  <div className={`mt-0.5 text-xs font-semibold ${o.shipment.pickupScheduled ? 'text-emerald-700' : 'text-amber-700'}`}>
                    {o.shipment.pickupScheduled ? 'Scheduled' : 'Not scheduled'}
                  </div>
                </div>
              </div>
              {o.shipment.etd && <div className="mt-2.5 text-xs text-slate-500">Estimated delivery: <b className="text-slate-700">{o.shipment.etd}</b></div>}

              {data.courierDemo && can('shipping.manage') && (
                <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-amber-200/80 bg-amber-50/80 px-3 py-2.5">
                  <span className="mr-1 text-xs font-semibold text-amber-800">Demo courier · simulate scan:</span>
                  {['PICKED UP', 'IN TRANSIT', 'OUT FOR DELIVERY', 'DELIVERED', 'RTO DELIVERED'].map((s) => (
                    <button key={s} className="btn-outline btn-sm bg-white" disabled={busy} onClick={() => run(() => api.post(`/admin/orders/${id}/demo-courier`, { status: s }))}>
                      {s}
                    </button>
                  ))}
                </div>
              )}

              {o.shipment.events && o.shipment.events.length > 0 && (
                <div className="mt-4 border-t border-slate-100 pt-4">
                  <div className="mb-3 text-[11px] font-semibold uppercase tracking-wide text-slate-400">Tracking History</div>
                  <ol className="relative space-y-3 border-l border-slate-200 pl-4">
                    {[...o.shipment.events].reverse().map((e, i) => (
                      <li key={i} className="relative flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 text-xs">
                        <span className={`absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full ring-2 ring-white ${i === 0 ? 'bg-brand-600' : 'bg-slate-300'}`} />
                        <div>
                          <span className={`font-semibold ${i === 0 ? 'text-slate-900' : 'text-slate-700'}`}>{e.status}</span>
                          {e.location && <span className="ml-1.5 text-slate-500">· {e.location}</span>}
                        </div>
                        <span className="whitespace-nowrap text-[11px] text-slate-400">{dateTime(e.at)}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </div>
          )}

          {/* Items & Summary */}
          <div className="card overflow-hidden rounded-2xl">
            <div className="border-b border-slate-100 px-5 py-3.5">
              <h2 className="text-sm font-bold text-slate-900">Order Items ({o.items.reduce((s, i) => s + i.qty, 0)})</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>SKU</th>
                    <th>Qty</th>
                    <th className="text-right">Price</th>
                    <th className="text-right">Disc.</th>
                    <th className="text-right">GST</th>
                    <th className="text-right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {o.items.map((i) => (
                    <tr key={i.sku}>
                      <td>
                        <div className="font-medium text-slate-900">{i.name}</div>
                        {i.variant && <div className="text-xs text-slate-500">{i.variant}</div>}
                      </td>
                      <td className="font-mono text-xs text-slate-600">{i.sku}</td>
                      <td>
                        <span className="font-medium text-slate-900">{i.qty}</span>
                        {i.returnedQty ? <div className="mt-0.5 inline-block rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700">{i.returnedQty} returned</div> : null}
                      </td>
                      <td className="text-right">{inr(i.price)}</td>
                      <td className="text-right text-slate-500">{i.discount ? inr(i.discount) : '—'}</td>
                      <td className="text-right text-xs text-slate-600">
                        {i.gstRate}% ({inr(i.tax)})
                      </td>
                      <td className="text-right font-semibold text-slate-900">{inr(i.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex justify-end border-t border-slate-100 bg-slate-50/60 px-5 py-4">
              <div className="w-full max-w-xs space-y-1.5 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span className="font-medium text-slate-800">{inr(o.subtotal)}</span>
                </div>
                {o.discount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Discount {o.couponCode && `(${o.couponCode})`}</span>
                    <span>−{inr(o.discount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-slate-600">
                  <span>Shipping</span>
                  <span className="font-medium text-slate-800">{o.shippingCharge === 0 ? 'Free' : inr(o.shippingCharge)}</span>
                </div>
                {o.codCharge > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>COD charge</span>
                    <span className="font-medium text-slate-800">{inr(o.codCharge)}</span>
                  </div>
                )}
                <div className="flex justify-between text-xs text-slate-500">
                  <span>GST included ({o.interState ? 'IGST' : 'CGST+SGST'})</span>
                  <span>{inr(o.taxTotal)}</span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-slate-900">
                  <span>Total</span>
                  <span>{inr(o.total)}</span>
                </div>
                {(o.refundedTotal || 0) > 0 && (
                  <div className="flex justify-between rounded-lg bg-rose-50 px-2.5 py-1.5 text-sm font-semibold text-rose-700">
                    <span>Refunded</span>
                    <span>{inr(o.refundedTotal)}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Right Sidebar */}
        <div className="space-y-5">
          {/* Customer */}
          <div className="card rounded-2xl p-5 text-sm">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Customer</span>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">{data.customerOrders} order{data.customerOrders === 1 ? '' : 's'}</span>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-100 text-sm font-bold text-brand-700">
                {(o.customer?.name || 'C').trim().charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="truncate font-semibold text-slate-900">{o.customer?.name || 'Customer'}</div>
                {o.customer?.email && <div className="truncate text-xs text-slate-500">{o.customer.email}</div>}
              </div>
            </div>
            {o.customer?.mobile && (
              <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                <span className="text-slate-400">Phone</span>
                <span className="font-medium text-slate-800">{o.customer.mobile}</span>
              </div>
            )}
          </div>

          {/* Ship To */}
          <div className="card rounded-2xl p-5 text-sm">
            <div className="mb-3 text-[11px] font-bold uppercase tracking-wider text-slate-400">Ship To</div>
            {o.shippingAddress && (
              <div className="space-y-1 text-slate-700">
                <div className="font-semibold text-slate-900">
                  {o.shippingAddress.name}
                  {o.shippingAddress.phone && <span className="ml-1.5 font-normal text-slate-500">· {o.shippingAddress.phone}</span>}
                </div>
                <div className="text-xs leading-relaxed text-slate-600">
                  {[o.shippingAddress.line1, o.shippingAddress.line2, o.shippingAddress.landmark].filter(Boolean).join(', ')}
                </div>
                <div className="text-xs font-medium text-slate-800">
                  {o.shippingAddress.city}, {o.shippingAddress.state} – {o.shippingAddress.pincode}
                </div>
              </div>
            )}
            {typeof o.location === 'object' && (
              <div className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#FAF3EF] px-2.5 py-1 text-[11px] font-semibold text-[#C6522C]">
                ● Fulfilled from {o.location.name}
              </div>
            )}
            {o.note && (
              <div className="mt-3 rounded-xl border border-slate-200/80 bg-slate-50 px-3 py-2 text-xs text-slate-700">
                <span className="font-semibold text-slate-500">Note: </span>
                {o.note}
              </div>
            )}
          </div>

          {/* Refunds */}
          {o.refunds && o.refunds.length > 0 && (
            <div className="card rounded-2xl p-5 text-sm">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Refunds</span>
                <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">{inr(o.refundedTotal)}</span>
              </div>
              <div className="space-y-2.5">
                {o.refunds.map((r, i) => (
                  <div key={i} className="rounded-xl border border-rose-100 bg-rose-50/50 p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-rose-700">{inr(r.amount)}</span>
                      <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-600 ring-1 ring-slate-200">
                        {r.method}
                      </span>
                    </div>
                    {r.reason && <div className="mt-1 font-medium text-slate-700">{r.reason}</div>}
                    {r.ref && <div className="mt-1 break-all font-mono text-[11px] text-slate-500">Ref: {r.ref}</div>}
                    <div className="mt-1 text-[11px] text-slate-400">{dateTime(r.at)}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Timeline */}
          <div className="card rounded-2xl p-5 text-sm">
            <div className="mb-4 text-[11px] font-bold uppercase tracking-wider text-slate-400">Order Timeline</div>
            <ol className="relative space-y-4">
              {o.timeline.map((t, i) => {
                const isPaidOnline = o.paymentMethod === 'razorpay' && ['paid', 'partially_refunded', 'refunded'].includes(o.paymentStatus);
                const displayStatus = t.status === 'pending_payment' && isPaidOnline ? 'payment_paid' : t.status;
                const displayNote = t.status === 'pending_payment' && isPaidOnline ? 'Paid online via Razorpay' : t.note;
                const isLatest = i === o.timeline.length - 1;
                const isError = displayStatus === 'cancelled' || displayStatus === 'refund_failed';
                const isPending = displayStatus === 'pending_payment';
                const dotColor = isError
                  ? 'bg-rose-500 border-rose-500 text-white'
                  : isPending
                    ? 'bg-white border-slate-300 text-slate-400'
                    : 'bg-[#C6522C] border-[#C6522C] text-white';
                const lineColor = isPending ? 'bg-slate-200' : isError ? 'bg-rose-300' : 'bg-[#C6522C]';
                return (
                  <li key={i} className="relative pl-7 text-xs">
                    {!isLatest && <span className={`absolute bottom-[-18px] left-[8px] top-5 w-0.5 transition-colors duration-300 ${lineColor}`} />}
                    <span
                      className={`absolute left-0 top-0.5 flex h-[18px] w-[18px] items-center justify-center rounded-full border-2 text-[9px] font-bold leading-none transition-all duration-300 ${dotColor} ${
                        isLatest ? (isError ? 'ring-4 ring-rose-500/20' : isPending ? 'ring-4 ring-slate-200' : 'ring-4 ring-[#C6522C]/20') : ''
                      }`}
                    >
                      {isPending ? '' : isError ? '!' : '✓'}
                    </span>
                    <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                      <span className={`font-semibold ${isPending ? 'text-slate-500' : 'text-slate-900'}`}>{label(displayStatus)}</span>
                      <span className="whitespace-nowrap text-[11px] text-slate-400">{dateTime(t.at)}</span>
                    </div>
                    {displayNote && <div className="mt-0.5 break-words leading-relaxed text-slate-600">{displayNote}</div>}
                    {typeof t.by === 'object' && t.by?.name && (
                      <div className="mt-1 inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
                        by {t.by.name}
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
            {can('orders.manage') && (
              <div className="mt-4 flex gap-2 border-t border-slate-100 pt-3">
                <input className="input" placeholder="Add internal note" value={text} onChange={(e) => setText(e.target.value)} />
                <button className="btn-outline btn-sm shrink-0" disabled={!text.trim() || Boolean(modal)} onClick={() => run(() => api.post(`/admin/orders/${id}/note`, { note: text }))}>
                  Add
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      <Modal title="Cancel order" open={modal === 'cancel'} onClose={() => setModal(null)}>
        <Field label="Reason (shown to the customer)">
          <input className="input" value={text} onChange={(e) => setText(e.target.value)} />
        </Field>
        {o.paymentStatus === 'paid' && o.paymentMethod === 'razorpay' && <p className="mt-2 text-xs text-slate-500">The full amount will be refunded via Razorpay. Stock is returned to {typeof o.location === 'object' ? o.location.name : 'the warehouse'}.</p>}
        <button className="btn-danger mt-4" disabled={busy || text.trim().length < 3} onClick={() => run(() => api.post(`/admin/orders/${id}/cancel`, { reason: text }))}>
          Cancel order
        </button>
      </Modal>

      <Modal title="Receive return" open={modal === 'return'} onClose={() => setModal(null)}>
        <p className="mb-2 text-sm text-slate-600">Received items go back into stock. Refund is calculated from the line value; override it if needed.</p>
        {o.items.map((i) => (
          <div key={i.sku} className="flex items-center justify-between py-1 text-sm">
            <span>
              {i.name} <span className="text-xs text-slate-500">{i.sku}</span>
            </span>
            <input className="input w-20" type="number" min={0} max={i.qty - (i.returnedQty || 0)} value={returnQty[i.sku] ?? 0} onChange={(e) => setReturnQty({ ...returnQty, [i.sku]: Number(e.target.value) })} />
          </div>
        ))}
        <div className="mt-3 grid grid-cols-2 gap-3">
          <Field label="Refund amount (blank = auto)">
            <input className="input" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </Field>
          {o.paymentMethod === 'cod' && (
            <Field label="Refund reference (UPI/bank)">
              <input className="input" value={ref} onChange={(e) => setRef(e.target.value)} />
            </Field>
          )}
        </div>
        <button
          className="btn-primary mt-4"
          disabled={busy}
          onClick={() =>
            run(() =>
              api.post(`/admin/orders/${id}/return`, {
                items: Object.entries(returnQty)
                  .filter(([, q]) => q > 0)
                  .map(([sku, qty]) => ({ sku, qty })),
                refundAmount: amount ? Number(amount) : undefined,
                refundRef: ref,
              }),
            )
          }
        >
          Confirm return
        </button>
      </Modal>

      <Modal title="Refund" open={modal === 'refund'} onClose={() => setModal(null)}>
        <div className="space-y-3">
          <Field label={`Amount (max ${inr(o.total - (o.refundedTotal || 0))})`}>
            <input className="input" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </Field>
          <Field label="Reason">
            <input className="input" value={text} onChange={(e) => setText(e.target.value)} />
          </Field>
          {o.paymentMethod !== 'razorpay' && (
            <Field label="Reference (UPI/bank transfer)">
              <input className="input" value={ref} onChange={(e) => setRef(e.target.value)} />
            </Field>
          )}
          <button className="btn-primary" disabled={busy || !Number(amount) || text.trim().length < 3} onClick={() => run(() => api.post(`/admin/orders/${id}/refund`, { amount: Number(amount), reason: text, ref }))}>
            Refund {o.paymentMethod === 'razorpay' ? 'via Razorpay' : '(record manual refund)'}
          </button>
        </div>
      </Modal>

      <Modal title="Create Shipway shipment" open={modal === 'ship'} onClose={() => setModal(null)} wide>
        {data.courierDemo && (
          <div className="mb-3">
            <Alert kind="warn">Demo mode: Shipway credentials are not configured, so the AWB is simulated.</Alert>
          </div>
        )}
        <div className="mb-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Field label="Weight (kg)">
            <input className="input" type="number" step="0.1" min="0.05" value={pkg.weightKg} onChange={(e) => setPkg({ ...pkg, weightKg: e.target.value })} />
          </Field>
          {(['length', 'breadth', 'height'] as const).map((k) => (
            <Field key={k} label={`${k} (cm)`}>
              <input className="input" type="number" step="1" min="0.5" placeholder="auto" value={pkg[k]} onChange={(e) => setPkg({ ...pkg, [k]: e.target.value })} />
            </Field>
          ))}
        </div>
        <div className="mb-3 flex min-h-5 flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            {chargeableKg !== null ? (
              <>
                Chargeable weight: <b className="text-slate-700">{chargeableKg} kg</b>
                {num(pkg.length) && num(pkg.breadth) && num(pkg.height) && chargeableKg > (num(pkg.weightKg) || 0.5) ? ' (volumetric L×B×H ÷ 5000)' : ''}
              </>
            ) : (
              'Changing weight or box size auto-refreshes courier rates.'
            )}
          </span>
          {ratesLoading && couriers !== null && <span className="font-medium text-brand-700">Updating rates…</span>}
        </div>
        {ratesError && (
          <div className="mb-3">
            <Alert>{ratesError}</Alert>
          </div>
        )}
        <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Warehouse ID (for Auto AWB)" hint="Numeric Shipway pickup warehouse ID">
            <input className="input" placeholder="e.g. 6430" value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)} />
          </Field>
          <Field label="Return Warehouse ID (for Auto AWB)" hint="Numeric Shipway return/RTO warehouse ID">
            <input className="input" placeholder="e.g. 6430" value={returnWarehouseId} onChange={(e) => setReturnWarehouseId(e.target.value)} />
          </Field>
        </div>
        {!couriers ? (
          <Loading />
        ) : couriers.length === 0 ? (
          <Empty>No courier serves this pincode.</Empty>
        ) : (
          <div className="max-h-[42vh] overflow-auto rounded-xl border border-slate-200">
            <table className="table">
              <thead className="sticky top-0 z-10 bg-slate-50">
                <tr>
                  <th></th>
                  <th>Courier</th>
                  <th>Rate</th>
                  <th>Delivery</th>
                  <th>COD</th>
                </tr>
              </thead>
              <tbody>
                {couriers.map((c) => (
                  <tr key={c.courierId} className={`cursor-pointer ${courierId === c.courierId ? 'bg-brand-50/60' : ''}`} onClick={() => setCourierId(c.courierId)}>
                    <td>
                      <input type="radio" checked={courierId === c.courierId} readOnly />
                    </td>
                    <td>
                      <div className="font-medium text-slate-900">{c.name}</div>
                      <div className="text-[11px] text-slate-500">carrier_id: {c.courierId}</div>
                    </td>
                    <td>{inr(c.rate)}</td>
                    <td>
                      {c.estimatedDays} days {c.etd && <span className="text-xs text-slate-500">({c.etd})</span>}
                    </td>
                    <td>{c.cod ? 'Yes' : 'No'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            className="btn-primary w-full sm:w-auto"
            disabled={
              busy ||
              ratesLoading ||
              !couriers?.length ||
              (!data.courierDemo && (!courierId || !warehouseId.trim() || !returnWarehouseId.trim()))
            }
            onClick={() =>
              run(() =>
                api.post(`/admin/orders/${id}/ship`, {
                  autoGenerateAWB: true,
                  carrier_id: courierId,
                  warehouse_id: warehouseId.trim() || undefined,
                  return_warehouse_id: returnWarehouseId.trim() || undefined,
                  weightKg: num(pkg.weightKg),
                  length: num(pkg.length),
                  breadth: num(pkg.breadth),
                  height: num(pkg.height),
                  schedulePickup: true,
                }),
              )
            }
          >
            {busy ? 'Creating…' : 'Ship with Shipway (Auto AWB)'}
          </button>
          <button
            type="button"
            className="btn-outline w-full sm:w-auto"
            disabled={busy}
            onClick={pushWithoutAwb}
          >
            Push Order (Without AWB)
          </button>
        </div>
      </Modal>
    </div>
  );
}
