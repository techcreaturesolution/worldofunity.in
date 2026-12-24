import { useEffect, useState, type FormEvent } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Alert, Badge, Empty, Field, Loading, Modal, PasswordInput } from '../../components/ui';
import { api, downloadFile, errorMessage } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useCart } from '../../lib/cart';
import { date, dateTime, imgUrl, INDIAN_STATES, inr, label, off } from '../../lib/format';
import type { Address, Order, Product } from '../../lib/types';
import { payOrder } from '../../lib/payOrder';
import { cleanAddress, digitsOnly, safeHttpUrl, validateAddress, validatePassword } from '../../lib/validate';
import { useWishlist } from '../../lib/wishlist';

export function AccountLayout() {
  const { user, loading } = useAuth();
  const { pathname } = useLocation();
  if (loading) return <Loading />;
  if (!user) return <Navigate to="/login?next=/account" replace />;
  if (user.kind !== 'customer') return <Navigate to="/admin" replace />;
  const isOrderDetail = /^\/account\/orders\/[^/]+/.test(pathname);
  const initials = user.name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  const link = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
      isActive ? 'bg-[#C6522C] text-white shadow-sm' : 'text-slate-700 hover:bg-[#FAF3EF] hover:text-[#C6522C]'
    }`;
  return (
    <div className={`mx-auto grid items-start gap-6 px-4 py-8 md:grid-cols-[240px_1fr] ${isOrderDetail ? 'max-w-[1440px]' : 'max-w-6xl'}`}>
      <aside className={`h-fit rounded-2xl border border-[#E5D7CE] bg-white p-3 shadow-sm md:sticky md:top-24 ${isOrderDetail ? '' : 'md:mt-12'}`}>
        <div className="mb-3 flex items-center gap-3 border-b border-slate-100 px-2 pb-3 pt-1">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#C6522C] text-sm font-bold text-white">
            {initials}
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-bold text-slate-900">{user.name}</div>
            <div className="truncate text-xs text-slate-500">{user.email}</div>
          </div>
        </div>
        <nav className="space-y-1">
          <NavLink to="/account" end className={link}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 shrink-0">
              <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
              <path d="M3 6h18" />
              <path d="M16 10a4 4 0 0 1-8 0" />
            </svg>
            My orders
          </NavLink>
          <NavLink to="/account/addresses" className={link}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 shrink-0">
              <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
              <circle cx="12" cy="10" r="3" />
            </svg>
            Addresses
          </NavLink>
          <NavLink to="/account/wishlist" className={link}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 shrink-0">
              <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
            </svg>
            Wishlist
          </NavLink>
          <NavLink to="/account/profile" className={link}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 shrink-0">
              <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
            Profile &amp; password
          </NavLink>
        </nav>
      </aside>
      <section className="min-w-0">
        <Outlet />
      </section>
    </div>
  );
}

export function MyOrders() {
  const [orders, setOrders] = useState<Order[] | null>(null);
  useEffect(() => {
    api.get('/orders').then((r) => setOrders(r.data.orders));
  }, []);
  if (!orders) return <Loading />;
  if (!orders.length)
    return (
      <Empty>
        You have not placed any orders yet.{' '}
        <Link to="/" className="link">
          Start shopping
        </Link>
      </Empty>
    );
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">My orders</h1>
        <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-600 ring-1 ring-[#E5D7CE]">{orders.length} order(s)</span>
      </div>
      {orders.map((o) => (
        <Link key={o._id} to={`/account/orders/${o._id}`} className="group flex items-center gap-4 rounded-2xl border border-[#E5D7CE] bg-white p-4 shadow-sm transition hover:border-[#C6522C] hover:shadow-md">
          <div className="flex -space-x-3">
            {o.items.slice(0, 3).map((i, k) => (
              <div key={k} className="h-14 w-14 overflow-hidden rounded-xl border-2 border-white bg-[#FAF3EF] shadow-sm">
                {i.image && <img src={imgUrl(i.image, 160)} alt="" className="h-full w-full object-cover object-top" loading="lazy" decoding="async" />}
              </div>
            ))}
          </div>
          <div className="min-w-0 flex-1 text-sm">
            <div className="font-bold text-slate-900 transition-colors group-hover:text-[#C6522C]">{o.number}</div>
            <div className="mt-0.5 text-xs text-slate-500">
              {date(o.createdAt)} · {o.items.reduce((s, i) => s + i.qty, 0)} item(s)
            </div>
          </div>
          <div className="text-right text-sm">
            <div className="mb-1 text-base font-extrabold text-slate-900">{inr(o.total)}</div>
            <Badge status={o.status} />
          </div>
        </Link>
      ))}
    </div>
  );
}

const STEPS = ['placed', 'confirmed', 'packed', 'shipped', 'out_for_delivery', 'delivered'];

export function MyOrder() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const [data, setData] = useState<{ order: Order; canCancel: boolean; canReturn: boolean; canRetryPayment: boolean } | null>(null);
  const [error, setError] = useState(params.get('payment') === 'failed' ? `Payment was not completed: ${params.get('reason') || ''}. You can retry below.` : '');
  const [modal, setModal] = useState<'cancel' | 'return' | null>(null);
  const [reason, setReason] = useState('');
  const load = () => api.get(`/orders/${id}`).then((r) => setData(r.data));
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  if (!data) return <Loading />;
  const o = data.order;
  const step = STEPS.indexOf(o.status);

  const act = async () => {
    try {
      await api.post(`/orders/${id}/${modal}`, { reason });
      setModal(null);
      setReason('');
      load();
    } catch (e) {
      setError(errorMessage(e));
    }
  };
  const retry = async () => {
    setError('');
    try {
      const r = await api.post(`/orders/${id}/pay`);
      await payOrder(o._id, r.data.razorpay, o.number);
      load();
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  return (
    <div className="space-y-4">
      {params.get('placed') && o.status !== 'pending_payment' && <Alert kind="success">Thank you! Your order {o.number} has been placed.</Alert>}
      {error && <Alert>{error}</Alert>}

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_330px]">
        {/* Column 2: Order Details */}
        <div className="min-w-0 space-y-5">
          {/* Order Header & Progress Tracker */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <Link to="/account" className="mb-1.5 inline-flex items-center gap-1 text-xs font-semibold text-[#C6522C] hover:underline">
              ← Back to my orders
            </Link>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-xl font-extrabold tracking-tight text-slate-900">Order {o.number}</h1>
              <span className="text-xs font-semibold text-slate-700">
                • {label(o.status)}
              </span>
              <span className="text-xs font-medium text-slate-500">
                {o.paymentMethod === 'cod' ? 'COD' : 'Online'} ({label(o.paymentStatus)})
              </span>
            </div>
            <div className="mt-1 text-xs text-slate-500">Placed on {dateTime(o.createdAt)}</div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {data.canRetryPayment && (
              <button className="btn-primary btn-sm" onClick={retry}>
                Pay {inr(o.total)}
              </button>
            )}
            {!['pending_payment', 'cancelled'].includes(o.status) && (
              <button
                type="button"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:border-slate-400 hover:bg-slate-50"
                onClick={() => downloadFile(`/orders/${o._id}/invoice`, `invoice-${o.number}.pdf`)}
              >
                Download invoice
              </button>
            )}
            {data.canCancel && (
              <button
                type="button"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-red-600 transition hover:border-red-300 hover:bg-red-50/40"
                onClick={() => setModal('cancel')}
              >
                Cancel order
              </button>
            )}
            {data.canReturn && (
              <button
                type="button"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:border-slate-400 hover:bg-slate-50"
                onClick={() => setModal('return')}
              >
                Request return
              </button>
            )}
          </div>
        </div>

        {/* Connected Progress Stepper */}
        {step >= 0 && (
          <div className="relative mt-6 pb-1">
            <div className="absolute left-[8.333%] right-[8.333%] top-3.5 h-1 rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-[#C6522C] transition-all duration-500"
                style={{ width: `${(step / (STEPS.length - 1)) * 100}%` }}
              />
            </div>
            <div className="relative grid grid-cols-6 gap-1">
              {STEPS.map((s, i) => {
                const done = i <= step;
                const current = i === step;
                return (
                  <div key={s} className="flex flex-col items-center text-center">
                    <div
                      className={`flex h-8 w-8 items-center justify-center rounded-full border-2 text-xs font-bold transition ${
                        done
                          ? 'border-[#C6522C] bg-[#C6522C] text-white shadow-sm'
                          : 'border-slate-200 bg-white text-slate-400'
                      } ${current ? 'ring-4 ring-[#C6522C]/20' : ''}`}
                    >
                      {done ? '✓' : i + 1}
                    </div>
                    <div className={`mt-2 text-[11px] leading-tight ${done ? 'font-bold text-slate-900' : 'font-medium text-slate-400'}`}>
                      {label(s)}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Shipment Tracking Banner */}
        {o.shipment?.awb && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5D7CE] bg-[#FAF3EF] px-4 py-3 text-sm">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white text-[#C6522C] ring-1 ring-[#E5D7CE]">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className="h-4 w-4">
                  <path d="M3 6h11v9H3V6Zm11 3h4l3 3v3h-7V9Z" />
                  <circle cx="6.5" cy="18.5" r="1.5" />
                  <circle cx="17.5" cy="18.5" r="1.5" />
                </svg>
              </span>
              <div>
                <div className="font-semibold text-slate-900">
                  {o.shipment.courier} · AWB <span className="font-mono">{o.shipment.awb}</span>
                </div>
                {o.shipment.etd && <div className="text-xs text-slate-500">Expected delivery: {o.shipment.etd}</div>}
              </div>
            </div>
            {safeHttpUrl(o.shipment.trackingUrl) && (
              <a href={safeHttpUrl(o.shipment.trackingUrl)!} target="_blank" rel="noopener noreferrer" className="btn-primary btn-sm">
                Track shipment ↗
              </a>
            )}
          </div>
        )}
      </div>

      {/* Order Items */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-3.5 text-sm font-bold text-slate-900">
          Items in this order ({o.items.reduce((s, item) => s + item.qty, 0)})
        </div>
        <div className="divide-y divide-slate-100">
          {o.items.map((i) => (
            <div key={i.sku} className="flex items-center gap-4 p-4 sm:px-5">
              <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                {i.image && <img src={imgUrl(i.image, 200)} alt={i.name} className="h-full w-full object-cover" loading="lazy" decoding="async" />}
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-bold text-slate-900">{i.name}</div>
                <div className="mt-1 text-xs text-slate-500">
                  {i.variant && <span>{i.variant} · </span>}
                  <span>Qty: {i.qty}</span>
                  {i.returnedQty ? <span className="text-rose-700"> · {i.returnedQty} returned</span> : null}
                </div>
              </div>
              <div className="text-right font-extrabold text-slate-900">{inr(i.total)}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Delivery Address & Price Summary */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 text-sm shadow-sm">
          <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FAF3EF] text-[#C6522C]">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4">
                <path d="M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10Z" />
                <circle cx="12" cy="11" r="2" />
              </svg>
            </span>
            <span className="text-sm font-bold text-slate-900">Delivery address</span>
          </div>
          {o.shippingAddress && (
            <div className="space-y-1 text-slate-600">
              <div className="font-bold text-slate-900">
                {o.shippingAddress.name} <span className="font-normal text-slate-500">· {o.shippingAddress.phone}</span>
              </div>
              <div>{[o.shippingAddress.line1, o.shippingAddress.line2, o.shippingAddress.landmark].filter(Boolean).join(', ')}</div>
              <div className="font-medium text-slate-800">
                {o.shippingAddress.city}, {o.shippingAddress.state} - {o.shippingAddress.pincode}
              </div>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 text-sm shadow-sm">
          <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FAF3EF] text-[#C6522C]">₹</span>
            <span className="text-sm font-bold text-slate-900">Order summary</span>
          </div>
          <div className="space-y-2 text-slate-600">
            <div className="flex justify-between">
              <span>Items subtotal</span>
              <span className="font-medium text-slate-900">{inr(o.subtotal)}</span>
            </div>
            {o.discount > 0 && (
              <div className="flex justify-between font-medium text-emerald-700">
                <span>Discount {o.couponCode && `(${o.couponCode})`}</span>
                <span>− {inr(o.discount)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span>Shipping</span>
              <span className="font-medium text-emerald-700">{o.shippingCharge ? inr(o.shippingCharge) : 'FREE'}</span>
            </div>
            {o.codCharge > 0 && (
              <div className="flex justify-between">
                <span>COD charge</span>
                <span className="font-medium text-slate-900">{inr(o.codCharge)}</span>
              </div>
            )}
            <div className="mt-2 flex items-center justify-between rounded-xl bg-[#FAF3EF] px-3.5 py-2.5 text-base font-extrabold text-slate-900">
              <span>Total</span>
              <span className="text-[#C6522C]">{inr(o.total)}</span>
            </div>
            {(o.refundedTotal || 0) > 0 && (
              <div className="flex justify-between pt-1 font-semibold text-rose-700">
                <span>Refunded</span>
                <span>{inr(o.refundedTotal)}</span>
              </div>
            )}
          </div>
        </div>
      </div>
        </div>

        {/* Column 3: Order Timeline */}
        <aside className="rounded-2xl border border-slate-200/80 bg-white p-5 text-sm shadow-sm xl:sticky xl:top-24">
          <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
            <span className="text-sm font-bold text-slate-900">Order timeline</span>
            <span className="rounded-full bg-[#FAF3EF] px-2 py-0.5 text-[11px] font-semibold text-[#C6522C]">{o.timeline.length}</span>
          </div>
          <ol className="relative space-y-4">
            {o.timeline.map((t, i) => {
              const isPaidOnline = o.paymentMethod === 'razorpay' && ['paid', 'partially_refunded', 'refunded'].includes(o.paymentStatus);
              const displayStatus = t.status === 'pending_payment' && isPaidOnline ? 'payment_paid' : t.status;
              const displayNote = t.status === 'pending_payment' && isPaidOnline ? 'Paid online via Razorpay' : t.note;
              const isLatest = i === o.timeline.length - 1;
              const isError = displayStatus === 'cancelled' || displayStatus === 'refund_failed';
              const isPending = displayStatus === 'pending_payment';
              const dot = isError
                ? 'bg-rose-500 border-rose-500 text-white'
                : isPending
                  ? 'bg-white border-slate-300 text-slate-400'
                  : 'bg-[#C6522C] border-[#C6522C] text-white';
              const lineColor = isPending ? 'bg-slate-200' : isError ? 'bg-rose-300' : 'bg-[#C6522C]';
              return (
                <li key={i} className="relative pl-8 text-xs">
                  {!isLatest && <span className={`absolute bottom-[-18px] left-[9px] top-5 w-0.5 transition-colors duration-300 ${lineColor}`} />}
                  <span
                    className={`absolute left-0 top-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 text-[10px] font-bold leading-none transition-all duration-300 ${dot} ${
                      isLatest ? (isError ? 'ring-4 ring-rose-500/20' : isPending ? 'ring-4 ring-slate-200' : 'ring-4 ring-[#C6522C]/20') : ''
                    }`}
                  >
                    {isPending ? '' : isError ? '!' : '✓'}
                  </span>
                  <div className={`font-bold ${isPending ? 'text-slate-500' : 'text-slate-900'}`}>{label(displayStatus)}</div>
                  {displayNote && <div className="mt-0.5 break-words leading-relaxed text-slate-600">{displayNote}</div>}
                  <div className="mt-1 text-[11px] text-slate-400">{dateTime(t.at)}</div>
                </li>
              );
            })}
          </ol>
        </aside>
      </div>

      <Modal title={modal === 'cancel' ? 'Cancel order' : 'Request a return'} open={Boolean(modal)} onClose={() => setModal(null)}>
        <Field label="Reason">
          <textarea className="input" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
        {modal === 'cancel' && o.paymentMethod === 'razorpay' && o.paymentStatus === 'paid' && <p className="mt-2 text-xs text-slate-500">The amount will be refunded to your original payment method.</p>}
        <button className="btn-primary mt-4" disabled={reason.trim().length < 3} onClick={act}>
          Submit
        </button>
      </Modal>
    </div>
  );
}

const blank: Address = { label: 'Home', name: '', phone: '', line1: '', line2: '', landmark: '', city: '', state: 'Gujarat', pincode: '', isDefault: false };

export function Addresses() {
  const [list, setList] = useState<Address[] | null>(null);
  const [edit, setEdit] = useState<Address | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    api.get('/account/profile').then((r) => setList(r.data.addresses));
  }, []);
  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!edit || saving) return;
    const addrErr = validateAddress(edit);
    if (addrErr) {
      setError(addrErr);
      return;
    }
    setSaving(true);
    try {
      const { _id, ...body } = cleanAddress(edit);
      const r = _id ? await api.put(`/account/addresses/${_id}`, body) : await api.post('/account/addresses', body);
      setList(r.data.addresses);
      setEdit(null);
      setError('');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };
  const del = async (id: string) => {
    if (!confirm('Delete this address?')) return;
    setList((await api.delete(`/account/addresses/${id}`)).data.addresses);
  };
  if (!list) return <Loading />;
  const f = (k: keyof Address) => ({ value: (edit?.[k] as string) || '', onChange: (e: { target: { value: string } }) => setEdit({ ...edit!, [k]: e.target.value }) });
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Saved addresses</h1>
        <button className="rounded-xl bg-[#C6522C] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#b04623]" onClick={() => (setError(''), setEdit({ ...blank }))}>
          + Add address
        </button>
      </div>
      <div className="space-y-4">
        {list.map((a) => (
          <div key={a._id} className="flex flex-col justify-between rounded-2xl border border-[#E5D7CE] bg-white p-5 text-sm shadow-sm transition hover:border-[#C6522C]">
            <div>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FAF3EF] text-[#C6522C]">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
                      <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
                      <circle cx="12" cy="10" r="3" />
                    </svg>
                  </span>
                  <span className="font-bold text-slate-900">{a.label || 'Address'}</span>
                  {a.isDefault && <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">Default</span>}
                </div>
                <div className="flex items-center gap-1.5 text-xs font-semibold">
                  <button
                    type="button"
                    title="Edit"
                    aria-label="Edit"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5D7CE] bg-[#FAF3EF]/60 text-[#C6522C] transition hover:border-[#C6522C] hover:bg-[#FAF3EF]"
                    onClick={() => (setError(''), setEdit({ ...a }))}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5">
                      <path d="M12 20h9" />
                      <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    title="Delete"
                    aria-label="Delete"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 bg-red-50/50 text-red-600 transition hover:border-red-300 hover:bg-red-50"
                    onClick={() => del(a._id!)}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5">
                      <path d="M3 6h18" />
                      <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                      <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                    </svg>
                  </button>
                </div>
              </div>
              <div className="font-semibold text-slate-900">{a.name}</div>
              <div className="mt-0.5 text-xs font-medium text-slate-500">{a.phone}</div>
              <p className="mt-2.5 text-xs leading-relaxed text-slate-600">
                {[a.line1, a.line2, a.landmark].filter(Boolean).join(', ')}
                <br />
                {a.city}, {a.state} – <span className="font-semibold text-slate-800">{a.pincode}</span>
              </p>
            </div>
          </div>
        ))}
      </div>
      {!list.length && <Empty>No saved addresses.</Empty>}
      <Modal title={edit?._id ? 'Edit address' : 'New address'} open={Boolean(edit)} onClose={() => setEdit(null)}>
        <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
          <Field label="Label">
            <input className="input" maxLength={30} {...f('label')} />
          </Field>
          <Field label="Full name">
            <input className="input" minLength={2} maxLength={80} required {...f('name')} />
          </Field>
          <Field label="Mobile">
            <input
              className="input"
              inputMode="numeric"
              maxLength={10}
              required
              value={edit?.phone || ''}
              onChange={(e) => setEdit({ ...edit!, phone: digitsOnly(e.target.value, 10) })}
            />
          </Field>
          <Field label="Pincode">
            <input
              className="input"
              inputMode="numeric"
              maxLength={6}
              required
              value={edit?.pincode || ''}
              onChange={(e) => setEdit({ ...edit!, pincode: digitsOnly(e.target.value, 6) })}
            />
          </Field>
          <Field label="Address line 1" className="sm:col-span-2">
            <input className="input" minLength={3} maxLength={200} required {...f('line1')} />
          </Field>
          <Field label="Address line 2">
            <input className="input" maxLength={200} {...f('line2')} />
          </Field>
          <Field label="Landmark">
            <input className="input" maxLength={100} {...f('landmark')} />
          </Field>
          <Field label="City">
            <input className="input" minLength={2} maxLength={80} required {...f('city')} />
          </Field>
          <Field label="State">
            <select className="input" {...f('state')}>
              {INDIAN_STATES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </Field>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={Boolean(edit?.isDefault)} onChange={(e) => setEdit({ ...edit!, isDefault: e.target.checked })} /> Default address
          </label>
          {error && (
            <div className="sm:col-span-2">
              <Alert>{error}</Alert>
            </div>
          )}
          <button className="btn-primary sm:col-span-2" disabled={saving}>
            {saving ? 'Saving…' : 'Save'}
          </button>
        </form>
      </Modal>
    </div>
  );
}

export function Wishlist() {
  const [items, setItems] = useState<Product[] | null>(null);
  const cart = useCart();
  const { sync, toggle } = useWishlist();
  const nav = useNavigate();
  useEffect(() => {
    api.get('/account/wishlist').then((r) => {
      setItems(r.data.items);
      sync(Array.isArray(r.data.ids) ? r.data.ids : []);
    });
  }, [sync]);
  const remove = async (id: string) => {
    await toggle(id);
    setItems((prev) => (prev ? prev.filter((p) => p._id !== id) : prev));
  };
  const moveToBag = (p: Product) => {
    const v = [...p.variants].sort((a, b) => a.price - b.price)[0];
    const single = p.variants.length === 1 && !(p.optionNames || []).length;
    if (!single || !v) return nav(`/product/${p.slug}`);
    cart.add({ sku: v.sku, qty: 1, name: p.name, slug: p.slug, image: p.images[0] || '', variant: '', price: v.price, mrp: v.mrp });
    remove(p._id);
  };
  if (!items) return <Loading />;
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Wishlist</h1>
        <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-600 ring-1 ring-[#E5D7CE]">{items.length} saved</span>
      </div>
      {!items.length ? (
        <div className="rounded-2xl border border-[#E5D7CE] bg-white p-10 text-center shadow-sm">
          <div className="text-sm font-medium text-slate-500">Your wishlist is empty.</div>
          <Link to="/search" className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#C6522C] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#b04623]">
            Browse products →
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
          {items.map((p) => {
            const v = [...p.variants].sort((a, b) => a.price - b.price)[0];
            const discount = v ? off(v.mrp, v.price) : 0;
            const single = p.variants.length === 1 && !(p.optionNames || []).length;
            return (
              <div key={p._id} className="group flex flex-col overflow-hidden rounded-2xl border border-[#E5D7CE] bg-white shadow-sm transition hover:border-[#C6522C] hover:shadow-md">
                <Link to={`/product/${p.slug}`} className="relative aspect-[3/4] overflow-hidden bg-[#F4EFEA]">
                  {p.images?.[0] && <img src={imgUrl(p.images[0], 600)} alt={p.name} className="h-full w-full object-cover object-top transition duration-500 group-hover:scale-105" loading="lazy" decoding="async" />}
                  {discount > 0 && <span className="absolute left-3 top-3 rounded-full bg-[#C6522C] px-2.5 py-0.5 text-[11px] font-bold text-white">−{discount}%</span>}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      remove(p._id);
                    }}
                    title="Remove from wishlist"
                    aria-label="Remove from wishlist"
                    className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-[#C6522C] shadow-sm transition hover:scale-110"
                  >
                    <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4">
                      <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
                    </svg>
                  </button>
                </Link>
                <div className="flex flex-1 flex-col p-3.5">
                  <Link to={`/product/${p.slug}`} className="line-clamp-1 text-sm font-semibold text-slate-900 hover:text-[#C6522C]">
                    {p.name}
                  </Link>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="text-base font-extrabold text-slate-900">{inr(v?.price)}</span>
                    {discount > 0 && <span className="text-xs text-slate-400 line-through">{inr(v.mrp)}</span>}
                  </div>
                  <button
                    type="button"
                    onClick={() => moveToBag(p)}
                    className="mt-3 w-full rounded-xl bg-[#C6522C] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#b04623]"
                  >
                    {single ? 'Move to bag' : 'Choose options'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function Profile() {
  const { user, setSession, updateUser } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' });
  const [savingName, setSavingName] = useState(false);
  const [savingPw, setSavingPw] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const saveName = async () => {
    if (savingName) return;
    const cleanName = name.trim();
    if (cleanName.length < 2 || cleanName.length > 80) {
      setMsg({ kind: 'error', text: 'Full name must be between 2 and 80 characters' });
      return;
    }
    setSavingName(true);
    try {
      const r = await api.put('/account/profile', { name: cleanName });
      if (r.data?.user) {
        updateUser(r.data.user);
        setName(r.data.user.name);
      }
      setMsg({ kind: 'success', text: 'Profile updated' });
    } catch (e) {
      setMsg({ kind: 'error', text: errorMessage(e) });
    } finally {
      setSavingName(false);
    }
  };
  const savePw = async () => {
    if (savingPw) return;
    if (!pw.currentPassword) {
      setMsg({ kind: 'error', text: 'Enter your current password' });
      return;
    }
    const pwErr = validatePassword(pw.newPassword);
    if (pwErr) {
      setMsg({ kind: 'error', text: pwErr });
      return;
    }
    if (pw.newPassword === pw.currentPassword) {
      setMsg({ kind: 'error', text: 'New password must be different from current password' });
      return;
    }
    setSavingPw(true);
    try {
      await api.post('/auth/change-password', pw);
      if (user) setSession(user);
      setPw({ currentPassword: '', newPassword: '' });
      setMsg({ kind: 'success', text: 'Password changed' });
    } catch (e) {
      setMsg({ kind: 'error', text: errorMessage(e) });
    } finally {
      setSavingPw(false);
    }
  };
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight text-slate-900">Profile &amp; password</h1>
      {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
      <div className="grid items-stretch gap-5 md:grid-cols-2">
        <div className="flex flex-col justify-between rounded-2xl border border-[#E5D7CE] bg-white p-6 shadow-sm">
          <div className="space-y-4">
            <div className="flex items-center gap-3 border-b border-slate-100 pb-3.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FAF3EF] text-[#C6522C]">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
                  <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
              </span>
              <div>
                <h2 className="text-base font-bold text-slate-900">Personal details</h2>
                <p className="text-xs text-slate-500">Update your display name and contact info</p>
              </div>
            </div>
            <Field label="Full name">
              <input className="input focus:border-[#C6522C] focus:ring-[#C6522C]/15" minLength={2} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <div className="space-y-2 rounded-xl border border-[#E5D7CE]/70 bg-[#FAF3EF]/70 p-3.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-500">Email</span>
                <span className="font-semibold text-slate-800">{user?.email}</span>
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-[#E5D7CE]/60 pt-2">
                <span className="font-semibold text-slate-500">Mobile</span>
                <span className="font-semibold text-slate-800">{user?.mobile}</span>
              </div>
            </div>
          </div>
          <button disabled={savingName} className="mt-5 w-full rounded-xl bg-[#C6522C] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#b04623] disabled:opacity-60" onClick={saveName}>
            {savingName ? 'Saving…' : 'Save changes'}
          </button>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-[#E5D7CE] bg-white p-6 shadow-sm">
          <div className="space-y-4">
            <div className="flex items-center gap-3 border-b border-slate-100 pb-3.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FAF3EF] text-[#C6522C]">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
                  <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
              </span>
              <div>
                <h2 className="text-base font-bold text-slate-900">Security</h2>
                <p className="text-xs text-slate-500">Change your account password</p>
              </div>
            </div>
            <Field label="Current password">
              <PasswordInput className="focus:border-[#C6522C] focus:ring-[#C6522C]/15" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} />
            </Field>
            <Field label="New password" hint="At least 8 characters">
              <PasswordInput className="focus:border-[#C6522C] focus:ring-[#C6522C]/15" minLength={8} maxLength={100} value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} />
            </Field>
          </div>
          <button disabled={savingPw} className="mt-5 w-full rounded-xl bg-[#1A1816] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60" onClick={savePw}>
            {savingPw ? 'Updating…' : 'Change password'}
          </button>
        </div>
      </div>
    </div>
  );
}
