import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Alert, Badge, Empty, Field, Loading, Modal, PageTitle, Pager } from '../../components/ui';
import { api, downloadFile, errorMessage } from '../../lib/api';
import { imgUrl, inr } from '../../lib/format';
import { useShop } from '../../lib/settings';
import type { Brand, Category, Product, Variant } from '../../lib/types';
import { staggerStyle } from '../../lib/uiHelpers';
import { useLocations } from '../../lib/useLocations';

const catName = (c: Product['category']) => (typeof c === 'object' ? c?.name : '');

export function Products() {
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ items: Product[]; total: number; pages: number } | null>(null);
  const [cats, setCats] = useState<Category[]>([]);
  const [selectedCat, setSelectedCat] = useState('');
  const [importMsg, setImportMsg] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [deleting, setDeleting] = useState(false);
  const loadCats = () => api.get('/admin/catalog/categories').then((r) => setCats(r.data.categories));
  const load = () =>
    api
      .get(`/admin/catalog/products?q=${encodeURIComponent(q)}&page=${page}${selectedCat ? `&category=${encodeURIComponent(selectedCat)}` : ''}`)
      .then((r) => setData(r.data));
  useEffect(() => {
    loadCats();
  }, []);
  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, page, selectedCat]);
  const importCsv = async (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    try {
      const r = await api.post('/admin/catalog/products/import', fd);
      setImportMsg(`Imported: ${r.data.created} created, ${r.data.updated} updated.${r.data.errors.length ? ` Errors: ${r.data.errors.slice(0, 5).join(' | ')}` : ''}`);
      load();
      loadCats();
    } catch (e) {
      setImportMsg(errorMessage(e));
    }
  };
  const del = async (id: string) => {
    if (!confirm('Delete this product? Products with orders are deactivated instead.')) return;
    try {
      const r = await api.delete(`/admin/catalog/products/${id}`);
      if (r.data.deactivated) alert(r.data.message);
      setSelected((s) => s.filter((x) => x !== id));
      load();
      loadCats();
    } catch (err) {
      alert(errorMessage(err));
    }
  };
  const allIds = data?.items.map((p) => p._id) || [];
  const allSelected = allIds.length > 0 && allIds.every((id) => selected.includes(id));
  const toggleAll = () => {
    setSelected((s) => (allSelected ? s.filter((id) => !allIds.includes(id)) : Array.from(new Set([...s, ...allIds]))));
  };
  const toggleOne = (id: string) => {
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  };
  const delSelected = async () => {
    if (!selected.length) return;
    if (!confirm(`Delete ${selected.length} selected product(s)? Products with orders are deactivated instead.`)) return;
    setDeleting(true);
    try {
      const results = await Promise.allSettled(selected.map((id) => api.delete(`/admin/catalog/products/${id}`)));
      const deactivated = results.filter((r) => r.status === 'fulfilled' && r.value.data.deactivated).length;
      const failed = results.filter((r) => r.status === 'rejected').length;
      if (deactivated || failed) {
        alert(`Done. ${deactivated ? `${deactivated} deactivated (had orders). ` : ''}${failed ? `${failed} failed.` : ''}`);
      }
      setSelected([]);
      load();
      loadCats();
    } finally {
      setDeleting(false);
    }
  };
  const mainCats = cats.filter((c) => !c.parent);
  const catTotal = (rootId: string): number => {
    const c = cats.find((x) => x._id === rootId);
    const children = cats.filter((x) => x.parent === rootId);
    return (c?.productCount || 0) + children.reduce((sum, ch) => sum + catTotal(ch._id), 0);
  };
  const allProductsCount = cats.reduce((sum, c) => sum + (c.productCount || 0), 0);
  const pickCat = (id: string) => {
    setSelectedCat(id);
    setPage(1);
    setSelected([]);
  };
  return (
    <div>
      <PageTitle title="Products">
        <button className="btn-outline" onClick={() => downloadFile('/admin/catalog/products/export', 'products.csv')}>
          Export CSV
        </button>
        <label className="btn-outline cursor-pointer">
          Import CSV
          <input type="file" accept=".csv" className="hidden" onChange={(e) => e.target.files?.[0] && importCsv(e.target.files[0])} />
        </label>
        <Link to="/admin/products/new" className="btn-primary">
          Add product
        </Link>
      </PageTitle>
      {importMsg && (
        <div className="mb-3">
          <Alert kind="info">{importMsg}</Alert>
        </div>
      )}
      <p className="mb-3 text-xs text-slate-500">CSV columns: sku, name, category_slug, brand, options (Size=M;Colour=Red), mrp, price, cost_price, gst_rate, hsn, barcode, weight_grams, active, stock (sets online warehouse stock).</p>
      {mainCats.length > 0 && (
        <div className="no-scrollbar mb-4 flex items-stretch gap-3 overflow-x-auto p-1">
          <button
            type="button"
            onClick={() => pickCat('')}
            className={`animate-fade-up flex w-28 shrink-0 flex-col items-center rounded-2xl p-2.5 text-center transition sm:w-32 ${
              !selectedCat ? 'bg-[#C6522C] text-white shadow-sm' : 'bg-white text-slate-900 ring-1 ring-[#E5D7CE] hover:ring-[#C6522C]'
            }`}
            style={staggerStyle(0, 100)}
          >
            <div className={`flex aspect-square w-full items-center justify-center rounded-xl ${!selectedCat ? 'bg-white/15' : 'bg-[#FAF3EF]'}`}>
              <svg viewBox="0 0 24 24" fill="currentColor" className={`h-7 w-7 ${!selectedCat ? 'text-white' : 'text-[#C6522C]'}`}>
                <path d="M4 4h7v7H4V4Zm9 0h7v7h-7V4ZM4 13h7v7H4v-7Zm9 0h7v7h-7v-7Z" />
              </svg>
            </div>
            <div className="animate-fade-up mt-2 w-full" style={staggerStyle(0, 130)}>
              <div className="truncate text-xs font-semibold sm:text-sm">All products</div>
              <div className={`text-[11px] ${!selectedCat ? 'text-white/80' : 'text-slate-500'}`}>{allProductsCount} products</div>
            </div>
          </button>
          {mainCats.map((c, idx) => {
            const active = selectedCat === c._id;
            return (
              <button
                key={c._id}
                type="button"
                onClick={() => pickCat(c._id)}
                className={`animate-fade-up flex w-28 shrink-0 flex-col items-center rounded-2xl p-2.5 text-center transition sm:w-32 ${
                  active ? 'bg-[#C6522C] text-white shadow-sm' : 'bg-white text-slate-900 ring-1 ring-[#E5D7CE] hover:ring-[#C6522C]'
                }`}
                style={staggerStyle(idx + 1, 100)}
              >
                <div className={`aspect-square w-full overflow-hidden rounded-xl ${active ? 'ring-1 ring-white/40' : 'bg-[#FAF3EF]'}`}>
                  {c.image ? (
                    <img src={imgUrl(c.image, 200)} alt={c.name} className="h-full w-full object-cover object-top" loading="lazy" decoding="async" />
                  ) : (
                    <div className={`flex h-full w-full items-center justify-center text-sm font-bold ${active ? 'text-white' : 'text-[#C6522C]'}`}>
                      {c.name.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                </div>
                <div className="animate-fade-up mt-2 w-full min-w-0" style={staggerStyle(idx + 1, 130)}>
                  <div className="truncate text-xs font-semibold sm:text-sm">{c.name}</div>
                  <div className={`text-[11px] ${active ? 'text-white/80' : 'text-slate-500'}`}>{catTotal(c._id)} products</div>
                </div>
              </button>
            );
          })}
        </div>
      )}
      <div className="animate-fade-up mb-3 flex flex-wrap items-center gap-3" style={{ animationDelay: '130ms' }}>
        <input className="input max-w-sm" placeholder="Search name, SKU or barcode" value={q} onChange={(e) => (setQ(e.target.value), setPage(1), setSelected([]))} />
        {selected.length > 0 && (
          <button className="btn-outline text-red-600" disabled={deleting} onClick={delSelected}>
            {deleting ? 'Deleting...' : `Delete selected (${selected.length})`}
          </button>
        )}
      </div>
      {!data ? (
        <Loading />
      ) : (
        <div key={`${selectedCat}-${q}-${page}`} className="card animate-fade-up overflow-x-auto" style={{ animationDelay: '140ms' }}>
          <table className="table">
            <thead>
              <tr>
                <th className="w-8">
                  <input type="checkbox" checked={allSelected} onChange={toggleAll} aria-label="Select all products" />
                </th>
                <th></th>
                <th>Product</th>
                <th>Category</th>
                <th>SKUs</th>
                <th>Price</th>
                <th>Stock (all)</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((p, i) => (
                <tr key={p._id} className="animate-fade-up" style={staggerStyle(i, 160)}>
                  <td className="w-8">
                    <input type="checkbox" checked={selected.includes(p._id)} onChange={() => toggleOne(p._id)} aria-label={`Select ${p.name}`} />
                  </td>
                  <td className="w-12">{p.images[0] && <img src={imgUrl(p.images[0], 120)} alt="" className="h-10 w-10 rounded object-cover" loading="lazy" decoding="async" />}</td>
                  <td>
                    <Link to={`/admin/products/${p._id}`} className="link animate-fade-up inline-block font-medium" style={staggerStyle(i, 190)}>
                      {p.name}
                    </Link>
                    {p.isFeatured && <span className="ml-2 text-xs text-amber-600">★ featured</span>}
                  </td>
                  <td>{catName(p.category)}</td>
                  <td>{p.variants.length}</td>
                  <td>{inr(Math.min(...p.variants.map((v) => v.price)))}</td>
                  <td>{p.totalStock}</td>
                  <td>
                    <Badge status={p.isActive ? 'paid' : 'cancelled'}>{p.isActive ? (p.onlineVisible ? 'Active' : 'Store only') : 'Inactive'}</Badge>
                  </td>
                  <td className="whitespace-nowrap text-right">
                    <Link to={`/admin/products/${p._id}`} className="link mr-3">
                      Edit
                    </Link>
                    <button className="text-red-600 hover:underline" onClick={() => del(p._id)}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!data.items.length && <Empty>No products found.</Empty>}
        </div>
      )}
      {data && <Pager page={page} pages={data.pages} onPage={setPage} />}
    </div>
  );
}

const newVariant = (): Variant => ({ sku: '', barcode: '', options: {}, mrp: 0, price: 0, costPrice: 0, weightGrams: 500, isActive: true });
const emptyProduct = { name: '', slug: '', shortDescription: '', description: '', category: '', brand: '', images: [] as string[], tags: [] as string[], hsn: '', gstRate: 18, optionNames: [] as string[], variants: [newVariant()], dimensions: { length: 20, breadth: 15, height: 5 }, isActive: true, isFeatured: false, onlineVisible: true, codAllowed: true, returnable: true, seo: { title: '', description: '' } };
type Form = typeof emptyProduct;

export function ProductForm() {
  const { id } = useParams();
  const nav = useNavigate();
  const isNew = !id || id === 'new';
  const [form, setForm] = useState<Form | null>(isNew ? emptyProduct : null);
  const [cats, setCats] = useState<Category[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [stock, setStock] = useState<{ sku: string; qty: number; location: { name: string; code: string } }[]>([]);
  const [opening, setOpening] = useState<Record<string, number>>({});
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');
  const locations = useLocations();

  useEffect(() => {
    api.get('/admin/catalog/categories').then((r) => setCats(r.data.categories));
    api.get('/admin/catalog/brands').then((r) => setBrands(r.data.brands));
    if (!isNew)
      api.get(`/admin/catalog/products/${id}`).then((r) => {
        const p = r.data.product;
        setForm({ ...emptyProduct, ...p, brand: p.brand || '', category: p.category, variants: p.variants.map((v: Variant) => ({ ...v, options: v.options || {} })) });
        setStock(r.data.stock);
      });
  }, [id, isNew]);

  if (!form) return <Loading />;
  const set = (patch: Partial<Form>) => setForm({ ...form, ...patch });
  const setV = (i: number, patch: Partial<Variant>) => set({ variants: form.variants.map((v, k) => (k === i ? { ...v, ...patch } : v)) });

  const upload = async (files: FileList) => {
    const fd = new FormData();
    [...files].forEach((f) => fd.append('files', f));
    try {
      const r = await api.post('/admin/catalog/uploads', fd);
      set({ images: [...form.images, ...r.data.urls] });
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const body = {
      ...form,
      brand: form.brand || null,
      tags: form.tags.filter(Boolean),
      optionNames: form.optionNames.filter(Boolean),
      variants: form.variants.map((v) => ({ ...v, mrp: Number(v.mrp), price: Number(v.price), costPrice: Number(v.costPrice || 0), weightGrams: Number(v.weightGrams || 0), options: Object.fromEntries(Object.entries(v.options).filter(([k, x]) => form.optionNames.includes(k) && x)) })),
      ...(isNew ? { openingStock: opening } : {}),
    };
    try {
      const r = isNew ? await api.post('/admin/catalog/products', body) : await api.put(`/admin/catalog/products/${id}`, body);
      if (isNew) nav(`/admin/products/${r.data.product._id}`, { replace: true });
      setSaved('Saved');
      setTimeout(() => setSaved(''), 2000);
    } catch (err) {
      setError(errorMessage(err));
    }
  };
  const del = async () => {
    if (!confirm('Delete this product? Products with orders are deactivated instead.')) return;
    const r = await api.delete(`/admin/catalog/products/${id}`);
    if (r.data.deactivated) alert(r.data.message);
    nav('/admin/products');
  };

  const sortedCats = sortTree(cats);

  return (
    <form onSubmit={save}>
      <PageTitle title={isNew ? 'New product' : form.name}>
        {!isNew && (
          <button type="button" className="btn-outline text-red-600" onClick={del}>
            Delete
          </button>
        )}
        <button className="btn-primary">Save product</button>
      </PageTitle>
      {error && (
        <div className="mb-3">
          <Alert>{error}</Alert>
        </div>
      )}
      {saved && (
        <div className="mb-3">
          <Alert kind="success">{saved}</Alert>
        </div>
      )}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-6">
          <div className="card grid gap-3 p-4 sm:grid-cols-2">
            <Field label="Name" className="sm:col-span-2">
              <input className="input" value={form.name} onChange={(e) => set({ name: e.target.value })} required />
            </Field>
            <Field label="Short description" className="sm:col-span-2">
              <input className="input" value={form.shortDescription} onChange={(e) => set({ shortDescription: e.target.value })} />
            </Field>
            <Field label="Description" className="sm:col-span-2">
              <textarea className="input" rows={6} value={form.description} onChange={(e) => set({ description: e.target.value })} />
            </Field>
            <Field label="Category">
              <select className="input" value={form.category} onChange={(e) => set({ category: e.target.value })} required>
                <option value="">Choose…</option>
                {sortedCats.map(([c, depth]) => (
                  <option key={c._id} value={c._id}>
                    {'— '.repeat(depth)}
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Brand">
              <select className="input" value={form.brand || ''} onChange={(e) => set({ brand: e.target.value })}>
                <option value="">No brand</option>
                {brands.map((b) => (
                  <option key={b._id} value={b._id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="HSN code">
              <input className="input" value={form.hsn} onChange={(e) => set({ hsn: e.target.value })} />
            </Field>
            <Field label="GST rate (prices include GST)">
              <select className="input" value={form.gstRate} onChange={(e) => set({ gstRate: Number(e.target.value) })}>
                {[0, 3, 5, 12, 18, 28].map((r) => (
                  <option key={r} value={r}>
                    {r}%
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Tags (comma separated)" className="sm:col-span-2">
              <input className="input" value={form.tags.join(', ')} onChange={(e) => set({ tags: e.target.value.split(',').map((t) => t.trim()) })} />
            </Field>
          </div>

          <div className="card p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-semibold">Variants / SKUs</h2>
              <button type="button" className="btn-outline btn-sm" onClick={() => set({ variants: [...form.variants, newVariant()] })}>
                Add variant
              </button>
            </div>
            <Field label="Option names (e.g. Size, Colour), comma separated">
              <input className="input" value={form.optionNames.join(', ')} onChange={(e) => set({ optionNames: e.target.value.split(',').map((t) => t.trim()).slice(0, 3) })} />
            </Field>
            <div className="mt-3 overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    {form.optionNames.filter(Boolean).map((o) => (
                      <th key={o}>{o}</th>
                    ))}
                    <th>SKU</th>
                    <th>Barcode</th>
                    <th>MRP</th>
                    <th>Price</th>
                    <th>Cost</th>
                    <th>Weight (g)</th>
                    <th>Active</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {form.variants.map((v, i) => (
                    <tr key={i}>
                      {form.optionNames.filter(Boolean).map((o) => (
                        <td key={o}>
                          <input className="input w-20" value={v.options[o] || ''} onChange={(e) => setV(i, { options: { ...v.options, [o]: e.target.value } })} />
                        </td>
                      ))}
                      <td>
                        <input className="input w-36" value={v.sku} onChange={(e) => setV(i, { sku: e.target.value.toUpperCase() })} required />
                      </td>
                      <td>
                        <input className="input w-32" value={v.barcode || ''} onChange={(e) => setV(i, { barcode: e.target.value })} />
                      </td>
                      <td>
                        <input className="input w-24" type="number" min={0} step="0.01" value={v.mrp} onChange={(e) => setV(i, { mrp: Number(e.target.value) })} />
                      </td>
                      <td>
                        <input className="input w-24" type="number" min={0} step="0.01" value={v.price} onChange={(e) => setV(i, { price: Number(e.target.value) })} />
                      </td>
                      <td>
                        <input className="input w-24" type="number" min={0} step="0.01" value={v.costPrice || 0} onChange={(e) => setV(i, { costPrice: Number(e.target.value) })} />
                      </td>
                      <td>
                        <input className="input w-20" type="number" min={0} value={v.weightGrams || 0} onChange={(e) => setV(i, { weightGrams: Number(e.target.value) })} />
                      </td>
                      <td>
                        <input type="checkbox" checked={v.isActive} onChange={(e) => setV(i, { isActive: e.target.checked })} />
                      </td>
                      <td>
                        {form.variants.length > 1 && (
                          <button type="button" className="text-red-600" onClick={() => set({ variants: form.variants.filter((_, k) => k !== i) })}>
                            ✕
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {isNew ? (
            <div className="card p-4">
              <h2 className="mb-2 font-semibold">Opening stock (per variant)</h2>
              <div className="grid gap-3 sm:grid-cols-3">
                {locations.map((l) => (
                  <Field key={l._id} label={`${l.name} (${l.code})`}>
                    <input className="input" type="number" min={0} value={opening[l._id] || 0} onChange={(e) => setOpening({ ...opening, [l._id]: Number(e.target.value) })} />
                  </Field>
                ))}
              </div>
            </div>
          ) : (
            <div className="card p-4">
              <h2 className="mb-2 font-semibold">Stock by location</h2>
              <table className="table">
                <thead>
                  <tr>
                    <th>SKU</th>
                    <th>Location</th>
                    <th>Qty</th>
                  </tr>
                </thead>
                <tbody>
                  {stock.map((s, i) => (
                    <tr key={i}>
                      <td>{s.sku}</td>
                      <td>{s.location?.name}</td>
                      <td>{s.qty}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <Link to="/admin/stock" className="link mt-2 inline-block text-sm">
                Adjust stock
              </Link>
            </div>
          )}
        </div>

        <div className="space-y-6">
          <div className="card p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-semibold text-slate-900">Product Images</h2>
              <span className="text-xs font-medium text-slate-500">{form.images.length} uploaded</span>
            </div>

            {form.images[0] && (
              <div className="relative mb-3 overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                <img src={imgUrl(form.images[0], 600)} alt="Main product" className="aspect-[4/3] w-full object-cover object-top" decoding="async" />
                <span className="absolute left-2 top-2 rounded-md bg-[#C6522C] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white shadow">
                  Main
                </span>
                <button
                  type="button"
                  className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-white/95 text-xs font-bold text-red-600 shadow hover:bg-red-50"
                  onClick={() => set({ images: form.images.slice(1) })}
                  title="Remove main image"
                >
                  ✕
                </button>
              </div>
            )}

            {form.images.length > 1 && (
              <div className="mb-3">
                <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">More images</div>
                <div className="grid grid-cols-3 gap-2">
                  {form.images.slice(1).map((src, idx) => {
                    const realIdx = idx + 1;
                    return (
                      <div key={`${src}-${realIdx}`} className="group relative overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
                        <img src={imgUrl(src, 240)} alt="" className="aspect-square w-full object-cover" loading="lazy" decoding="async" />
                        <button
                          type="button"
                          className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-white/95 text-[10px] font-bold text-red-600 shadow hover:bg-red-50"
                          onClick={() => set({ images: form.images.filter((_, k) => k !== realIdx) })}
                          title="Remove image"
                        >
                          ✕
                        </button>
                        <button
                          type="button"
                          className="absolute inset-x-1 bottom-1 rounded bg-slate-900/80 py-0.5 text-[10px] font-semibold text-white opacity-0 transition group-hover:opacity-100"
                          onClick={() => set({ images: [src, ...form.images.filter((_, k) => k !== realIdx)] })}
                        >
                          Set main
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <label className="btn-outline w-full cursor-pointer border-dashed py-2.5 text-center">
              {form.images.length > 0 ? '+ Add more images' : 'Upload product images'}
              <input
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  if (e.target.files?.length) upload(e.target.files);
                  e.target.value = '';
                }}
              />
            </label>
            <p className="mt-1.5 text-center text-[11px] text-slate-400">Select one or multiple images. Shown below main image on store.</p>
          </div>
          <div className="card space-y-2 p-4 text-sm">
            {(
              [
                ['isActive', 'Active'],
                ['onlineVisible', 'Show on website (untick for store-only items)'],
                ['isFeatured', 'Featured on home page'],
                ['codAllowed', 'Cash on Delivery allowed'],
                ['returnable', 'Returnable'],
              ] as const
            ).map(([k, text]) => (
              <label key={k} className="flex items-center gap-2">
                <input type="checkbox" checked={form[k]} onChange={(e) => set({ [k]: e.target.checked } as Partial<Form>)} /> {text}
              </label>
            ))}
          </div>
          <div className="card grid grid-cols-3 gap-2 p-4">
            <div className="col-span-3 text-sm font-semibold">Package size (cm) for courier</div>
            {(['length', 'breadth', 'height'] as const).map((k) => (
              <Field key={k} label={k}>
                <input className="input" type="number" min={0.5} step="0.5" value={form.dimensions[k]} onChange={(e) => set({ dimensions: { ...form.dimensions, [k]: Number(e.target.value) } })} />
              </Field>
            ))}
          </div>
          <div className="card space-y-2 p-4">
            <div className="text-sm font-semibold">SEO</div>
            <Field label="URL slug">
              <input className="input" value={form.slug} onChange={(e) => set({ slug: e.target.value })} placeholder="auto from name" />
            </Field>
            <Field label="Meta title">
              <input className="input" value={form.seo.title} onChange={(e) => set({ seo: { ...form.seo, title: e.target.value } })} />
            </Field>
            <Field label="Meta description">
              <textarea className="input" rows={2} value={form.seo.description} onChange={(e) => set({ seo: { ...form.seo, description: e.target.value } })} />
            </Field>
          </div>
        </div>
      </div>
    </form>
  );
}

function sortTree(cats: Category[]): [Category, number][] {
  const out: [Category, number][] = [];
  const walk = (parent: string | null, depth: number) =>
    cats
      .filter((c) => (c.parent || null) === parent)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
      .forEach((c) => {
        out.push([c, depth]);
        walk(c._id, depth + 1);
      });
  walk(null, 0);
  return out;
}

const emptyCat = { _id: '', name: '', parent: '', description: '', image: '', sortOrder: 0, isActive: true, showInMenu: true };

export function Categories() {
  const { refreshShop } = useShop();
  const [cats, setCats] = useState<Category[] | null>(null);
  const [edit, setEdit] = useState<typeof emptyCat | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const load = () => api.get('/admin/catalog/categories').then((r) => setCats(r.data.categories));
  useEffect(() => {
    load();
  }, []);
  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!edit) return;
    const { _id, ...body } = edit;
    try {
      const payload = { ...body, parent: body.parent || null };
      if (_id) await api.put(`/admin/catalog/categories/${_id}`, payload);
      else await api.post('/admin/catalog/categories', payload);
      setEdit(null);
      load();
      void refreshShop();
    } catch (err) {
      setError(errorMessage(err));
    }
  };
  const del = async (id: string) => {
    if (!confirm('Delete category?')) return;
    try {
      await api.delete(`/admin/catalog/categories/${id}`);
      load();
      void refreshShop();
    } catch (err) {
      alert(errorMessage(err));
    }
  };
  const upload = async (f: File) => {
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
  if (!cats) return <Loading />;
  return (
    <div>
      <PageTitle title="Categories">
        <button className="btn-primary" onClick={() => (setError(''), setEdit({ ...emptyCat }))}>
          Add category
        </button>
      </PageTitle>
      <div className="card animate-fade-up overflow-x-auto" style={{ animationDelay: '120ms' }}>
        <table className="table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Slug</th>
              <th>Products</th>
              <th>Order</th>
              <th>Status</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {sortTree(cats).map(([c, depth], i) => (
              <tr key={c._id} className="animate-fade-up" style={staggerStyle(i, 140)}>
                <td style={{ paddingLeft: 12 + depth * 20 }}>
                  <div className="animate-fade-up flex items-center gap-2.5" style={staggerStyle(i, 170)}>
                    {depth > 0 && <span className="text-slate-400">└</span>}
                    {c.image ? (
                      <img src={imgUrl(c.image, 120)} alt="" className="h-8 w-8 shrink-0 rounded-lg border border-slate-200 object-cover" loading="lazy" decoding="async" />
                    ) : (
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xs font-semibold text-slate-500">{c.name.slice(0, 2).toUpperCase()}</div>
                    )}
                    <span className="font-medium text-slate-900">{c.name}</span>
                  </div>
                </td>
                <td className="text-slate-500">{c.slug}</td>
                <td>{c.productCount}</td>
                <td>{c.sortOrder}</td>
                <td>
                  <span className="animate-fade-up inline-block" style={staggerStyle(i, 170)}>
                    <Badge status={c.isActive ? 'paid' : 'cancelled'}>{c.isActive ? 'Active' : 'Hidden'}</Badge>
                  </span>
                </td>
                <td className="whitespace-nowrap text-right">
                  <button className="link mr-3" onClick={() => (setError(''), setEdit({ _id: c._id, name: c.name, parent: c.parent || '', description: c.description || '', image: c.image || '', sortOrder: c.sortOrder, isActive: c.isActive, showInMenu: c.showInMenu !== false }))}>
                    Edit
                  </button>
                  <button className="text-red-600 hover:underline" onClick={() => del(c._id)}>
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Modal title={edit?._id ? 'Edit category' : 'New category'} open={Boolean(edit)} onClose={() => setEdit(null)}>
        {edit && (
          <form onSubmit={save} className="space-y-4">
            <Field label="Category name">
              <input className="input" placeholder="e.g. Fashion, Electronics" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} required />
            </Field>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Field label="Parent category" className="sm:col-span-2">
                <select className="input" value={edit.parent} onChange={(e) => setEdit({ ...edit, parent: e.target.value })}>
                  <option value="">— Top level (Main) —</option>
                  {sortTree(cats)
                    .filter(([c]) => c._id !== edit._id)
                    .map(([c, d]) => (
                      <option key={c._id} value={c._id}>
                        {'— '.repeat(d)}
                        {c.name}
                      </option>
                    ))}
                </select>
              </Field>
              <Field label="Sort order">
                <input className="input" type="number" value={edit.sortOrder} onChange={(e) => setEdit({ ...edit, sortOrder: Number(e.target.value) })} />
              </Field>
            </div>
            <Field label="Description">
              <textarea className="input" rows={2} placeholder="Short description (optional)" value={edit.description} onChange={(e) => setEdit({ ...edit, description: e.target.value })} />
            </Field>
            <Field label="Category image">
              <div className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-3">
                <div className="flex items-center gap-3">
                  {edit.image ? (
                    <img src={imgUrl(edit.image, 160)} alt="" className="h-12 w-12 rounded-lg border border-slate-200 bg-white object-cover" decoding="async" />
                  ) : (
                    <div className="flex h-12 w-12 items-center justify-center rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-400">IMG</div>
                  )}
                  <div className="text-xs text-slate-500">
                    <div className="font-medium text-slate-700">{edit.image ? 'Image uploaded' : 'Upload a category thumbnail'}</div>
                    <div>JPG, PNG, WebP or GIF</div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {edit.image && (
                    <button type="button" className="btn-outline btn-sm text-red-600" onClick={() => setEdit({ ...edit, image: '' })}>
                      Remove
                    </button>
                  )}
                  <label className="btn-outline btn-sm cursor-pointer">
                    {uploading ? 'Uploading...' : edit.image ? 'Change' : 'Choose image'}
                    <input type="file" accept="image/*" className="hidden" disabled={uploading} onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
                  </label>
                </div>
              </div>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 px-3 py-2.5 text-sm transition hover:bg-slate-50">
                <input type="checkbox" checked={edit.isActive} onChange={(e) => setEdit({ ...edit, isActive: e.target.checked })} />
                <div>
                  <div className="font-medium text-slate-800">Active</div>
                  <div className="text-xs text-slate-500">Visible on store</div>
                </div>
              </label>
              <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 px-3 py-2.5 text-sm transition hover:bg-slate-50">
                <input type="checkbox" checked={edit.showInMenu} onChange={(e) => setEdit({ ...edit, showInMenu: e.target.checked })} />
                <div>
                  <div className="font-medium text-slate-800">Show in menu</div>
                  <div className="text-xs text-slate-500">Display in nav bar</div>
                </div>
              </label>
            </div>
            {error && <Alert>{error}</Alert>}
            <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
              <button type="button" className="btn-outline" onClick={() => setEdit(null)}>
                Cancel
              </button>
              <button className="btn-primary" disabled={uploading}>
                {edit._id ? 'Update category' : 'Save category'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}

const emptyBrand = { _id: '', name: '', logo: '', isActive: true };

export function Brands() {
  const [list, setList] = useState<Brand[] | null>(null);
  const [edit, setEdit] = useState<typeof emptyBrand | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const load = () => api.get('/admin/catalog/brands').then((r) => setList(r.data.brands));
  useEffect(() => {
    load();
  }, []);
  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!edit) return;
    const { _id, ...body } = edit;
    try {
      if (_id) await api.put(`/admin/catalog/brands/${_id}`, body);
      else await api.post('/admin/catalog/brands', body);
      setEdit(null);
      load();
    } catch (err) {
      setError(errorMessage(err));
    }
  };
  const uploadLogo = async (f: File) => {
    setUploading(true);
    setError('');
    try {
      const fd = new FormData();
      fd.append('files', f);
      const r = await api.post('/admin/catalog/uploads', fd);
      setEdit((x) => x && { ...x, logo: r.data.urls[0] });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setUploading(false);
    }
  };
  const toggle = async (b: Brand) => {
    await api.put(`/admin/catalog/brands/${b._id}`, { name: b.name, logo: b.logo || '', isActive: !b.isActive });
    load();
  };
  const del = async (b: Brand) => {
    if (!confirm(`Delete brand "${b.name}"?`)) return;
    try {
      await api.delete(`/admin/catalog/brands/${b._id}`);
      load();
    } catch (err) {
      alert(errorMessage(err));
    }
  };
  if (!list) return <Loading />;
  return (
    <div>
      <PageTitle title="Brands">
        <button className="btn-primary" onClick={() => (setError(''), setEdit({ ...emptyBrand }))}>
          Add brand
        </button>
      </PageTitle>
      <div className="card animate-fade-up overflow-x-auto" style={{ animationDelay: '120ms' }}>
        <table className="table">
          <thead>
            <tr>
              <th>Brand</th>
              <th>Status</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {list.map((b, i) => (
              <tr key={b._id} className="animate-fade-up" style={staggerStyle(i, 140)}>
                <td>
                  <div className="animate-fade-up flex items-center gap-3" style={staggerStyle(i, 170)}>
                    {b.logo ? (
                      <img src={imgUrl(b.logo, 120)} alt={b.name} className="h-9 w-9 shrink-0 rounded-lg border border-slate-200 bg-white object-contain p-0.5" loading="lazy" decoding="async" />
                    ) : (
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xs font-bold text-slate-500">{b.name.slice(0, 2).toUpperCase()}</div>
                    )}
                    <span className="font-medium text-slate-900">{b.name}</span>
                  </div>
                </td>
                <td>
                  <span className="animate-fade-up inline-block" style={staggerStyle(i, 170)}>
                    <Badge status={b.isActive ? 'paid' : 'cancelled'}>{b.isActive ? 'Active' : 'Hidden'}</Badge>
                  </span>
                </td>
                <td className="whitespace-nowrap text-right">
                  <button className="link mr-3" onClick={() => (setError(''), setEdit({ _id: b._id, name: b.name, logo: b.logo || '', isActive: b.isActive }))}>
                    Edit
                  </button>
                  <button className="link mr-3" onClick={() => toggle(b)}>
                    {b.isActive ? 'Hide' : 'Show'}
                  </button>
                  <button className="text-red-600 hover:underline" onClick={() => del(b)}>
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Modal title={edit?._id ? 'Edit brand' : 'New brand'} open={Boolean(edit)} onClose={() => setEdit(null)}>
        {edit && (
          <form onSubmit={save} className="space-y-4">
            <Field label="Brand name">
              <input className="input" placeholder="e.g. Nike, PureLeaf" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} required />
            </Field>
            <Field label="Brand logo">
              <div className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-3">
                <div className="flex items-center gap-3">
                  {edit.logo ? (
                    <img src={imgUrl(edit.logo, 160)} alt="" className="h-12 w-12 rounded-lg border border-slate-200 bg-white object-contain p-1" decoding="async" />
                  ) : (
                    <div className="flex h-12 w-12 items-center justify-center rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-400">LOGO</div>
                  )}
                  <div className="text-xs text-slate-500">
                    <div className="font-medium text-slate-700">{edit.logo ? 'Logo uploaded' : 'Upload brand logo'}</div>
                    <div>JPG, PNG, WebP or GIF</div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {edit.logo && (
                    <button type="button" className="btn-outline btn-sm text-red-600" onClick={() => setEdit({ ...edit, logo: '' })}>
                      Remove
                    </button>
                  )}
                  <label className="btn-outline btn-sm cursor-pointer">
                    {uploading ? 'Uploading...' : edit.logo ? 'Change' : 'Choose logo'}
                    <input type="file" accept="image/*" className="hidden" disabled={uploading} onChange={(e) => e.target.files?.[0] && uploadLogo(e.target.files[0])} />
                  </label>
                </div>
              </div>
            </Field>
            <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 px-3 py-2.5 text-sm transition hover:bg-slate-50">
              <input type="checkbox" checked={edit.isActive} onChange={(e) => setEdit({ ...edit, isActive: e.target.checked })} />
              <div>
                <div className="font-medium text-slate-800">Active</div>
                <div className="text-xs text-slate-500">Visible on store</div>
              </div>
            </label>
            {error && <Alert>{error}</Alert>}
            <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
              <button type="button" className="btn-outline" onClick={() => setEdit(null)}>
                Cancel
              </button>
              <button className="btn-primary" disabled={uploading}>
                {edit._id ? 'Update brand' : 'Save brand'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
