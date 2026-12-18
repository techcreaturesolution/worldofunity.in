import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Alert, Badge, Empty, Field, Loading, Modal, PageTitle, Pager, Stars } from '../../components/ui';
import { api, downloadFile, errorMessage } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useShop } from '../../lib/settings';
import { date, dateTime, imgUrl, INDIAN_STATES, inr, label, today } from '../../lib/format';
import type { Category, Location } from '../../lib/types';
import { staggerStyle } from '../../lib/uiHelpers';
import { useLocations } from '../../lib/useLocations';

/* ---------- customers ---------- */
interface Customer {
  _id: string;
  name: string;
  email: string;
  mobile: string;
  status: string;
  createdAt: string;
  lastLoginAt?: string;
  orders: number;
  spent: number;
}

export function Customers() {
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ items: Customer[]; total: number; pages: number } | null>(null);
  useEffect(() => {
    const t = setTimeout(() => api.get(`/admin/customers?q=${encodeURIComponent(q)}&page=${page}`).then((r) => setData(r.data)), 250);
    return () => clearTimeout(t);
  }, [q, page]);
  return (
    <div>
      <PageTitle title="Customers" />
      <div className="card animate-fade-up mb-4 flex flex-wrap items-center justify-between gap-3 p-3.5" style={{ animationDelay: '90ms' }}>
        <div className="relative w-full max-w-sm">
          <input className="input pl-9" placeholder="Name, email or mobile" value={q} onChange={(e) => (setQ(e.target.value), setPage(1))} />
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
        </div>
        {data && (
          <span className="rounded-full bg-[#FAF3EF] px-3 py-1 text-xs font-semibold text-[#C6522C] ring-1 ring-[#E5D7CE]">
            {data.total} {data.total === 1 ? 'customer' : 'customers'}
          </span>
        )}
      </div>

      {!data ? (
        <Loading />
      ) : (
        <div className="card animate-fade-up overflow-x-auto" style={{ animationDelay: '120ms' }}>
          <table className="table">
            <thead>
              <tr>
                <th>Customer</th>
                <th>Email</th>
                <th>Mobile</th>
                <th>Orders</th>
                <th>Spent</th>
                <th>Joined</th>
                <th>Status</th>
                <th className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((c, i) => {
                const initials = c.name
                  .split(' ')
                  .map((p) => p[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase();
                return (
                  <tr key={c._id} className="animate-fade-up" style={staggerStyle(i)}>
                    <td>
                      <div className="flex items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FAF3EF] text-xs font-bold text-[#C6522C] ring-1 ring-[#E5D7CE]">
                          {initials}
                        </span>
                        <Link to={`/admin/customers/${c._id}`} className="font-semibold text-slate-900 hover:text-[#C6522C] hover:underline">
                          {c.name}
                        </Link>
                      </div>
                    </td>
                    <td className="text-slate-600">{c.email}</td>
                    <td className="text-slate-600">{c.mobile || '—'}</td>
                    <td>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">{c.orders}</span>
                    </td>
                    <td className="font-bold text-slate-900">{inr(c.spent)}</td>
                    <td className="text-xs text-slate-500">{date(c.createdAt)}</td>
                    <td>
                      <Badge status={c.status === 'active' ? 'paid' : 'cancelled'}>{label(c.status)}</Badge>
                    </td>
                    <td className="text-right">
                      <Link to={`/admin/customers/${c._id}`} className="btn-outline btn-sm">
                        View
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!data.items.length && <Empty>No customers found.</Empty>}
        </div>
      )}
      {data && <Pager page={page} pages={data.pages} onPage={setPage} />}
    </div>
  );
}

export function CustomerDetail() {
  const { id } = useParams();
  const [data, setData] = useState<{ customer: Customer & { addresses: { _id: string; line1: string; city: string; state: string; pincode: string }[] }; orders: { _id: string; number: string; channel: string; total: number; status: string; createdAt: string }[] } | null>(null);
  const load = () => api.get(`/admin/customers/${id}`).then((r) => setData(r.data));
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  if (!data) return <Loading />;
  const c = data.customer;
  const toggle = async () => {
    await api.post(`/admin/customers/${id}/status`, { status: c.status === 'active' ? 'disabled' : 'active' });
    load();
  };
  return (
    <div>
      <PageTitle title={c.name}>
        <button className="btn-outline" onClick={toggle}>
          {c.status === 'active' ? 'Disable account' : 'Enable account'}
        </button>
      </PageTitle>
      <div className="grid gap-4 md:grid-cols-[1fr_2fr]">
        <div className="card p-4 text-sm">
          <div>{c.email}</div>
          <div>{c.mobile}</div>
          <div className="text-slate-500">Joined {date(c.createdAt)}</div>
          <div className="label mt-3">Addresses</div>
          {c.addresses?.map((a) => (
            <div key={a._id} className="text-xs">
              {a.line1}, {a.city}, {a.state} {a.pincode}
            </div>
          ))}
        </div>
        <div className="card overflow-x-auto">
          <table className="table">
            <tbody>
              {data.orders.map((o) => (
                <tr key={o._id}>
                  <td>
                    <Link className="link" to={o.channel === 'pos' ? `/admin/pos/sales/${o._id}` : `/admin/orders/${o._id}`}>
                      {o.number}
                    </Link>
                  </td>
                  <td>{o.channel === 'pos' ? 'Store' : 'Online'}</td>
                  <td>{dateTime(o.createdAt)}</td>
                  <td>{inr(o.total)}</td>
                  <td>
                    <Badge status={o.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!data.orders.length && <Empty>No orders.</Empty>}
        </div>
      </div>
    </div>
  );
}

/* ---------- coupons ---------- */
interface Coupon {
  _id?: string;
  code: string;
  description: string;
  type: 'percent' | 'flat' | 'free_shipping';
  value: number;
  maxDiscount: number;
  minOrder: number;
  startsAt?: string | null;
  endsAt?: string | null;
  usageLimit: number;
  perUserLimit: number;
  usedCount?: number;
  categories: string[];
  firstOrderOnly: boolean;
  channels: ('online' | 'pos')[];
  isActive: boolean;
}
const emptyCoupon: Coupon = { code: '', description: '', type: 'percent', value: 10, maxDiscount: 0, minOrder: 0, startsAt: null, endsAt: null, usageLimit: 0, perUserLimit: 1, categories: [], firstOrderOnly: false, channels: ['online'], isActive: true };

export function Coupons() {
  const [list, setList] = useState<Coupon[] | null>(null);
  const [cats, setCats] = useState<Category[]>([]);
  const [edit, setEdit] = useState<Coupon | null>(null);
  const [error, setError] = useState('');
  const load = () => api.get('/admin/coupons').then((r) => setList(r.data.items));
  useEffect(() => {
    load();
    api.get('/shop/categories').then((r) => setCats(r.data.categories));
  }, []);
  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!edit) return;
    const { _id, usedCount: _u, ...body } = edit;
    const payload = { ...body, startsAt: body.startsAt || null, endsAt: body.endsAt || null };
    try {
      if (_id) await api.put(`/admin/coupons/${_id}`, payload);
      else await api.post('/admin/coupons', payload);
      setEdit(null);
      load();
    } catch (err) {
      setError(errorMessage(err));
    }
  };
  const del = async (c: Coupon) => {
    if (!confirm(`Delete ${c.code}?`)) return;
    await api.delete(`/admin/coupons/${c._id}`);
    load();
  };
  if (!list) return <Loading />;
  const n = (k: keyof Coupon) => ({ value: Number(edit?.[k] || 0), onChange: (e: { target: { value: string } }) => setEdit({ ...edit!, [k]: Number(e.target.value) }) });
  return (
    <div>
      <PageTitle title="Coupons">
        <button className="btn-primary" onClick={() => (setError(''), setEdit({ ...emptyCoupon }))}>
          New coupon
        </button>
      </PageTitle>
      <div className="card animate-fade-up overflow-x-auto">
        <table className="table">
          <thead>
            <tr>
              <th>Code</th>
              <th>Offer</th>
              <th>Min order</th>
              <th>Valid</th>
              <th>Used</th>
              <th>Where</th>
              <th>Status</th>
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {list.map((c, i) => (
              <tr key={c._id} className="animate-fade-up" style={staggerStyle(i)}>
                <td>
                  <span className="inline-block rounded-lg border border-dashed border-[#C6522C]/45 bg-[#FAF3EF] px-2.5 py-1 font-mono text-xs font-bold text-[#C6522C]">
                    {c.code}
                  </span>
                </td>
                <td>
                  <div className="font-semibold text-slate-900">
                    {c.type === 'percent' ? `${c.value}%${c.maxDiscount ? ` up to ${inr(c.maxDiscount)}` : ''}` : c.type === 'flat' ? inr(c.value) : 'Free shipping'}
                  </div>
                  {c.description && <div className="text-xs text-slate-500">{c.description}</div>}
                </td>
                <td className="font-medium text-slate-700">{c.minOrder ? inr(c.minOrder) : '—'}</td>
                <td className="text-xs text-slate-500">
                  {c.startsAt ? date(c.startsAt) : 'Now'} → {c.endsAt ? date(c.endsAt) : 'No end'}
                </td>
                <td className="text-xs font-semibold text-slate-700">
                  {c.usedCount}
                  {c.usageLimit ? ` / ${c.usageLimit}` : ''}
                </td>
                <td>
                  <div className="flex flex-wrap gap-1">
                    {c.channels.map((ch) => (
                      <span key={ch} className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                        {ch === 'online' ? 'Website' : 'POS'}
                      </span>
                    ))}
                  </div>
                </td>
                <td>
                  <Badge status={c.isActive ? 'paid' : 'cancelled'}>{c.isActive ? 'Active' : 'Off'}</Badge>
                </td>
                <td className="whitespace-nowrap text-right">
                  <div className="inline-flex items-center gap-2">
                    <button
                      type="button"
                      className="btn-outline btn-sm"
                      onClick={() => (setError(''), setEdit({ ...c, startsAt: c.startsAt?.slice(0, 10), endsAt: c.endsAt?.slice(0, 10) }))}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50"
                      onClick={() => del(c)}
                    >
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!list.length && <Empty>No coupons created yet.</Empty>}
      </div>

      <Modal title={edit?._id ? `Edit ${edit.code}` : 'New coupon'} open={Boolean(edit)} onClose={() => setEdit(null)} wide>
        {edit && (
          <form onSubmit={save} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Code">
              <input className="input font-mono" value={edit.code} onChange={(e) => setEdit({ ...edit, code: e.target.value.toUpperCase() })} required />
            </Field>
            <Field label="Type">
              <select className="input" value={edit.type} onChange={(e) => setEdit({ ...edit, type: e.target.value as Coupon['type'] })}>
                <option value="percent">Percent off</option>
                <option value="flat">Flat ₹ off</option>
                <option value="free_shipping">Free shipping</option>
              </select>
            </Field>
            <Field label="Description (shown to customers)">
              <input className="input" value={edit.description} onChange={(e) => setEdit({ ...edit, description: e.target.value })} />
            </Field>

            {edit.type !== 'free_shipping' && (
              <Field label={edit.type === 'percent' ? 'Percent' : 'Amount ₹'}>
                <input className="input" type="number" min={0} {...n('value')} />
              </Field>
            )}
            {edit.type === 'percent' && (
              <Field label="Max discount ₹ (0 = no cap)">
                <input className="input" type="number" min={0} {...n('maxDiscount')} />
              </Field>
            )}
            <Field label="Minimum order ₹">
              <input className="input" type="number" min={0} {...n('minOrder')} />
            </Field>
            <Field label="Total uses (0 = unlimited)">
              <input className="input" type="number" min={0} {...n('usageLimit')} />
            </Field>
            <Field label="Uses per customer (0 = unlimited)">
              <input className="input" type="number" min={0} {...n('perUserLimit')} />
            </Field>
            <Field label="Starts">
              <input className="input" type="date" value={edit.startsAt || ''} onChange={(e) => setEdit({ ...edit, startsAt: e.target.value })} />
            </Field>
            <Field label="Ends">
              <input className="input" type="date" value={edit.endsAt || ''} onChange={(e) => setEdit({ ...edit, endsAt: e.target.value })} />
            </Field>
            <Field label="Only for categories (none = all)" className="sm:col-span-2">
              <select className="input" multiple value={edit.categories} onChange={(e) => setEdit({ ...edit, categories: [...e.target.selectedOptions].map((o) => o.value) })}>
                {cats.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>

            <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-3 text-sm sm:col-span-2 lg:col-span-3">
              {(['online', 'pos'] as const).map((ch) => (
                <label key={ch} className="flex cursor-pointer items-center gap-2 font-medium text-slate-700">
                  <input type="checkbox" checked={edit.channels.includes(ch)} onChange={(e) => setEdit({ ...edit, channels: e.target.checked ? [...edit.channels, ch] : edit.channels.filter((x) => x !== ch) })} />
                  <span>{ch === 'online' ? 'Website' : 'Store POS'}</span>
                </label>
              ))}
              <label className="flex cursor-pointer items-center gap-2 font-medium text-slate-700">
                <input type="checkbox" checked={edit.firstOrderOnly} onChange={(e) => setEdit({ ...edit, firstOrderOnly: e.target.checked })} />
                <span>First order only</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2 font-medium text-slate-700">
                <input type="checkbox" checked={edit.isActive} onChange={(e) => setEdit({ ...edit, isActive: e.target.checked })} />
                <span>Active</span>
              </label>
            </div>

            {error && (
              <div className="sm:col-span-2 lg:col-span-3">
                <Alert>{error}</Alert>
              </div>
            )}
            <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-3 sm:col-span-2 lg:col-span-3">
              <button type="button" className="btn-outline" onClick={() => setEdit(null)}>
                Cancel
              </button>
              <button className="btn-primary px-6">Save</button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}

/* ---------- reviews ---------- */
export function Reviews() {
  const [status, setStatus] = useState('pending');
  const [items, setItems] = useState<{ _id: string; product?: { name: string; slug: string }; userName: string; rating: number; title: string; comment: string; verifiedPurchase: boolean; createdAt: string }[] | null>(null);
  const load = () => api.get(`/admin/reviews?status=${status}`).then((r) => setItems(r.data.items));
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);
  const act = async (id: string, s: string) => {
    await api.post(`/admin/reviews/${id}`, { status: s });
    load();
  };
  return (
    <div>
      <PageTitle title="Reviews">
        <select className="input w-auto" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>
      </PageTitle>
      {!items ? (
        <Loading />
      ) : !items.length ? (
        <Empty>No reviews.</Empty>
      ) : (
        <div className="space-y-3">
          {items.map((r) => (
            <div key={r._id} className="card p-4 text-sm">
              <div className="flex items-center justify-between">
                <div>
                  <Stars value={r.rating} /> <b>{r.title}</b> on{' '}
                  <Link className="link" to={`/product/${r.product?.slug}`}>
                    {r.product?.name}
                  </Link>
                </div>
                <div className="flex gap-2">
                  {status !== 'approved' && (
                    <button className="btn-dark btn-sm" onClick={() => act(r._id, 'approved')}>
                      Approve
                    </button>
                  )}
                  {status !== 'rejected' && (
                    <button className="btn-outline btn-sm" onClick={() => act(r._id, 'rejected')}>
                      Reject
                    </button>
                  )}
                </div>
              </div>
              <p className="mt-1">{r.comment}</p>
              <div className="text-xs text-slate-500">
                {r.userName} · {date(r.createdAt)} {r.verifiedPurchase && '· Verified purchase'}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------- staff & roles ---------- */
interface Role {
  _id: string;
  name: string;
  description: string;
  permissions: string[];
  system: boolean;
  users: number;
}
interface Staff {
  _id: string;
  name: string;
  email: string;
  mobile?: string;
  status: string;
  isOwner: boolean;
  role?: { _id: string; name: string };
  locations: { _id: string; name: string; code: string }[];
  lastLoginAt?: string;
}

export function StaffUsers() {
  const [list, setList] = useState<Staff[] | null>(null);
  const [roles, setRoles] = useState<Role[]>([]);
  const locations = useLocations();
  const [edit, setEdit] = useState<{ _id?: string; name: string; email: string; mobile: string; role: string; locations: string[]; status: string; password: string } | null>(null);
  const [error, setError] = useState('');
  const load = () => api.get('/admin/staff').then((r) => setList(r.data.items));
  useEffect(() => {
    load();
    api.get('/admin/roles').then((r) => setRoles(r.data.roles));
  }, []);
  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!edit) return;
    const { _id, ...body } = edit;
    const payload = { ...body, password: body.password || undefined };
    try {
      if (_id) await api.put(`/admin/staff/${_id}`, payload);
      else await api.post('/admin/staff', payload);
      setEdit(null);
      load();
    } catch (err) {
      setError(errorMessage(err));
    }
  };
  if (!list) return <Loading />;
  return (
    <div>
      <PageTitle title="Staff users">
        <button className="btn-primary" onClick={() => (setError(''), setEdit({ name: '', email: '', mobile: '', role: roles.find((r) => r.name === 'Product Manager')?._id || roles[0]?._id || '', locations: [], status: 'active', password: '' }))}>
          Add staff
        </button>
      </PageTitle>
      <div className="card animate-fade-up overflow-x-auto">
        <table className="table">
          <thead>
            <tr>
              <th>Staff member</th>
              <th>Email</th>
              <th>Role</th>
              <th>Stores</th>
              <th>Last login</th>
              <th>Status</th>
              <th className="text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            {list.map((s, i) => {
              const initials = s.name
                .split(' ')
                .map((p) => p[0])
                .join('')
                .slice(0, 2)
                .toUpperCase();
              return (
                <tr key={s._id} className="animate-fade-up" style={staggerStyle(i)}>
                  <td>
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FAF3EF] text-xs font-bold text-[#C6522C] ring-1 ring-[#E5D7CE]">
                        {initials}
                      </span>
                      <div>
                        <div className="flex items-center gap-2 font-semibold text-slate-900">
                          <span>{s.name}</span>
                          {s.isOwner && (
                            <span className="rounded-full border border-[#E5D7CE] bg-[#FAF3EF] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#C6522C]">
                              Owner
                            </span>
                          )}
                        </div>
                        {s.mobile && <div className="text-xs text-slate-400">{s.mobile}</div>}
                      </div>
                    </div>
                  </td>
                  <td className="text-slate-600">{s.email}</td>
                  <td>
                    <span className="rounded-lg border border-slate-200/80 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700">
                      {s.role?.name || '—'}
                    </span>
                  </td>
                  <td>
                    {s.locations?.length ? (
                      <div className="flex flex-wrap gap-1">
                        {s.locations.map((l) => (
                          <span key={l._id} className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                            {l.code}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-xs font-medium text-slate-500">All stores</span>
                    )}
                  </td>
                  <td className="text-xs text-slate-500">{dateTime(s.lastLoginAt)}</td>
                  <td>
                    <Badge status={s.status === 'active' ? 'paid' : 'cancelled'}>{label(s.status)}</Badge>
                  </td>
                  <td className="text-right">
                    <button
                      type="button"
                      className="btn-outline btn-sm"
                      onClick={() => (setError(''), setEdit({ _id: s._id, name: s.name, email: s.email, mobile: s.mobile || '', role: s.role?._id || '', locations: s.locations.map((l) => l._id), status: s.status, password: '' }))}
                    >
                      Edit
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <Modal title={edit?._id ? 'Edit staff user' : 'New staff user'} open={Boolean(edit)} onClose={() => setEdit(null)} wide>
        {edit && (
          <form onSubmit={save} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="Name">
                <input className="input" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} required />
              </Field>
              <Field label="Mobile">
                <input className="input" value={edit.mobile} onChange={(e) => setEdit({ ...edit, mobile: e.target.value })} />
              </Field>
              <Field label="Email (login)">
                <input className="input" type="email" value={edit.email} onChange={(e) => setEdit({ ...edit, email: e.target.value })} required />
              </Field>
              <Field label="Role">
                <select className="input" value={edit.role} onChange={(e) => setEdit({ ...edit, role: e.target.value })}>
                  {roles.map((r) => (
                    <option key={r._id} value={r._id}>
                      {r.name} — {r.description}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={edit._id ? 'New password (leave blank to keep)' : 'Initial password'}>
                <input className="input" type="password" value={edit.password} onChange={(e) => setEdit({ ...edit, password: e.target.value })} />
              </Field>
              <Field label="Status">
                <select className="input" value={edit.status} onChange={(e) => setEdit({ ...edit, status: e.target.value })}>
                  <option value="active">Active</option>
                  <option value="disabled">Disabled</option>
                </select>
              </Field>
            </div>

            <Field label="Stores / warehouses (leave unselected for all)">
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {locations.map((l: Location) => {
                  const checked = edit.locations.includes(l._id);
                  return (
                    <label
                      key={l._id}
                      className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                        checked ? 'border-[#C6522C]/50 bg-[#FAF3EF] text-slate-900' : 'border-slate-200 bg-slate-50/60 text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          setEdit({
                            ...edit,
                            locations: e.target.checked ? [...edit.locations, l._id] : edit.locations.filter((x) => x !== l._id),
                          })
                        }
                      />
                      <span>{l.name}</span>
                      <span className="ml-auto rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 ring-1 ring-slate-200">{l.code}</span>
                    </label>
                  );
                })}
              </div>
            </Field>

            {error && <Alert>{error}</Alert>}
            <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-3">
              <button type="button" className="btn-outline" onClick={() => setEdit(null)}>
                Cancel
              </button>
              <button className="btn-primary px-6">Save</button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}

export function Roles() {
  const [data, setData] = useState<{ roles: Role[]; permissions: { key: string; label: string }[] } | null>(null);
  const [edit, setEdit] = useState<{ _id?: string; name: string; description: string; permissions: string[] } | null>(null);
  const [error, setError] = useState('');
  const load = () => api.get('/admin/roles').then((r) => setData(r.data));
  useEffect(() => {
    load();
  }, []);
  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!edit) return;
    const { _id, ...body } = edit;
    try {
      if (_id) await api.put(`/admin/roles/${_id}`, body);
      else await api.post('/admin/roles', body);
      setEdit(null);
      load();
    } catch (err) {
      setError(errorMessage(err));
    }
  };
  const del = async (r: Role) => {
    try {
      await api.delete(`/admin/roles/${r._id}`);
      load();
    } catch (err) {
      alert(errorMessage(err));
    }
  };
  if (!data) return <Loading />;
  return (
    <div>
      <PageTitle title="Roles & permissions">
        <button className="btn-primary" onClick={() => (setError(''), setEdit({ name: '', description: '', permissions: [] }))}>
          New role
        </button>
      </PageTitle>

      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {data.roles.map((r, i) => (
          <div key={r._id} className="card animate-fade-up flex flex-col justify-between p-5" style={staggerStyle(i)}>
            <div>
              {/* Card Header */}
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3.5">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FAF3EF] text-[#C6522C] ring-1 ring-[#E5D7CE]">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
                      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
                      <path d="m9 12 2 2 4-4" />
                    </svg>
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-slate-900">{r.name}</h3>
                      {r.system && (
                        <span className="rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-600">
                          Built-in
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">{r.description || 'No description provided'}</p>
                  </div>
                </div>
                <span className="shrink-0 rounded-full border border-[#E5D7CE] bg-[#FAF3EF] px-2.5 py-1 text-xs font-semibold text-[#C6522C]">
                  {r.users} {r.users === 1 ? 'user' : 'users'}
                </span>
              </div>

              {/* Permissions List */}
              <div className="mt-3.5">
                <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Permissions ({r.permissions.length})
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {r.permissions.map((p) => (
                    <span key={p} className="rounded-lg border border-slate-200/80 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700">
                      {data.permissions.find((x) => x.key === p)?.label || p}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Card Footer */}
            <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3.5">
              <button
                type="button"
                className="btn-outline btn-sm"
                onClick={() => (setError(''), setEdit({ _id: r._id, name: r.name, description: r.description, permissions: r.permissions }))}
              >
                Edit permissions
              </button>
              {!r.system && (
                <button
                  type="button"
                  className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50"
                  onClick={() => del(r)}
                >
                  Delete
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      <Modal title={edit?._id ? `Edit ${edit.name}` : 'New role'} open={Boolean(edit)} onClose={() => setEdit(null)} wide>
        {edit && (
          <form onSubmit={save} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Role name">
                <input className="input" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} required />
              </Field>
              <Field label="Description">
                <input className="input" value={edit.description} onChange={(e) => setEdit({ ...edit, description: e.target.value })} />
              </Field>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Permissions ({edit.permissions.length}/{data.permissions.length})
                </span>
                <button
                  type="button"
                  className="text-xs font-semibold text-[#C6522C] hover:underline"
                  onClick={() =>
                    setEdit({
                      ...edit,
                      permissions: edit.permissions.length === data.permissions.length ? [] : data.permissions.map((p) => p.key),
                    })
                  }
                >
                  {edit.permissions.length === data.permissions.length ? 'Clear all' : 'Select all'}
                </button>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {data.permissions.map((p) => {
                  const checked = edit.permissions.includes(p.key);
                  return (
                    <label
                      key={p.key}
                      className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2.5 text-xs font-medium transition ${
                        checked ? 'border-[#C6522C]/50 bg-[#FAF3EF] text-slate-900' : 'border-slate-200 bg-slate-50/60 text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          setEdit({
                            ...edit,
                            permissions: e.target.checked ? [...edit.permissions, p.key] : edit.permissions.filter((x) => x !== p.key),
                          })
                        }
                      />
                      <span>{p.label}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            {error && <Alert>{error}</Alert>}
            <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-3">
              <button type="button" className="btn-outline" onClick={() => setEdit(null)}>
                Cancel
              </button>
              <button className="btn-primary px-6">Save</button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}

/* ---------- settings ---------- */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Json = any;

export function SettingsPage() {
  const { refreshShop } = useShop();
  const [s, setS] = useState<Json>(null);
  const [providers, setProviders] = useState<Json>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  useEffect(() => {
    api.get('/admin/settings').then((r) => (setS(r.data.settings), setProviders(r.data.providers)));
  }, []);
  if (!s) return <Loading />;
  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    const { _id: _a, createdAt: _b, updatedAt: _c, __v: _d, ...body } = s;
    try {
      const r = await api.put('/admin/settings', body);
      setS(r.data.settings);
      await refreshShop();
      setMsg({ kind: 'success', text: 'Settings saved' });
    } catch (err) {
      setMsg({ kind: 'error', text: errorMessage(err) });
    } finally {
      setSaving(false);
    }
  };
  const t = (k: string) => ({ value: s[k] ?? '', onChange: (e: { target: { value: string } }) => setS({ ...s, [k]: e.target.value }) });
  const nested = (g: string, k: string, isNum = false) => ({ value: s[g]?.[k] ?? '', onChange: (e: { target: { value: string } }) => setS({ ...s, [g]: { ...s[g], [k]: isNum ? Number(e.target.value) : e.target.value } }) });
  const upload = async (f: File, apply: (url: string) => void) => {
    const fd = new FormData();
    fd.append('files', f);
    const r = await api.post('/admin/catalog/uploads', fd);
    apply(r.data.urls[0]);
  };
  return (
    <form onSubmit={save} className="space-y-6">
      <PageTitle title="Store settings">
        <button className="btn-primary px-5 disabled:opacity-60" disabled={saving}>
          {saving ? 'Saving…' : 'Save settings'}
        </button>
      </PageTitle>
      {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}

      {/* Integration Status */}
      {providers && (
        <div className="card animate-fade-up p-5" style={staggerStyle(0)}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Payment &amp; Shipping Integrations</h2>
              <p className="text-xs text-slate-500">API keys are managed in server <code className="rounded bg-slate-100 px-1 py-0.5 text-[11px]">.env</code> so credentials are never exposed in the browser.</p>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-3">
              <div>
                <div className="text-sm font-semibold text-slate-800">Razorpay</div>
                <div className="text-xs text-slate-500">Webhook {providers.razorpayWebhook ? 'configured' : 'not configured'}</div>
              </div>
              <Badge status={providers.razorpay === 'live' ? 'paid' : 'pending'}>{providers.razorpay}</Badge>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-3">
              <div>
                <div className="text-sm font-semibold text-slate-800">Shiprocket</div>
                <div className="text-xs text-slate-500">Webhook {providers.shiprocketWebhook ? 'configured' : 'not configured'}</div>
              </div>
              <Badge status={providers.shiprocket === 'live' ? 'paid' : 'pending'}>{providers.shiprocket}</Badge>
            </div>
          </div>
        </div>
      )}

      {/* Main 2-Column Grid */}
      <div className="grid gap-6 xl:grid-cols-12">
        {/* Left Column */}
        <div className="space-y-6 xl:col-span-7">
          {/* Store Profile & Tax */}
          <div className="card animate-fade-up p-5" style={staggerStyle(1)}>
            <div className="mb-4 border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-slate-900">Store Profile &amp; Tax Identity</h2>
              <p className="text-xs text-slate-500">Business details shown on your storefront, invoices and customer support.</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Store name">
                <input className="input" {...t('storeName')} />
              </Field>
              <Field label="Tagline">
                <input className="input" {...t('tagline')} />
              </Field>
              <Field label="Legal / business name">
                <input className="input" {...t('legalName')} />
              </Field>
              <Field label="GSTIN">
                <input className="input" {...t('gstin')} />
              </Field>
              <Field label="Support email">
                <input className="input" {...t('email')} />
              </Field>
              <Field label="Support phone">
                <input className="input" {...t('phone')} />
              </Field>
              <Field label="Registered address" className="sm:col-span-2">
                <input className="input" {...t('address')} />
              </Field>
              <Field label="Home state (for CGST/SGST vs IGST)">
                <select className="input" {...t('state')}>
                  {INDIAN_STATES.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </Field>
              <Field label="Invoice / order prefix">
                <input className="input" {...t('invoicePrefix')} />
              </Field>
            </div>
          </div>

          {/* Shipping & Payments */}
          <div className="card animate-fade-up p-5" style={staggerStyle(2)}>
            <div className="mb-4 border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-slate-900">Shipping &amp; Payments</h2>
              <p className="text-xs text-slate-500">Configure delivery fees, return window, online payments and COD rules.</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Shipping charge ₹">
                <input className="input" type="number" {...nested('shipping', 'flatCharge', true)} />
              </Field>
              <Field label="Free shipping above ₹">
                <input className="input" type="number" {...nested('shipping', 'freeAbove', true)} />
              </Field>
              <Field label="Return window (days)">
                <input className="input" type="number" value={s.returnWindowDays} onChange={(e) => setS({ ...s, returnWindowDays: Number(e.target.value) })} />
              </Field>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5 text-sm font-medium text-slate-700 transition hover:border-slate-300">
                <input type="checkbox" checked={s.razorpayEnabled} onChange={(e) => setS({ ...s, razorpayEnabled: e.target.checked })} />
                <span>Razorpay online payment</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5 text-sm font-medium text-slate-700 transition hover:border-slate-300">
                <input type="checkbox" checked={s.cod.enabled} onChange={(e) => setS({ ...s, cod: { ...s.cod, enabled: e.target.checked } })} />
                <span>Cash on Delivery (COD)</span>
              </label>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <Field label="COD charge ₹">
                <input className="input" type="number" {...nested('cod', 'charge', true)} />
              </Field>
              <Field label="COD min order ₹">
                <input className="input" type="number" {...nested('cod', 'minOrder', true)} />
              </Field>
              <Field label="COD max order ₹">
                <input className="input" type="number" {...nested('cod', 'maxOrder', true)} />
              </Field>
            </div>
          </div>
        </div>

        {/* Right Column */}
        <div className="space-y-6 xl:col-span-5">
          {/* Brand Logo */}
          <div className="card animate-fade-up p-5" style={staggerStyle(1)}>
            <div className="mb-4 border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-slate-900">Store Logo</h2>
              <p className="text-xs text-slate-500">Displayed in your storefront header and invoices.</p>
            </div>
            <div className="flex items-center justify-between gap-4 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-4">
              <div className="flex items-center gap-3.5">
                {s.logo ? (
                  <img src={imgUrl(s.logo, 200)} alt="Store logo" className="h-14 w-14 rounded-xl border border-slate-200 bg-white object-contain p-1" decoding="async" />
                ) : (
                  <div className="flex h-14 w-14 items-center justify-center rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-400">LOGO</div>
                )}
                <div className="text-xs text-slate-500">
                  <div className="font-semibold text-slate-700">{s.logo ? 'Logo uploaded' : 'Upload store logo'}</div>
                  <div>PNG, JPG or SVG recommended</div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {s.logo && (
                  <button type="button" className="btn-outline btn-sm text-red-600" onClick={() => setS({ ...s, logo: '' })}>
                    Remove
                  </button>
                )}
                <label className="btn-outline btn-sm cursor-pointer">
                  {s.logo ? 'Change' : 'Choose logo'}
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0], (url) => setS({ ...s, logo: url }))} />
                </label>
              </div>
            </div>
          </div>

          {/* Social Links */}
          <div className="card animate-fade-up p-5" style={staggerStyle(2)}>
            <div className="mb-4 border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-slate-900">Social &amp; Contact Links</h2>
              <p className="text-xs text-slate-500">Connected in the storefront footer and support links.</p>
            </div>
            <div className="space-y-3.5">
              <Field label="Instagram URL">
                <input className="input" placeholder="https://instagram.com/..." {...nested('social', 'instagram')} />
              </Field>
              <Field label="Facebook URL">
                <input className="input" placeholder="https://facebook.com/..." {...nested('social', 'facebook')} />
              </Field>
              <Field label="WhatsApp number">
                <input className="input" placeholder="+91 ..." {...nested('social', 'whatsapp')} />
              </Field>
            </div>
          </div>

          {/* Home Page Banners */}
          <div className="card animate-fade-up space-y-3 p-5" style={staggerStyle(3)}>
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">Home Page Banners</h2>
                <p className="text-xs text-slate-500">Optional custom promotional banners.</p>
              </div>
              <button type="button" className="btn-outline btn-sm" onClick={() => setS({ ...s, banners: [...s.banners, { image: '', title: '', subtitle: '', link: '/' }] })}>
                + Add banner
              </button>
            </div>
            {s.banners.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 py-6 text-center text-xs text-slate-400">
                No custom banners added yet.
              </div>
            ) : (
              <div className="space-y-3">
                {s.banners.map((b: Json, i: number) => (
                  <div key={i} className="space-y-2.5 rounded-xl border border-slate-200/80 bg-slate-50/50 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        {b.image ? (
                          <img src={imgUrl(b.image, 200)} alt="" className="h-9 w-14 rounded-lg border border-slate-200 object-cover" loading="lazy" decoding="async" />
                        ) : (
                          <div className="flex h-9 w-14 items-center justify-center rounded-lg border border-slate-200 bg-white text-[10px] font-medium text-slate-400">No img</div>
                        )}
                        <label className="btn-outline btn-sm cursor-pointer">
                          {b.image ? 'Change image' : 'Upload image'}
                          <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0], (url) => setS({ ...s, banners: s.banners.map((x: Json, j: number) => (j === i ? { ...x, image: url } : x)) }))} />
                        </label>
                      </div>
                      <button type="button" className="rounded-lg px-2 py-1 text-xs font-medium text-red-600 transition hover:bg-red-50" onClick={() => setS({ ...s, banners: s.banners.filter((_: Json, j: number) => j !== i) })}>
                        Remove
                      </button>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-3">
                      {(['title', 'subtitle', 'link'] as const).map((k) => (
                        <input key={k} className="input" placeholder={k} value={b[k]} onChange={(e) => setS({ ...s, banners: s.banners.map((x: Json, j: number) => (j === i ? { ...x, [k]: e.target.value } : x)) })} />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Policies */}
      <div className="card animate-fade-up p-5" style={staggerStyle(4)}>
        <div className="mb-4 border-b border-slate-100 pb-3">
          <h2 className="text-base font-bold text-slate-900">Store Policies</h2>
          <p className="text-xs text-slate-500">Legal and policy pages displayed in your storefront footer.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {(['shipping', 'returns', 'privacy', 'terms'] as const).map((k) => (
            <Field key={k} label={label(k)}>
              <textarea className="input" rows={4} {...nested('policies', k)} />
            </Field>
          ))}
        </div>
      </div>
    </form>
  );
}

/* ---------- audit ---------- */
export function Audit() {
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<{ _id: string; actorName: string; actorRole: string; action: string; summary: string; ip: string; createdAt: string }[] | null>(null);
  useEffect(() => {
    const t = setTimeout(() => api.get(`/admin/audit?q=${encodeURIComponent(q)}&page=${page}`).then((r) => setItems(r.data.items)), 250);
    return () => clearTimeout(t);
  }, [q, page]);
  return (
    <div>
      <PageTitle title="Audit log" />
      <input className="input mb-3 max-w-sm" placeholder="Search action, user or text" value={q} onChange={(e) => setQ(e.target.value)} />
      {!items ? (
        <Loading />
      ) : (
        <div className="card overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th>When</th>
                <th>Who</th>
                <th>Action</th>
                <th>Details</th>
                <th>IP</th>
              </tr>
            </thead>
            <tbody>
              {items.map((a) => (
                <tr key={a._id}>
                  <td className="whitespace-nowrap text-xs">{dateTime(a.createdAt)}</td>
                  <td>{a.actorName}</td>
                  <td className="font-mono text-xs">{a.action}</td>
                  <td>{a.summary}</td>
                  <td className="text-xs">{a.ip}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="mt-3 flex justify-center gap-2">
        <button className="btn-outline btn-sm" disabled={page === 1} onClick={() => setPage(page - 1)}>
          Newer
        </button>
        <button className="btn-outline btn-sm" disabled={(items?.length || 0) < 100} onClick={() => setPage(page + 1)}>
          Older
        </button>
      </div>
    </div>
  );
}

/* ---------- reports ---------- */
export function Reports() {
  const { can } = useAuth();
  const locations = useLocations();
  const monthStart = today().slice(0, 8) + '01';
  const [f, setF] = useState({ from: monthStart, to: today(), location: '', groupBy: 'day' });
  const [data, setData] = useState<Json>(null);
  const [gst, setGst] = useState<Json>(null);
  const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v)).toString();
  useEffect(() => {
    api.get(`/admin/reports/sales?${qs}`).then((r) => setData(r.data));
    api.get(`/admin/reports/gst?from=${f.from}&to=${f.to}`).then((r) => setGst(r.data));
  }, [qs, f.from, f.to]);
  const total = (k: string) => (data?.rows || []).reduce((s: number, r: Json) => s + r[k], 0);
  return (
    <div>
      <PageTitle title="Reports">
        <button className="btn-outline" onClick={() => downloadFile(`/admin/reports/sales?${qs}&format=csv`, 'sales-report.csv')}>
          Sales CSV
        </button>
        {can('orders.manage') && (
          <button className="btn-outline" onClick={() => downloadFile(`/admin/orders/export?from=${f.from}&to=${f.to}${f.location ? `&location=${f.location}` : ''}`, 'orders.csv')}>
            Orders CSV
          </button>
        )}
      </PageTitle>
      <div className="mb-4 flex flex-wrap gap-2">
        <input type="date" className="input w-auto" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} />
        <input type="date" className="input w-auto" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} />
        <select className="input w-auto" value={f.location} onChange={(e) => setF({ ...f, location: e.target.value })}>
          <option value="">All locations</option>
          {locations.map((l) => (
            <option key={l._id} value={l._id}>
              {l.name}
            </option>
          ))}
        </select>
        <select className="input w-auto" value={f.groupBy} onChange={(e) => setF({ ...f, groupBy: e.target.value })}>
          <option value="day">By day</option>
          <option value="month">By month</option>
        </select>
      </div>
      {!data ? (
        <Loading />
      ) : (
        <div className="space-y-6">
          <div className="card overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Period</th>
                  <th>Channel</th>
                  <th>Orders</th>
                  <th>Gross</th>
                  <th>Discount</th>
                  <th>GST</th>
                  <th>Shipping</th>
                  <th>Refunds</th>
                  <th>Net</th>
                </tr>
              </thead>
              <tbody>
                {data.rows.map((r: Json, i: number) => (
                  <tr key={i}>
                    <td>{r.period}</td>
                    <td>{r.channel === 'pos' ? 'Store' : 'Online'}</td>
                    <td>{r.orders}</td>
                    <td>{inr(r.gross)}</td>
                    <td>{inr(r.discount)}</td>
                    <td>{inr(r.tax)}</td>
                    <td>{inr(r.shipping)}</td>
                    <td>{inr(r.refunds)}</td>
                    <td className="font-semibold">{inr(r.net)}</td>
                  </tr>
                ))}
                <tr className="font-bold">
                  <td colSpan={2}>Total</td>
                  <td>{total('orders')}</td>
                  <td>{inr(total('gross'))}</td>
                  <td>{inr(total('discount'))}</td>
                  <td>{inr(total('tax'))}</td>
                  <td>{inr(total('shipping'))}</td>
                  <td>{inr(total('refunds'))}</td>
                  <td>{inr(total('net'))}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div className="grid gap-6 md:grid-cols-3">
            <div className="card p-4 text-sm">
              <div className="label">By payment method</div>
              {data.byPayment.map((p: Json) => (
                <div key={p._id} className="flex justify-between py-0.5">
                  <span>{p._id?.toUpperCase()}</span>
                  <span>
                    {inr(p.amount)} ({p.orders})
                  </span>
                </div>
              ))}
            </div>
            <div className="card p-4 text-sm">
              <div className="label">By category</div>
              {data.byCategory.map((p: Json) => (
                <div key={p._id} className="flex justify-between py-0.5">
                  <span>{p._id}</span>
                  <span>
                    {inr(p.revenue)} ({p.units})
                  </span>
                </div>
              ))}
            </div>
            <div className="card p-4 text-sm">
              <div className="label">By location</div>
              {data.byLocation.map((p: Json) => (
                <div key={p._id} className="flex justify-between py-0.5">
                  <span>{p._id}</span>
                  <span>
                    {inr(p.amount)} ({p.orders})
                  </span>
                </div>
              ))}
            </div>
          </div>
          {gst && (
            <div className="card overflow-x-auto">
              <div className="p-3 text-sm font-semibold">GST summary (HSN-wise)</div>
              <table className="table">
                <thead>
                  <tr>
                    <th>HSN</th>
                    <th>Rate</th>
                    <th>Qty</th>
                    <th>Taxable</th>
                    <th>CGST</th>
                    <th>SGST</th>
                    <th>IGST</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {gst.rows.map((r: Json, i: number) => (
                    <tr key={i}>
                      <td>{r.hsn}</td>
                      <td>{r.gstRate}%</td>
                      <td>{r.qty}</td>
                      <td>{inr(r.taxable)}</td>
                      <td>{inr(r.cgst)}</td>
                      <td>{inr(r.sgst)}</td>
                      <td>{inr(r.igst)}</td>
                      <td>{inr(r.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
