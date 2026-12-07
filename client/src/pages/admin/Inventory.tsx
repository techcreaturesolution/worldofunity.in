import { useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Alert, Badge, Empty, Field, Loading, Modal, PageTitle, Pager } from '../../components/ui';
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
      <div className="mb-3 flex flex-wrap items-center gap-2">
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
        <div className="card overflow-x-auto">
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
              {data.items.map((r) => (
                <tr key={r.sku}>
                  <td>
                    {r.name}
                    <div className="text-xs text-slate-500">{Object.entries(r.options || {}).map(([k, v]) => `${k}: ${v}`).join(', ')}</div>
                  </td>
                  <td>{r.sku}</td>
                  <td className="text-xs">{r.barcode}</td>
                  <td>{inr(r.price)}</td>
                  <td>
                    <span className={r.qty <= r.lowStockAt ? 'font-bold text-amber-600' : ''}>{r.qty}</span>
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

const emptyLoc: Omit<Location, '_id'> & { _id?: string } = { name: '', code: '', type: 'store', phone: '', email: '', address: { line1: '', line2: '', city: '', state: 'Gujarat', pincode: '' }, gstin: '', fulfilsOnline: false, shiprocketPickup: '', isActive: true };

export function Locations() {
  const { can } = useAuth();
  const [list, setList] = useState<Location[] | null>(null);
  const [edit, setEdit] = useState<typeof emptyLoc | null>(null);
  const [error, setError] = useState('');
  const load = () => api.get('/admin/inventory/locations').then((r) => setList(r.data.locations));
  useEffect(() => {
    load();
  }, []);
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
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {list.map((l) => (
          <div key={l._id} className="card p-4 text-sm">
            <div className="flex items-center justify-between">
              <div className="font-semibold">
                {l.name} <span className="text-slate-500">({l.code})</span>
              </div>
              <Badge status={l.isActive ? 'paid' : 'cancelled'}>{label(l.type)}</Badge>
            </div>
            <div className="mt-1 text-slate-600">
              {l.address?.line1}, {l.address?.city} {l.address?.pincode}
            </div>
            {l.fulfilsOnline && <div className="mt-1 text-xs font-semibold text-brand-700">Ships online orders · Shiprocket pickup “{l.shiprocketPickup || 'not set'}”</div>}
            {can('settings.manage') && (
              <button className="link mt-2 text-xs" onClick={() => (setError(''), setEdit({ ...l }))}>
                Edit
              </button>
            )}
          </div>
        ))}
      </div>
      <Modal title={edit?._id ? 'Edit location' : 'New location'} open={Boolean(edit)} onClose={() => setEdit(null)}>
        {edit && (
          <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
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
            <label className="flex items-center gap-2 text-sm sm:col-span-2">
              <input type="checkbox" checked={edit.fulfilsOnline} onChange={(e) => setEdit({ ...edit, fulfilsOnline: e.target.checked })} /> Ships online orders (website stock comes from here)
            </label>
            <Field label="Shiprocket pickup location name" hint="Exactly as added in Shiprocket > Settings > Pickup addresses" className="sm:col-span-2">
              <input className="input" value={edit.shiprocketPickup} onChange={(e) => setEdit({ ...edit, shiprocketPickup: e.target.value })} />
            </Field>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={edit.isActive} onChange={(e) => setEdit({ ...edit, isActive: e.target.checked })} /> Active
            </label>
            {error && (
              <div className="sm:col-span-2">
                <Alert>{error}</Alert>
              </div>
            )}
            <button className="btn-primary sm:col-span-2">Save</button>
          </form>
        )}
      </Modal>
    </div>
  );
}
