import { useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Alert, Badge, Empty, Field, Loading, Modal, PageTitle, Pager } from '../../components/ui';
import { api, downloadFile, errorMessage } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { dateTime, imgUrl, INDIAN_STATES, inr, label } from '../../lib/format';
import type { Location } from '../../lib/types';
import { staggerStyle } from '../../lib/uiHelpers';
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

      {data && (
        <div className="mb-5 grid gap-4 lg:grid-cols-[1fr_280px]">
          <div className="animate-fade-up grid gap-4 rounded-3xl bg-white p-5 ring-1 ring-slate-200/70 sm:grid-cols-3" style={staggerStyle(0, 100)}>
            <div className="py-1 sm:pr-3">
              <div className="text-xs font-medium text-slate-500">Total SKUs</div>
              <div className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">{data.total}</div>
              <div className="mt-1.5 text-xs font-medium text-slate-400">Tracked at selected store</div>
            </div>
            <div className="border-t border-slate-300/70 py-1 pt-3 sm:border-l sm:border-t-0 sm:px-4 sm:pt-1">
              <div className="text-xs font-medium text-slate-500">Units on page</div>
              <div className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                {data.items.reduce((s, r) => s + r.qty, 0)}
              </div>
              <div className="mt-1.5 text-xs font-semibold text-emerald-700">Available inventory</div>
            </div>
            <div className="border-t border-slate-300/70 py-1 pt-3 sm:border-l sm:border-t-0 sm:px-4 sm:pt-1">
              <div className="text-xs font-medium text-slate-500">Low-stock SKUs</div>
              <div className="mt-1 text-2xl font-extrabold tracking-tight text-amber-600 sm:text-3xl">
                {data.items.filter((r) => r.qty <= r.lowStockAt).length}
              </div>
              <div className="mt-1.5 text-xs font-medium text-slate-400">At or below alert level</div>
            </div>
          </div>

          <div className="animate-fade-up flex flex-col justify-between rounded-3xl bg-[#C6522C] p-5 text-white shadow-sm" style={staggerStyle(1, 120)}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-white/75">Inventory Value</div>
                <div className="mt-0.5 text-sm font-semibold text-white/95">Stock value at cost</div>
              </div>
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/20 text-sm font-bold">₹</span>
            </div>
            <div className="my-2 text-3xl font-extrabold tracking-tight">{inr(data.stockValue)}</div>
            <div className="text-xs text-white/85">Across active SKUs in location</div>
          </div>
        </div>
      )}

      <div className="card animate-fade-up mb-4 flex flex-wrap items-center justify-between gap-3 p-3.5" style={{ animationDelay: '110ms' }}>
        <div className="flex flex-wrap items-center gap-2.5">
          <LocationPicker value={loc} onChange={(v) => (setLoc(v), setPage(1))} locations={locations} />
          <div className="relative w-64">
            <input
              className="input pl-9"
              placeholder="Search name, SKU, barcode"
              value={q}
              onChange={(e) => (setQ(e.target.value), setPage(1))}
            />
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
          </div>
          <label
            className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
              low ? 'border-[#C6522C] bg-[#FAF3EF] text-[#C6522C]' : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
            }`}
          >
            <input type="checkbox" checked={low} onChange={(e) => setParams(e.target.checked ? { low: '1' } : {})} />
            <span>Low stock only</span>
          </label>
        </div>
        {data && (
          <span className="rounded-full bg-[#FAF3EF] px-3 py-1 text-xs font-semibold text-[#C6522C] ring-1 ring-[#E5D7CE]">
            {data.total} {data.total === 1 ? 'SKU' : 'SKUs'}
          </span>
        )}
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
                <th className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((r, i) => {
                const isOut = r.qty <= 0;
                const isLow = r.qty <= r.lowStockAt;
                return (
                  <tr key={r.sku} className="animate-fade-up" style={staggerStyle(i, 150)}>
                    <td>
                      <div className="flex items-center gap-3">
                        {r.image ? (
                          <img src={imgUrl(r.image, 120)} alt="" className="h-10 w-10 shrink-0 rounded-lg border border-slate-200 object-cover" loading="lazy" decoding="async" />
                        ) : (
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-[10px] font-semibold text-slate-400">
                            IMG
                          </div>
                        )}
                        <div>
                          <div className="font-semibold text-slate-900">{r.name}</div>
                          <div className="text-xs text-slate-400">{Object.entries(r.options || {}).map(([k, v]) => `${k}: ${v}`).join(', ')}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-xs font-semibold text-slate-700">{r.sku}</span>
                    </td>
                    <td className="font-mono text-xs text-slate-500">{r.barcode || '—'}</td>
                    <td className="font-semibold text-slate-900">{inr(r.price)}</td>
                    <td>
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          isOut ? 'bg-red-50 text-red-600' : isLow ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {r.qty}
                      </span>
                    </td>
                    <td className="text-xs font-medium text-slate-500">{r.lowStockAt}</td>
                    <td className="text-right">
                      <button
                        type="button"
                        className="btn-outline btn-sm"
                        onClick={() => setEdit({ row: r, mode: 'add', qty: 0, lowStockAt: r.lowStockAt, reason: 'purchase', note: '' })}
                      >
                        Adjust
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!data.items.length && <Empty>No SKUs found.</Empty>}
        </div>
      )}
      {data && <Pager page={page} pages={data.pages} onPage={setPage} />}

      <Modal title={`Adjust ${edit?.row.sku}`} open={Boolean(edit)} onClose={() => setEdit(null)}>
        {edit && (
          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-xl border border-[#E5D7CE] bg-[#FAF3EF] px-4 py-3 text-sm">
              <div>
                <div className="font-bold text-slate-900">{edit.row.name}</div>
                <div className="text-xs text-slate-500">{edit.row.sku}</div>
              </div>
              <div className="text-right">
                <div className="text-[11px] font-semibold uppercase text-slate-400">Current</div>
                <div className="text-lg font-extrabold text-[#C6522C]">{edit.row.qty}</div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {(['add', 'remove', 'set'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  className={`rounded-xl py-2 text-xs font-bold transition ${
                    m === edit.mode ? 'bg-[#C6522C] text-white shadow-sm' : 'border border-slate-200 bg-white text-slate-600 hover:border-[#C6522C]'
                  }`}
                  onClick={() => setEdit({ ...edit, mode: m, reason: m === 'add' ? 'purchase' : 'adjustment' })}
                >
                  {m === 'add' ? 'Stock in' : m === 'remove' ? 'Stock out' : 'Set count'}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Quantity">
                <input className="input" type="number" min={0} value={edit.qty} onChange={(e) => setEdit({ ...edit, qty: Number(e.target.value) })} />
              </Field>
              <Field label="Low-stock alert at">
                <input className="input" type="number" min={0} value={edit.lowStockAt} onChange={(e) => setEdit({ ...edit, lowStockAt: Number(e.target.value) })} />
              </Field>
            </div>

            <Field label="Note (supplier bill no, reason)">
              <input className="input" placeholder="e.g. Purchase invoice #104" value={edit.note} onChange={(e) => setEdit({ ...edit, note: e.target.value })} />
            </Field>
            {error && <Alert>{error}</Alert>}
            <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-3">
              <button type="button" className="btn-outline" onClick={() => setEdit(null)}>
                Cancel
              </button>
              <button type="button" className="btn-primary px-6" onClick={save}>
                Save
              </button>
            </div>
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
  const [form, setForm] = useState({ from: '', to: '', note: '' });
  const [picked, setPicked] = useState<Record<string, number>>({});
  const [itemSearch, setItemSearch] = useState('');
  const [stockData, setStockData] = useState<{ loc: string; items: StockRow[] } | null>(null);
  const [stockErr, setStockErr] = useState<{ loc: string; msg: string } | null>(null);
  const [dispatching, setDispatching] = useState(false);
  const [error, setError] = useState('');
  const load = () => api.get('/admin/inventory/transfers').then((r) => setList(r.data.items));
  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (!open || !form.from) return;
    let live = true;
    api
      .get(`/admin/inventory/stock?location=${encodeURIComponent(form.from)}&limit=500`)
      .then((r) => {
        if (!live) return;
        const inStock = (r.data.items as StockRow[]).filter((item) => item.qty > 0);
        setStockData({ loc: form.from, items: inStock });
        setStockErr(null);
      })
      .catch((err) => {
        if (!live) return;
        setStockErr({ loc: form.from, msg: errorMessage(err) });
      });
    return () => {
      live = false;
    };
  }, [open, form.from]);

  const sourceStock = stockData?.loc === form.from ? stockData.items : null;
  const stockError = stockErr?.loc === form.from ? stockErr.msg : '';
  const loadingStock = open && Boolean(form.from) && sourceStock === null && !stockError;

  const openModal = () => {
    const first = all[0]?._id || '';
    const second = all.find((l) => l._id !== first)?._id || '';
    setError('');
    setForm({ from: first, to: second, note: '' });
    setPicked({});
    setItemSearch('');
    setStockData(null);
    setStockErr(null);
    setOpen(true);
  };

  const changeFrom = (nextFrom: string) => {
    setPicked({});
    setItemSearch('');
    setStockData(null);
    setStockErr(null);
    setError('');
    setForm((prev) => ({
      ...prev,
      from: nextFrom,
      to: prev.to === nextFrom ? all.find((l) => l._id !== nextFrom)?._id || '' : prev.to,
    }));
  };

  const toggleItem = (item: StockRow) => {
    setPicked((prev) => {
      if (prev[item.sku]) {
        const next = { ...prev };
        delete next[item.sku];
        return next;
      }
      return { ...prev, [item.sku]: 1 };
    });
  };

  const setItemQty = (item: StockRow, rawQty: number) => {
    setPicked((prev) => {
      if (!Number.isFinite(rawQty) || rawQty <= 0) {
        const next = { ...prev };
        delete next[item.sku];
        return next;
      }
      const clamped = Math.min(item.qty, Math.floor(rawQty));
      return { ...prev, [item.sku]: clamped };
    });
  };

  const selectedEntries = Object.entries(picked).filter(([, qty]) => qty > 0);
  const totalUnits = selectedEntries.reduce((s, [, qty]) => s + qty, 0);
  const filteredStock = (sourceStock || []).filter((item) => {
    const q = itemSearch.trim().toLowerCase();
    if (!q) return true;
    return item.name.toLowerCase().includes(q) || item.sku.toLowerCase().includes(q) || item.barcode?.toLowerCase().includes(q);
  });

  const create = async (e: FormEvent) => {
    e.preventDefault();
    if (dispatching) return;
    if (!form.from || !form.to) {
      setError('Select both source and destination locations');
      return;
    }
    if (form.from === form.to) {
      setError('Source and destination locations must be different');
      return;
    }
    if (!selectedEntries.length) {
      setError('Select at least one item and quantity to transfer');
      return;
    }
    setDispatching(true);
    setError('');
    try {
      const items = selectedEntries.map(([sku, qty]) => ({ sku, qty }));
      await api.post('/admin/inventory/transfers', { from: form.from, to: form.to, note: form.note.trim(), items });
      setOpen(false);
      setPicked({});
      setForm({ from: '', to: '', note: '' });
      load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setDispatching(false);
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
        <button className="btn-primary" onClick={openModal}>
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
      <Modal title="New stock transfer" open={open} onClose={() => setOpen(false)} wide>
        <form onSubmit={create} className="space-y-4">
          <div className="grid gap-3 rounded-2xl border border-[#E5D7CE] bg-[#FAF3EF]/60 p-3.5 sm:grid-cols-2">
            <Field label="From (Source)">
              <select className="input bg-white" value={form.from} onChange={(e) => changeFrom(e.target.value)}>
                {all.map((l) => (
                  <option key={l._id} value={l._id}>
                    {l.name} ({l.code})
                  </option>
                ))}
              </select>
            </Field>
            <Field label="To (Destination)">
              <select className="input bg-white" value={form.to} onChange={(e) => setForm({ ...form, to: e.target.value })}>
                {all.map((l) => (
                  <option key={l._id} value={l._id} disabled={l._id === form.from}>
                    {l.name} ({l.code})
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-slate-700">Select stock to transfer</div>
                <div className="text-[11px] text-slate-500">
                  {sourceStock ? `${sourceStock.length} item(s) available at source` : 'Loading source inventory…'}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input
                  className="input w-48 py-1.5 text-xs sm:w-60"
                  placeholder="Search product or SKU…"
                  value={itemSearch}
                  onChange={(e) => setItemSearch(e.target.value)}
                />
                {selectedEntries.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setPicked({})}
                    className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#C6522C] hover:bg-[#FAF3EF]"
                  >
                    Clear ({selectedEntries.length})
                  </button>
                )}
              </div>
            </div>

            {loadingStock ? (
              <div className="py-10">
                <Loading />
              </div>
            ) : stockError ? (
              <div className="p-4">
                <Alert>{stockError}</Alert>
              </div>
            ) : !filteredStock.length ? (
              <div className="py-10 text-center text-sm text-slate-500">
                {sourceStock?.length ? 'No matching items in this store.' : 'No stock available at the selected source location.'}
              </div>
            ) : (
              <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto">
                {filteredStock.map((item) => {
                  const qty = picked[item.sku] || 0;
                  const checked = qty > 0;
                  const optText = Object.values(item.options || {}).join(' / ');
                  return (
                    <div
                      key={item.sku}
                      className={`flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 transition ${
                        checked ? 'bg-[#FAF3EF]/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                        <input
                          type="checkbox"
                          className="h-4 w-4 shrink-0 accent-[#C6522C]"
                          checked={checked}
                          onChange={() => toggleItem(item)}
                        />
                        {item.image ? (
                          <img src={imgUrl(item.image, 100)} alt="" className="h-10 w-10 shrink-0 rounded-lg border border-slate-200 object-cover" loading="lazy" decoding="async" />
                        ) : (
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-[10px] font-semibold text-slate-400">
                            IMG
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold text-slate-900">
                            {item.name}
                            {optText && <span className="ml-1.5 text-xs font-normal text-slate-500">({optText})</span>}
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                            <span className="font-mono">{item.sku}</span>
                            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                              Avail: {item.qty}
                            </span>
                          </div>
                        </div>
                      </label>

                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Transfer qty</span>
                        <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white p-0.5">
                          <button
                            type="button"
                            aria-label="Decrease quantity"
                            disabled={qty <= 0}
                            onClick={() => setItemQty(item, qty - 1)}
                            className="flex h-7 w-7 items-center justify-center rounded-lg text-sm font-bold text-slate-600 transition hover:bg-slate-100 disabled:opacity-40"
                          >
                            −
                          </button>
                          <input
                            type="number"
                            min={0}
                            max={item.qty}
                            value={qty || ''}
                            placeholder="0"
                            onChange={(e) => setItemQty(item, Number(e.target.value))}
                            className="w-12 bg-transparent text-center text-sm font-bold text-slate-900 outline-none"
                          />
                          <button
                            type="button"
                            aria-label="Increase quantity"
                            disabled={qty >= item.qty}
                            onClick={() => setItemQty(item, qty + 1)}
                            className="flex h-7 w-7 items-center justify-center rounded-lg text-sm font-bold text-slate-600 transition hover:bg-slate-100 disabled:opacity-40"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/70 px-4 py-2.5 text-xs">
              <span className="text-slate-500">Stock leaves the source now and arrives when the destination clicks Receive.</span>
              <span className="font-bold text-slate-900">
                Selected: {selectedEntries.length} item(s) · {totalUnits} unit(s)
              </span>
            </div>
          </div>

          <Field label="Note (optional)">
            <input className="input" placeholder="Reason or reference for this transfer..." value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
          </Field>

          {error && <Alert>{error}</Alert>}

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-3">
            <button type="button" className="btn-outline" onClick={() => setOpen(false)}>
              Cancel
            </button>
            <button className="btn-primary px-6" disabled={dispatching || !selectedEntries.length || !form.from || !form.to || form.from === form.to}>
              {dispatching ? 'Dispatching…' : `Dispatch${totalUnits ? ` (${totalUnits} units)` : ''}`}
            </button>
          </div>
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

const emptyLoc: Omit<Location, '_id'> & { _id?: string } = { name: '', code: '', type: 'store', phone: '', email: '', address: { line1: '', line2: '', city: '', state: 'Gujarat', pincode: '' }, gstin: '', image: '', fulfilsOnline: false, shipwayWarehouseId: '', isActive: true };

export function Locations() {
  const { can } = useAuth();
  const [list, setList] = useState<Location[] | null>(null);
  const [edit, setEdit] = useState<typeof emptyLoc | null>(null);
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState('');
  const [togglingId, setTogglingId] = useState('');
  const [pageError, setPageError] = useState('');
  const [pageInfo, setPageInfo] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState('');
  const [warehouses, setWarehouses] = useState<{ warehouseId: string; name: string; city: string; pincode: string; address1?: string; isDefault?: boolean }[] | null>(null);
  const [whLoading, setWhLoading] = useState(false);
  const [whDemo, setWhDemo] = useState(false);
  const fetchWarehouses = async () => {
    setWhLoading(true);
    setError('');
    try {
      const r = await api.get('/admin/inventory/shipway-warehouses');
      setWarehouses(r.data.warehouses || []);
      setWhDemo(Boolean(r.data.demo));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setWhLoading(false);
    }
  };
  const syncShipway = async () => {
    setSyncing(true);
    setPageError('');
    setPageInfo('');
    try {
      const r = await api.post('/admin/inventory/shipway-warehouses/sync');
      setList(r.data.locations || []);
      setPageInfo(`Synced ${r.data.total} warehouse${r.data.total === 1 ? '' : 's'} from Shipway${r.data.demo ? ' (demo)' : ''}: ${r.data.created} added, ${r.data.updated} updated.`);
    } catch (err) {
      setPageError(errorMessage(err));
    } finally {
      setSyncing(false);
    }
  };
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
  const locPayload = (src: typeof emptyLoc, isActiveOverride?: boolean) => {
    const { _id: _, ...body } = src;
    return {
      ...body,
      ...(isActiveOverride !== undefined ? { isActive: isActiveOverride } : {}),
      address: { line1: body.address.line1, line2: body.address.line2, city: body.address.city, state: body.address.state, pincode: body.address.pincode },
    };
  };
  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!edit) return;
    const clean = locPayload(edit);
    try {
      if (edit._id) await api.put(`/admin/inventory/locations/${edit._id}`, clean);
      else await api.post('/admin/inventory/locations', clean);
      setEdit(null);
      load();
    } catch (err) {
      setError(errorMessage(err));
    }
  };
  const toggleActive = async () => {
    if (!edit?._id || togglingId) return;
    if (edit.fulfilsOnline && edit.isActive) {
      setError('Select another location to ship online orders before marking this inactive');
      return;
    }
    setTogglingId(edit._id);
    setError('');
    try {
      await api.put(`/admin/inventory/locations/${edit._id}`, locPayload(edit, !edit.isActive));
      setEdit(null);
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setTogglingId('');
    }
  };
  const del = async (loc: Location) => {
    if (deletingId) return;
    if (!confirm(`Delete "${loc.name}" (${loc.code})?`)) return;
    setDeletingId(loc._id);
    setPageError('');
    try {
      await api.delete(`/admin/inventory/locations/${loc._id}`);
      if (edit?._id === loc._id) setEdit(null);
      await load();
    } catch (err) {
      const msg = errorMessage(err);
      setPageError(msg);
      if (edit?._id === loc._id) setError(msg);
    } finally {
      setDeletingId('');
    }
  };
  if (!list) return <Loading />;
  const a = (k: keyof Location['address']) => ({ value: edit?.address[k] || '', onChange: (e: { target: { value: string } }) => setEdit({ ...edit!, address: { ...edit!.address, [k]: e.target.value } }) });
  return (
    <div>
      <PageTitle title="Stores & warehouses">
        {can('settings.manage') && (
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="btn-outline" disabled={syncing} onClick={syncShipway}>
              {syncing ? 'Syncing…' : 'Sync from Shipway'}
            </button>
            <button className="btn-primary" onClick={() => (setError(''), setPageError(''), setEdit({ ...emptyLoc }))}>
              Add location
            </button>
          </div>
        )}
      </PageTitle>
      {pageError && (
        <div className="mb-4">
          <Alert>{pageError}</Alert>
        </div>
      )}
      {pageInfo && (
        <div className="mb-4">
          <Alert kind="success">{pageInfo}</Alert>
        </div>
      )}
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
                  <img src={imgUrl(l.image, 600)} alt={l.name} className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105" loading="lazy" decoding="async" />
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
                      ● Ships online orders · Warehouse ID “{l.shipwayWarehouseId || 'default'}”
                    </div>
                  )}
                </div>
              </div>

              {can('settings.manage') && (
                <div className={`relative flex items-center justify-end gap-2 border-t px-5 py-3 ${darkCard ? 'border-white/15 bg-black/25 backdrop-blur-sm' : 'border-slate-100 bg-[#FAF3EF]/60'}`}>
                  {!l.fulfilsOnline && (
                    <button
                      type="button"
                      disabled={deletingId === l._id}
                      className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition disabled:opacity-50 ${
                        darkCard
                          ? 'bg-red-500/20 text-red-200 hover:bg-red-500/35'
                          : 'bg-white text-red-600 ring-1 ring-red-200 hover:bg-red-600 hover:text-white'
                      }`}
                      onClick={() => del(l)}
                    >
                      {deletingId === l._id ? 'Deleting…' : 'Delete'}
                    </button>
                  )}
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
            <Field label="Shipway warehouse ID" hint="Optional if SHIPWAY_WAREHOUSE_ID is set in .env" className="sm:col-span-2">
              <div className="flex flex-col gap-2 sm:flex-row">
                <input className="input flex-1" placeholder="e.g. 12345" value={edit.shipwayWarehouseId} onChange={(e) => setEdit({ ...edit, shipwayWarehouseId: e.target.value })} />
                <button type="button" className="btn-outline shrink-0 whitespace-nowrap" disabled={whLoading} onClick={fetchWarehouses}>
                  {whLoading ? 'Fetching…' : 'Fetch from Shipway'}
                </button>
              </div>
              {warehouses && (
                <div className="mt-2">
                  {warehouses.length === 0 ? (
                    <div className="text-xs text-amber-700">No warehouses returned by Shipway.</div>
                  ) : (
                    <select
                      className="input"
                      value={edit.shipwayWarehouseId}
                      onChange={(e) => setEdit({ ...edit, shipwayWarehouseId: e.target.value })}
                    >
                      <option value="">Select a Shipway warehouse{whDemo ? ' (demo)' : ''}…</option>
                      {warehouses.map((w) => (
                        <option key={w.warehouseId} value={w.warehouseId}>
                          {w.name}
                          {w.isDefault ? ' ★' : ''}
                          {w.city || w.pincode ? ` — ${[w.city, w.pincode].filter(Boolean).join(' ')}` : ''} (ID: {w.warehouseId})
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}
            </Field>

            <Field label="Store / location photo (optional)" className="sm:col-span-2">
              <div className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-3 py-2">
                <div className="flex items-center gap-3">
                  {edit.image ? (
                    <img src={imgUrl(edit.image, 160)} alt="" className="h-10 w-10 rounded-lg border border-slate-200 bg-white object-cover" decoding="async" />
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

            <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-100 pt-3 sm:col-span-2 lg:col-span-4">
              <div className="flex flex-wrap items-center gap-2">
                {edit._id && !edit.fulfilsOnline && (
                  <>
                    <button
                      type="button"
                      disabled={togglingId === edit._id}
                      className={`btn-outline disabled:opacity-50 ${
                        edit.isActive
                          ? 'border-amber-300 text-amber-800 hover:bg-amber-50'
                          : 'border-emerald-300 text-emerald-700 hover:bg-emerald-50'
                      }`}
                      onClick={toggleActive}
                    >
                      {togglingId === edit._id ? 'Updating…' : edit.isActive ? 'Mark inactive' : 'Mark active'}
                    </button>
                    <button
                      type="button"
                      disabled={deletingId === edit._id}
                      className="btn-outline text-red-600 hover:bg-red-50 disabled:opacity-50"
                      onClick={() => del(edit as Location)}
                    >
                      {deletingId === edit._id ? 'Deleting…' : 'Delete location'}
                    </button>
                  </>
                )}
              </div>
              <div className="flex items-center gap-2.5">
                <button type="button" className="btn-outline" onClick={() => setEdit(null)}>
                  Cancel
                </button>
                <button className="btn-primary px-6">Save</button>
              </div>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
