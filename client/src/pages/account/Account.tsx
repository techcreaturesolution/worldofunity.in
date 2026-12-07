import { useEffect, useState, type FormEvent } from 'react';
import { Link, NavLink, Navigate, Outlet, useParams, useSearchParams } from 'react-router-dom';
import ProductCard from '../../components/ProductCard';
import { Alert, Badge, Empty, Field, Loading, Modal } from '../../components/ui';
import { api, downloadFile, errorMessage, TOKEN_KEY } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { date, dateTime, INDIAN_STATES, inr, label } from '../../lib/format';
import type { Address, Order, Product } from '../../lib/types';
import { payOrder } from '../../lib/payOrder';

export function AccountLayout() {
  const { user, loading } = useAuth();
  if (loading) return <Loading />;
  if (!user) return <Navigate to="/login?next=/account" replace />;
  if (user.kind !== 'customer') return <Navigate to="/admin" replace />;
  const link = ({ isActive }: { isActive: boolean }) => `block rounded-lg px-3 py-2 text-sm ${isActive ? 'bg-brand-50 font-semibold text-brand-700' : 'hover:bg-slate-100'}`;
  return (
    <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 md:grid-cols-[200px_1fr]">
      <aside className="card h-fit p-2">
        <div className="px-3 py-2 text-sm font-semibold">{user.name}</div>
        <NavLink to="/account" end className={link}>
          My orders
        </NavLink>
        <NavLink to="/account/addresses" className={link}>
          Addresses
        </NavLink>
        <NavLink to="/account/wishlist" className={link}>
          Wishlist
        </NavLink>
        <NavLink to="/account/profile" className={link}>
          Profile &amp; password
        </NavLink>
      </aside>
      <section>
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
    <div className="space-y-3">
      <h1 className="text-xl font-bold">My orders</h1>
      {orders.map((o) => (
        <Link key={o._id} to={`/account/orders/${o._id}`} className="card flex items-center gap-4 p-4 hover:shadow-md">
          <div className="flex -space-x-3">
            {o.items.slice(0, 3).map((i, k) => (
              <div key={k} className="h-12 w-12 overflow-hidden rounded border-2 border-white bg-slate-100">
                {i.image && <img src={i.image} alt="" className="h-full w-full object-cover" />}
              </div>
            ))}
          </div>
          <div className="flex-1 text-sm">
            <div className="font-semibold">{o.number}</div>
            <div className="text-slate-500">
              {date(o.createdAt)} · {o.items.reduce((s, i) => s + i.qty, 0)} item(s)
            </div>
          </div>
          <div className="text-right text-sm">
            <div className="font-bold">{inr(o.total)}</div>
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
      <div className="card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-xl font-bold">Order {o.number}</h1>
            <div className="text-sm text-slate-500">Placed {dateTime(o.createdAt)}</div>
          </div>
          <div className="flex gap-2">
            <Badge status={o.status} />
            <Badge status={o.paymentStatus}>{o.paymentMethod === 'cod' ? 'COD' : 'Online'} · {label(o.paymentStatus)}</Badge>
          </div>
        </div>
        {step >= 0 && (
          <div className="mt-5 flex items-center">
            {STEPS.map((s, i) => (
              <div key={s} className="flex flex-1 flex-col items-center text-center text-[11px]">
                <div className={`h-3 w-3 rounded-full ${i <= step ? 'bg-green-600' : 'bg-slate-300'}`} />
                <div className={i <= step ? 'font-semibold text-green-700' : 'text-slate-400'}>{label(s)}</div>
              </div>
            ))}
          </div>
        )}
        {o.shipment?.awb && (
          <div className="mt-4 rounded-lg bg-slate-50 p-3 text-sm">
            Courier: <b>{o.shipment.courier}</b> · AWB <b>{o.shipment.awb}</b>
            {o.shipment.etd && <> · Expected {o.shipment.etd}</>}
            {o.shipment.trackingUrl && (
              <a href={o.shipment.trackingUrl} target="_blank" rel="noreferrer" className="link ml-2">
                Track shipment
              </a>
            )}
          </div>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          {data.canRetryPayment && (
            <button className="btn-primary" onClick={retry}>
              Pay {inr(o.total)}
            </button>
          )}
          {!['pending_payment', 'cancelled'].includes(o.status) && (
            <button className="btn-outline" onClick={() => downloadFile(`/orders/${o._id}/invoice`, `invoice-${o.number}.pdf`)}>
              Download invoice
            </button>
          )}
          {data.canCancel && (
            <button className="btn-outline text-red-600" onClick={() => setModal('cancel')}>
              Cancel order
            </button>
          )}
          {data.canReturn && (
            <button className="btn-outline" onClick={() => setModal('return')}>
              Request return
            </button>
          )}
        </div>
      </div>

      <div className="card divide-y divide-slate-100">
        {o.items.map((i) => (
          <div key={i.sku} className="flex gap-3 p-4 text-sm">
            <div className="h-16 w-16 shrink-0 overflow-hidden rounded bg-slate-100">{i.image && <img src={i.image} alt="" className="h-full w-full object-cover" />}</div>
            <div className="flex-1">
              <div className="font-medium">{i.name}</div>
              <div className="text-xs text-slate-500">
                {i.variant} {i.variant && '·'} Qty {i.qty}
                {i.returnedQty ? ` · ${i.returnedQty} returned` : ''}
              </div>
            </div>
            <div className="font-semibold">{inr(i.total)}</div>
          </div>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="card p-4 text-sm">
          <div className="label">Delivery address</div>
          {o.shippingAddress && (
            <>
              <b>{o.shippingAddress.name}</b> · {o.shippingAddress.phone}
              <br />
              {[o.shippingAddress.line1, o.shippingAddress.line2, o.shippingAddress.landmark].filter(Boolean).join(', ')}
              <br />
              {o.shippingAddress.city}, {o.shippingAddress.state} - {o.shippingAddress.pincode}
            </>
          )}
        </div>
        <div className="card space-y-1 p-4 text-sm">
          <div className="flex justify-between">
            <span>Items</span>
            <span>{inr(o.subtotal)}</span>
          </div>
          {o.discount > 0 && (
            <div className="flex justify-between text-green-700">
              <span>Discount {o.couponCode && `(${o.couponCode})`}</span>
              <span>− {inr(o.discount)}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span>Shipping</span>
            <span>{o.shippingCharge ? inr(o.shippingCharge) : 'FREE'}</span>
          </div>
          {o.codCharge > 0 && (
            <div className="flex justify-between">
              <span>COD charge</span>
              <span>{inr(o.codCharge)}</span>
            </div>
          )}
          <div className="flex justify-between border-t pt-1 font-bold">
            <span>Total</span>
            <span>{inr(o.total)}</span>
          </div>
          {(o.refundedTotal || 0) > 0 && (
            <div className="flex justify-between text-rose-700">
              <span>Refunded</span>
              <span>{inr(o.refundedTotal)}</span>
            </div>
          )}
        </div>
      </div>

      <div className="card p-4 text-sm">
        <div className="label">Order history</div>
        {[...o.timeline].reverse().map((t, i) => (
          <div key={i} className="py-1">
            <span className="text-slate-500">{dateTime(t.at)}</span> — <b>{label(t.status)}</b> {t.note && `· ${t.note}`}
          </div>
        ))}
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
  useEffect(() => {
    api.get('/account/profile').then((r) => setList(r.data.addresses));
  }, []);
  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!edit) return;
    try {
      const { _id, ...body } = edit;
      const r = _id ? await api.put(`/account/addresses/${_id}`, body) : await api.post('/account/addresses', body);
      setList(r.data.addresses);
      setEdit(null);
      setError('');
    } catch (err) {
      setError(errorMessage(err));
    }
  };
  const del = async (id: string) => {
    if (!confirm('Delete this address?')) return;
    setList((await api.delete(`/account/addresses/${id}`)).data.addresses);
  };
  if (!list) return <Loading />;
  const f = (k: keyof Address) => ({ value: (edit?.[k] as string) || '', onChange: (e: { target: { value: string } }) => setEdit({ ...edit!, [k]: e.target.value }) });
  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <h1 className="text-xl font-bold">Saved addresses</h1>
        <button className="btn-primary" onClick={() => setEdit({ ...blank })}>
          Add address
        </button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {list.map((a) => (
          <div key={a._id} className="card p-4 text-sm">
            <div className="mb-1 flex items-center gap-2 font-semibold">
              {a.label} {a.isDefault && <Badge status="paid">Default</Badge>}
            </div>
            {a.name} · {a.phone}
            <br />
            {[a.line1, a.line2, a.landmark].filter(Boolean).join(', ')}, {a.city}, {a.state} - {a.pincode}
            <div className="mt-2 flex gap-3">
              <button className="link" onClick={() => setEdit({ ...a })}>
                Edit
              </button>
              <button className="text-red-600 hover:underline" onClick={() => del(a._id!)}>
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
      {!list.length && <Empty>No saved addresses.</Empty>}
      <Modal title={edit?._id ? 'Edit address' : 'New address'} open={Boolean(edit)} onClose={() => setEdit(null)}>
        <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
          <Field label="Label">
            <input className="input" {...f('label')} />
          </Field>
          <Field label="Full name">
            <input className="input" {...f('name')} />
          </Field>
          <Field label="Mobile">
            <input className="input" {...f('phone')} />
          </Field>
          <Field label="Pincode">
            <input className="input" {...f('pincode')} />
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
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={Boolean(edit?.isDefault)} onChange={(e) => setEdit({ ...edit!, isDefault: e.target.checked })} /> Default address
          </label>
          {error && (
            <div className="sm:col-span-2">
              <Alert>{error}</Alert>
            </div>
          )}
          <button className="btn-primary sm:col-span-2">Save</button>
        </form>
      </Modal>
    </div>
  );
}

export function Wishlist() {
  const [items, setItems] = useState<Product[] | null>(null);
  useEffect(() => {
    api.get('/account/wishlist').then((r) => setItems(r.data.items));
  }, []);
  if (!items) return <Loading />;
  return (
    <div>
      <h1 className="mb-3 text-xl font-bold">Wishlist</h1>
      {!items.length ? (
        <Empty>Your wishlist is empty.</Empty>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          {items.map((p) => (
            <ProductCard key={p._id} p={p} />
          ))}
        </div>
      )}
    </div>
  );
}

export function Profile() {
  const { user } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' });
  const [msg, setMsg] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const saveName = async () => {
    try {
      await api.put('/account/profile', { name });
      setMsg({ kind: 'success', text: 'Profile updated' });
    } catch (e) {
      setMsg({ kind: 'error', text: errorMessage(e) });
    }
  };
  const savePw = async () => {
    try {
      const r = await api.post('/auth/change-password', pw);
      localStorage.setItem(TOKEN_KEY, r.data.token);
      setPw({ currentPassword: '', newPassword: '' });
      setMsg({ kind: 'success', text: 'Password changed' });
    } catch (e) {
      setMsg({ kind: 'error', text: errorMessage(e) });
    }
  };
  return (
    <div className="max-w-md space-y-4">
      <h1 className="text-xl font-bold">Profile</h1>
      {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
      <div className="card space-y-3 p-4">
        <Field label="Name">
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <div className="text-sm text-slate-500">
          {user?.email} · {user?.mobile}
        </div>
        <button className="btn-dark" onClick={saveName}>
          Save
        </button>
      </div>
      <div className="card space-y-3 p-4">
        <Field label="Current password">
          <input className="input" type="password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} />
        </Field>
        <Field label="New password">
          <input className="input" type="password" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} />
        </Field>
        <button className="btn-dark" onClick={savePw}>
          Change password
        </button>
      </div>
    </div>
  );
}
