import { useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Alert, Badge, Empty, Field, Loading, Modal, PageTitle, Pager, staggerStyle } from '../../components/ui';
import { api, downloadFile, errorMessage } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { dateTime, INDIAN_STATES, inr, label } from '../../lib/format';
import type { Location } from '../../lib/types';
import { useLocations } from '../../lib/useLocations';

interface StockRow {
  product: string;
  name: string;
  image: string;
  category: string;
  sku: string;
  barcode: string;
  options: Record<string, string>;
  price: number;
  costPrice: number;
  qty: number;
  lowStockAt: number;
}

export function LocationPicker({ value, onChange, locations }: { value: string; onChange: (id: string) => void; locations: Location[] }) {
  return (
    <select className="input w-auto" value={value} onChange={(e) => onChange(e.target.value)}>
      {locations.map((l) => (
        <option key={l._id} value={l._id}>
          {l.name} ({l.code}){l.fulfilsOnline ? ' · online' : ''}
        </option>
      ))}
    </select>
  );
}

export function Stock() {
  const locations = useLocations();
  const [params, setParams] = useSearchParams();
  const [picked, setLoc] = useState('');
  const loc = picked || (locations.find((l) => l.fulfilsOnline) || locations[0])?._id || '';
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ items: StockRow[]; total: number; pages: number; stockValue: number } | null>(null);
  const [edit, setEdit] = useState<{ row: StockRow; mode: 'set' | 'add' | 'remove'; qty: number; lowStockAt: number; reason: string; note: string } | null>(null);
  const [error, setError] = useState('');
  const low = params.get('low') === '1';

  const load = () => loc && api.get(`/admin/inventory/stock?location=${loc}&q=${encodeURIComponent(q)}&page=${page}${low ? '&low=1' : ''}`).then((r) => setData(r.data));
  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loc, q, page, low]);

  const save = async () => {
    if (!edit) return;
    try {
      await api.post('/admin/inventory/stock/adjust', { location: loc, mode: edit.mode, reason: edit.reason, note: edit.note, items: [{ sku: edit.row.sku, qty: edit.qty, lowStockAt: edit.lowStockAt }] });
      setEdit(null);
      setError('');
      load();
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  return (
    <div>
      <PageTitle title="Stock">
        <button className="btn-outline" onClick={() => downloadFile(`/admin/inventory/stock/export?location=${loc}`, 'stock.csv')}>
          Export CSV
        </button>
      </PageTitle>
      <div className="animate-fade-up mb-3 flex flex-wrap items-center gap-2" style={{ animationDelay: '110ms' }}>
        <LocationPicker value={loc} onChange={(v) => (setLoc(v), setPage(1))} locations={locations} />
        <input className="input max-w-xs" placeholder="Search name, SKU, barcode" value={q} onChange={(e) => (setQ(e.target.value), setPage(1))} />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={low} onChange={(e) => setParams(e.target.checked ? { low: '1' } : {})} /> Low stock only
        </label>
        {data && <span className="ml-auto text-sm text-slate-500">Stock value at cost: {inr(data.stockValue)}</span>}
      </div>
      {!data ? (
        <Loading />
      ) : (
        <div key={`${loc}-${q}-${low}-${page}`} className="card animate-fade-up overflow-x-auto" style={{ animationDelay: '130ms' }}>
          <table className="table">
            <thead>
              <tr>
                <th>Product</th>
                <th>SKU</th>
                <th>Barcode</th>
                <th>Price</th>
                <th>Qty</th>
                <th>Alert at</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((r, i) => (
                <tr key={r.sku} className="animate-fade-up" style={staggerStyle(i, 150)}>
                  <td>
                    <div className="animate-fade-up font-medium text-slate-900" style={staggerStyle(i, 180)}>{r.name}</div>
                    <div className="text-xs text-slate-500">{Object.entries(r.options || {}).map(([k, v]) => `${k}: ${v}`).join(', ')}</div>
                  </td>
                  <td>{r.sku}</td>
                  <td className="text-xs">{r.barcode}</td>
                  <td>{inr(r.price)}</td>
                  <td>
                    <span className={`animate-fade-up inline-block ${r.qty <= r.lowStockAt ? 'font-bold text-amber-600' : ''}`} style={staggerStyle(i, 180)}>{r.qty}</span>
                  </td>
                  <td>{r.lowStockAt}</td>
                  <td>
                    <button className="link" onClick={() => setEdit({ row: r, mode: 'add', qty: 0, lowStockAt: r.lowStockAt, reason: 'purchase', note: '' })}>
                      Adjust
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!data.items.length && <Empty>No SKUs.</Empty>}
        </div>
      )}
      {data && <Pager page={page} pages={data.pages} onPage={setPage} />}
      <Modal title={`Adjust ${edit?.row.sku}`} open={Boolean(edit)} onClose={() => setEdit(null)}>
        {edit && (
          <div className="space-y-3">
            <div className="text-sm">
              Current: <b>{edit.row.qty}</b>
            </div>
            <div className="flex gap-2">
              {(['add', 'remove', 'set'] as const).map((m) => (
                <button key={m} className={m === edit.mode ? 'btn-dark btn-sm' : 'btn-outline btn-sm'} onClick={() => setEdit({ ...edit, mode: m, reason: m === 'add' ? 'purchase' : 'adjustment' })}>
                  {m === 'add' ? 'Stock in' : m === 'remove' ? 'Stock out' : 'Set count'}
                </button>
              ))}
            </div>
            <Field label="Quantity">
              <input className="input" type="number" min={0} value={edit.qty} onChange={(e) => setEdit({ ...edit, qty: Number(e.target.value) })} />
            </Field>
            <Field label="Low-stock alert at">
              <input className="input" type="number" min={0} value={edit.lowStockAt} onChange={(e) => setEdit({ ...edit, lowStockAt: Number(e.target.value) })} />
            </Field>
            <Field label="Note (supplier bill no, reason)">
              <input className="input" value={edit.note} onChange={(e) => setEdit({ ...edit, note: e.target.value })} />
            </Field>
            {error && <Alert>{error}</Alert>}
            <button className="btn-primary" onClick={save}>
              Save
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
}

interface Transfer {
  _id: string;
  number: string;
  from: { _id: string; name: string; code: string };
  to: { _id: string; name: string; code: string };
  items: { sku: string; name: string; qty: number }[];
  status: string;
  note: string;
  createdBy?: { name: string };
  receivedBy?: { name: string };
  createdAt: string;
  receivedAt?: string;
}

export function Transfers() {
  const all = useLocations();
  const [list, setList] = useState<Transfer[] | null>(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ from: '', to: '', note: '', lines: '' });
  const [error, setError] = useState('');
  const load = () => api.get('/admin/inventory/transfers').then((r) => setList(r.data.items));
  useEffect(() => {
    load();
  }, []);
  const create = async (e: FormEvent) => {
    e.preventDefault();
    const items = form.lines
      .split('\n')
      .map((l) => l.split(/[,\s]+/).filter(Boolean))
      .filter((p) => p.length >= 2)
      .map(([sku, qty]) => ({ sku, qty: Number(qty) }));
    try {
      await api.post('/admin/inventory/transfers', { from: form.from, to: form.to, note: form.note, items });
      setOpen(false);
      setForm({ from: '', to: '', note: '', lines: '' });
      load();
    } catch (err) {
      setError(errorMessage(err));
    }
  };
  const act = async (t: Transfer, action: 'receive' | 'cancel') => {
    try {
      await api.post(`/admin/inventory/transfers/${t._id}/${action}`);
      load();
    } catch (err) {
      alert(errorMessage(err));
    }
  };
  if (!list) return <Loading />;
  return (
    <div>
      <PageTitle title="Stock transfers">
        <button className="btn-primary" onClick={() => (setError(''), setForm({ ...form, from: all[0]?._id || '', to: all[1]?._id || '' }), setOpen(true))}>
          New transfer
        </button>
      </PageTitle>
      <div className="card overflow-x-auto">
        <table className="table">
          <thead>
            <tr>
              <th>No.</th>
              <th>From → To</th>
              <th>Items</th>
              <th>Status</th>
              <th>Created</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {list.map((t) => (
              <tr key={t._id}>
                <td>{t.number}</td>
                <td>
                  {t.from?.name} → {t.to?.name}
                  {t.note && <div className="text-xs text-slate-500">{t.note}</div>}
                </td>
                <td className="text-xs">
                  {t.items.map((i) => (
                    <div key={i.sku}>
                      {i.qty} × {i.sku}
                    </div>
                  ))}
                </td>
                <td>
                  <Badge status={t.status === 'received' ? 'delivered' : t.status === 'cancelled' ? 'cancelled' : 'shipped'}>{label(t.status === 'dispatched' ? 'in_transit' : t.status)}</Badge>
                </td>
                <td className="text-xs">
                  {dateTime(t.createdAt)} {t.createdBy?.name}
                  {t.receivedAt && (
                    <div>
                      Received {dateTime(t.receivedAt)} {t.receivedBy?.name}
                    </div>
                  )}
                </td>
                <td className="whitespace-nowrap">
                  {t.status === 'dispatched' && (
                    <>
                      <button className="btn-dark btn-sm mr-2" onClick={() => act(t, 'receive')}>
                        Receive
                      </button>
                      <button className="btn-outline btn-sm" onClick={() => act(t, 'cancel')}>
                        Cancel
                      </button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!list.length && <Empty>No transfers yet.</Empty>}
      </div>
      <Modal title="New stock transfer" open={open} onClose={() => setOpen(false)}>
        <form onSubmit={create} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Field label="From">
              <select className="input" value={form.from} onChange={(e) => setForm({ ...form, from: e.target.value })}>
                {all.map((l) => (
                  <option key={l._id} value={l._id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="To">
              <select className="input" value={form.to} onChange={(e) => setForm({ ...form, to: e.target.value })}>
                {all.map((l) => (
                  <option key={l._id} value={l._id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <Field label="Items: one per line as SKU, qty" hint="Stock leaves the source now and arrives when the destination clicks Receive.">
            <textarea className="input font-mono" rows={6} placeholder={'WOU-TS-BLK-M, 5\nWOU-KD-24, 2'} value={form.lines} onChange={(e) => setForm({ ...form, lines: e.target.value })} />
          </Field>
          <Field label="Note">
            <input className="input" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
          </Field>
          {error && <Alert>{error}</Alert>}
          <button className="btn-primary">Dispatch</button>
        </form>
      </Modal>
    </div>
  );
}

interface Movement {
  _id: string;
  sku: string;
  product?: { name: string };
  location?: { code: string };
  change: number;
  balance: number;
  reason: string;
  ref: string;
  note: string;
  by?: { name: string };
  createdAt: string;
}

export function Movements() {
  const locations = useLocations();
  const [loc, setLoc] = useState('');
  const [sku, setSku] = useState('');
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<Movement[] | null>(null);
  useEffect(() => {
    const t = setTimeout(() => api.get(`/admin/inventory/stock/movements?page=${page}${loc ? `&location=${loc}` : ''}${sku ? `&sku=${encodeURIComponent(sku)}` : ''}`).then((r) => setItems(r.data.items)), 250);
    return () => clearTimeout(t);
  }, [loc, sku, page]);
  return (
    <div>
      <PageTitle title="Stock ledger" />
      <div className="mb-3 flex gap-2">
        <select className="input w-auto" value={loc} onChange={(e) => setLoc(e.target.value)}>
          <option value="">All locations</option>
          {locations.map((l) => (
            <option key={l._id} value={l._id}>
              {l.name}
            </option>
          ))}
        </select>
        <input className="input max-w-xs" placeholder="Exact SKU" value={sku} onChange={(e) => setSku(e.target.value)} />
      </div>
      {!items ? (
        <Loading />
      ) : (
        <div className="card overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th>When</th>
                <th>Location</th>
                <th>SKU</th>
                <th>Change</th>
                <th>Balance</th>
                <th>Reason</th>
                <th>Ref</th>
                <th>By</th>
              </tr>
            </thead>
            <tbody>
              {items.map((m) => (
                <tr key={m._id}>
                  <td className="whitespace-nowrap text-xs">{dateTime(m.createdAt)}</td>
                  <td>{m.location?.code}</td>
                  <td>
                    {m.sku}
                    <div className="text-xs text-slate-500">{m.product?.name}</div>
                  </td>
                  <td className={m.change > 0 ? 'text-green-700' : 'text-red-600'}>{m.change > 0 ? `+${m.change}` : m.change}</td>
                  <td>{m.balance}</td>
                  <td>{label(m.reason)}</td>
                  <td className="text-xs">
                    {m.ref} {m.note}
                  </td>
                  <td className="text-xs">{m.by?.name}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!items.length && <Empty>No movements.</Empty>}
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

const emptyLoc: Omit<Location, '_id'> & { _id?: string } = { name: '', code: '', type: 'store', phone: '', email: '', address: { line1: '', line2: '', city: '', state: 'Gujarat', pincode: '' }, gstin: '', image: '', fulfilsOnline: false, shiprocketPickup: '', isActive: true };

export function Locations() {
  const { can } = useAuth();
  const [list, setList] = useState<Location[] | null>(null);
  const [edit, setEdit] = useState<typeof emptyLoc | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const load = () => api.get('/admin/inventory/locations').then((r) => setList(r.data.locations));
  useEffect(() => {
    load();
  }, []);
  const uploadPhoto = async (f: File) => {
    setUploading(true);
    setError('');
    try {
      const fd = new FormData();
      fd.append('files', f);
      const r = await api.post('/admin/catalog/uploads', fd);
      setEdit((x) => x && { ...x, image: r.data.urls[0] });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setUploading(false);
    }
  };
  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!edit) return;
    const { _id, ...body } = edit;
    const clean = { ...body, address: { line1: body.address.line1, line2: body.address.line2, city: body.address.city, state: body.address.state, pincode: body.address.pincode } };
    try {
      if (_id) await api.put(`/admin/inventory/locations/${_id}`, clean);
      else await api.post('/admin/inventory/locations', clean);
      setEdit(null);
      load();
    } catch (err) {
      setError(errorMessage(err));
    }
  };
  if (!list) return <Loading />;
  const a = (k: keyof Location['address']) => ({ value: edit?.address[k] || '', onChange: (e: { target: { value: string } }) => setEdit({ ...edit!, address: { ...edit!.address, [k]: e.target.value } }) });
  return (
    <div>
      <PageTitle title="Stores & warehouses">
        {can('settings.manage') && (
          <button className="btn-primary" onClick={() => (setError(''), setEdit({ ...emptyLoc }))}>
            Add location
          </button>
        )}
      </PageTitle>
      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {list.map((l, i) => {
          const isWarehouse = l.type === 'warehouse';
          const hasPhoto = Boolean(l.image);
          const darkCard = isWarehouse || hasPhoto;
          return (
            <div
              key={l._id}
              className={`animate-fade-up group relative flex flex-col justify-between overflow-hidden rounded-3xl border shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${
                isWarehouse ? 'border-slate-800 bg-slate-900 text-white' : hasPhoto ? 'border-slate-800 bg-slate-900 text-white' : 'border-[#E5D7CE] bg-white text-slate-900'
              }`}
              style={staggerStyle(i, 140)}
            >
              {hasPhoto ? (
                <>
                  <img src={l.image} alt={l.name} className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/60 to-black/45" />
                </>
              ) : (
                <div className={`pointer-events-none absolute -bottom-5 -right-5 ${isWarehouse ? 'text-white/5' : 'text-[#C6522C]/5'}`}>
                  {isWarehouse ? (
                    <svg viewBox="0 0 24 24" fill="currentColor" className="h-32 w-32">
                      <path d="M12 2 2 7v2h20V7L12 2Zm-8 9v10h4v-7h8v7h4V11H4Zm6 10h4v-5h-4v5Z" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" fill="currentColor" className="h-32 w-32">
                      <path d="M4 4h16l1 5a3 3 0 0 1-5 2.2A3 3 0 0 1 12 12a3 3 0 0 1-4-.8A3 3 0 0 1 3 9l1-5Zm1 9.5V20h14v-6.5a5 5 0 0 1-3-.5 5 5 0 0 1-4 1 5 5 0 0 1-4-1 5 5 0 0 1-3 .5Z" />
                    </svg>
                  )}
                </div>
              )}

              <div className="relative p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3.5">
                    <div
                      className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl shadow-sm ${
                        darkCard ? 'bg-white/15 text-white ring-1 ring-white/25 backdrop-blur-sm' : 'bg-[#C6522C] text-white'
                      }`}
                    >
                      {isWarehouse ? (
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-7 w-7">
                          <path d="M22 8.35V20a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8.35A2 2 0 0 1 3.26 6.5l8-3.2a2 2 0 0 1 1.48 0l8 3.2A2 2 0 0 1 22 8.35Z" />
                          <path d="M6 18h12" />
                          <path d="M6 14h12" />
                          <rect width="12" height="12" x="6" y="10" />
                        </svg>
                      ) : (
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-7 w-7">
                          <path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7" />
                          <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
                          <path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4" />
                          <path d="M2 7h20" />
                          <path d="M22 7v3a2 2 0 0 1-2 2a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 16 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 12 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 8 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 4 12a2 2 0 0 1-2-2V7" />
                        </svg>
                      )}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className={`text-base font-extrabold leading-tight ${darkCard ? 'text-white' : 'text-slate-900'}`}>{l.name}</h3>
                        <span className={`rounded-md px-2 py-0.5 font-mono text-[11px] font-bold ${darkCard ? 'bg-white/20 text-white backdrop-blur-sm' : 'bg-[#FAF3EF] text-[#C6522C]'}`}>
                          {l.code}
                        </span>
                      </div>
                      <div className={`mt-1 text-xs font-medium ${darkCard ? 'text-white/80' : 'text-slate-500'}`}>
                        {isWarehouse ? 'Fulfilment Warehouse' : 'Retail Store'}
                      </div>
                    </div>
                  </div>
                  <Badge status={l.isActive ? 'paid' : 'cancelled'}>{l.isActive ? 'Active' : 'Inactive'}</Badge>
                </div>

                <div className={`mt-4 space-y-1.5 border-t pt-3.5 text-xs leading-relaxed ${darkCard ? 'border-white/15 text-white/85' : 'border-slate-100 text-slate-600'}`}>
                  <div>
                    {l.address?.line1}, {l.address?.city} – <span className={`font-semibold ${darkCard ? 'text-white' : 'text-slate-800'}`}>{l.address?.pincode}</span>
                  </div>
                  {l.phone && <div className="font-medium">Phone: {l.phone}</div>}
                  {l.fulfilsOnline && (
                    <div className={`mt-2 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold ${darkCard ? 'bg-emerald-500/25 text-emerald-200 backdrop-blur-sm' : 'bg-[#FAF3EF] text-[#C6522C]'}`}>
                      ● Ships online orders · Pickup “{l.shiprocketPickup || 'not set'}”
                    </div>
                  )}
                </div>
              </div>

              {can('settings.manage') && (
                <div className={`relative flex items-center justify-end border-t px-5 py-3 ${darkCard ? 'border-white/15 bg-black/25 backdrop-blur-sm' : 'border-slate-100 bg-[#FAF3EF]/60'}`}>
                  <button
                    type="button"
                    className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                      darkCard ? 'bg-white/15 text-white hover:bg-white/25' : 'bg-white text-[#C6522C] ring-1 ring-[#E5D7CE] hover:border-[#C6522C] hover:bg-[#C6522C] hover:text-white'
                    }`}
                    onClick={() => (setError(''), setEdit({ ...l, image: l.image || '' }))}
                  >
                    Edit location
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
      <Modal title={edit?._id ? 'Edit location' : 'New location'} open={Boolean(edit)} onClose={() => setEdit(null)} wide>
        {edit && (
          <form onSubmit={save} className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Name">
              <input className="input" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} required />
            </Field>
            <Field label="Code">
              <input className="input" value={edit.code} onChange={(e) => setEdit({ ...edit, code: e.target.value.toUpperCase() })} required />
            </Field>
            <Field label="Type">
              <select className="input" value={edit.type} onChange={(e) => setEdit({ ...edit, type: e.target.value as Location['type'] })}>
                <option value="store">Offline store</option>
                <option value="warehouse">Warehouse</option>
              </select>
            </Field>
            <Field label="Phone">
              <input className="input" value={edit.phone} onChange={(e) => setEdit({ ...edit, phone: e.target.value })} />
            </Field>

            <Field label="Address" className="sm:col-span-2">
              <input className="input" {...a('line1')} />
            </Field>
            <Field label="City">
              <input className="input" {...a('city')} />
            </Field>
            <Field label="Pincode">
              <input className="input" {...a('pincode')} />
            </Field>

            <Field label="State">
              <select className="input" {...a('state')}>
                {INDIAN_STATES.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </Field>
            <Field label="GSTIN (if different)">
              <input className="input" value={edit.gstin} onChange={(e) => setEdit({ ...edit, gstin: e.target.value })} />
            </Field>
            <Field label="Shiprocket pickup location name" hint="Same as Shiprocket > Pickup addresses" className="sm:col-span-2">
              <input className="input" value={edit.shiprocketPickup} onChange={(e) => setEdit({ ...edit, shiprocketPickup: e.target.value })} />
            </Field>

            <Field label="Store / location photo (optional)" className="sm:col-span-2">
              <div className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-3 py-2">
                <div className="flex items-center gap-3">
                  {edit.image ? (
                    <img src={edit.image} alt="" className="h-10 w-10 rounded-lg border border-slate-200 bg-white object-cover" />
                  ) : (
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-400">IMG</div>
                  )}
                  <div className="text-xs text-slate-500">
                    <div className="font-medium text-slate-700">{edit.image ? 'Photo uploaded' : 'Upload store photo'}</div>
                    <div>Shown as card background</div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {edit.image && (
                    <button type="button" className="btn-outline btn-sm text-red-600" onClick={() => setEdit({ ...edit, image: '' })}>
                      Remove
                    </button>
                  )}
                  <label className="btn-outline btn-sm cursor-pointer">
                    {uploading ? 'Uploading...' : edit.image ? 'Change' : 'Choose'}
                    <input type="file" accept="image/*" className="hidden" disabled={uploading} onChange={(e) => e.target.files?.[0] && uploadPhoto(e.target.files[0])} />
                  </label>
                </div>
              </div>
            </Field>

            <div className="flex flex-col justify-center gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50/50 px-3.5 py-2.5 sm:col-span-2">
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" checked={edit.fulfilsOnline} onChange={(e) => setEdit({ ...edit, fulfilsOnline: e.target.checked })} />
                <span>Ships online orders (website stock comes from here)</span>
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" checked={edit.isActive} onChange={(e) => setEdit({ ...edit, isActive: e.target.checked })} />
                <span>Active</span>
              </label>
            </div>

            {error && (
              <div className="sm:col-span-2 lg:col-span-4">
                <Alert>{error}</Alert>
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-3 sm:col-span-2 lg:col-span-4">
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
