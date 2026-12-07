import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Alert, Badge, Empty, Field, Loading, Modal, PageTitle, Pager } from '../../components/ui';
import { api, downloadFile, errorMessage } from '../../lib/api';
import { inr } from '../../lib/format';
import type { Brand, Category, Product, Variant } from '../../lib/types';
import { useLocations } from '../../lib/useLocations';

const catName = (c: Product['category']) => (typeof c === 'object' ? c?.name : '');

export function Products() {
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ items: Product[]; total: number; pages: number } | null>(null);
  const [importMsg, setImportMsg] = useState('');
  const load = () => api.get(`/admin/catalog/products?q=${encodeURIComponent(q)}&page=${page}`).then((r) => setData(r.data));
  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, page]);
  const importCsv = async (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    try {
      const r = await api.post('/admin/catalog/products/import', fd);
      setImportMsg(`Imported: ${r.data.created} created, ${r.data.updated} updated.${r.data.errors.length ? ` Errors: ${r.data.errors.slice(0, 5).join(' | ')}` : ''}`);
      load();
    } catch (e) {
      setImportMsg(errorMessage(e));
    }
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
      <input className="input mb-3 max-w-sm" placeholder="Search name, SKU or barcode" value={q} onChange={(e) => (setQ(e.target.value), setPage(1))} />
      {!data ? (
        <Loading />
      ) : (
        <div className="card overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th></th>
                <th>Product</th>
                <th>Category</th>
                <th>SKUs</th>
                <th>Price</th>
                <th>Stock (all)</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((p) => (
                <tr key={p._id}>
                  <td className="w-12">{p.images[0] && <img src={p.images[0]} alt="" className="h-10 w-10 rounded object-cover" />}</td>
                  <td>
                    <Link to={`/admin/products/${p._id}`} className="link font-medium">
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
      <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
        <div className="space-y-6">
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
            <h2 className="mb-2 font-semibold">Images</h2>
            <div className="grid grid-cols-3 gap-2">
              {form.images.map((src, i) => (
                <div key={src} className="relative">
                  <img src={src} alt="" className="aspect-square w-full rounded object-cover" />
                  <button type="button" className="absolute right-1 top-1 rounded bg-white/90 px-1 text-xs text-red-600" onClick={() => set({ images: form.images.filter((_, k) => k !== i) })}>
                    ✕
                  </button>
                  {i > 0 && (
                    <button type="button" className="absolute bottom-1 left-1 rounded bg-white/90 px-1 text-xs" onClick={() => set({ images: [src, ...form.images.filter((_, k) => k !== i)] })}>
                      Make main
                    </button>
                  )}
                </div>
              ))}
            </div>
            <label className="btn-outline mt-3 w-full cursor-pointer">
              Upload images
              <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => e.target.files && upload(e.target.files)} />
            </label>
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
  const [cats, setCats] = useState<Category[] | null>(null);
  const [edit, setEdit] = useState<typeof emptyCat | null>(null);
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
    } catch (err) {
      setError(errorMessage(err));
    }
  };
  const del = async (id: string) => {
    if (!confirm('Delete category?')) return;
    try {
      await api.delete(`/admin/catalog/categories/${id}`);
      load();
    } catch (err) {
      alert(errorMessage(err));
    }
  };
  const upload = async (f: File) => {
    const fd = new FormData();
    fd.append('files', f);
    const r = await api.post('/admin/catalog/uploads', fd);
    setEdit((x) => x && { ...x, image: r.data.urls[0] });
  };
  if (!cats) return <Loading />;
  return (
    <div>
      <PageTitle title="Categories">
        <button className="btn-primary" onClick={() => (setError(''), setEdit({ ...emptyCat }))}>
          Add category
        </button>
      </PageTitle>
      <div className="card overflow-x-auto">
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
            {sortTree(cats).map(([c, depth]) => (
              <tr key={c._id}>
                <td style={{ paddingLeft: 12 + depth * 20 }}>
                  {depth > 0 && '└ '}
                  {c.name}
                </td>
                <td className="text-slate-500">{c.slug}</td>
                <td>{c.productCount}</td>
                <td>{c.sortOrder}</td>
                <td>
                  <Badge status={c.isActive ? 'paid' : 'cancelled'}>{c.isActive ? 'Active' : 'Hidden'}</Badge>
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
          <form onSubmit={save} className="space-y-3">
            <Field label="Name">
              <input className="input" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} required />
            </Field>
            <Field label="Parent">
              <select className="input" value={edit.parent} onChange={(e) => setEdit({ ...edit, parent: e.target.value })}>
                <option value="">— Top level —</option>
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
            <Field label="Description">
              <textarea className="input" rows={2} value={edit.description} onChange={(e) => setEdit({ ...edit, description: e.target.value })} />
            </Field>
            <Field label="Image">
              <div className="flex items-center gap-3">
                {edit.image && <img src={edit.image} alt="" className="h-12 w-12 rounded object-cover" />}
                <input type="file" accept="image/*" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
              </div>
            </Field>
            <Field label="Sort order">
              <input className="input" type="number" value={edit.sortOrder} onChange={(e) => setEdit({ ...edit, sortOrder: Number(e.target.value) })} />
            </Field>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={edit.isActive} onChange={(e) => setEdit({ ...edit, isActive: e.target.checked })} /> Active
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={edit.showInMenu} onChange={(e) => setEdit({ ...edit, showInMenu: e.target.checked })} /> Show in menu
            </label>
            {error && <Alert>{error}</Alert>}
            <button className="btn-primary">Save</button>
          </form>
        )}
      </Modal>
    </div>
  );
}

export function Brands() {
  const [list, setList] = useState<Brand[] | null>(null);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const load = () => api.get('/admin/catalog/brands').then((r) => setList(r.data.brands));
  useEffect(() => {
    load();
  }, []);
  const add = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/admin/catalog/brands', { name });
      setName('');
      load();
    } catch (err) {
      setError(errorMessage(err));
    }
  };
  const toggle = async (b: Brand) => {
    await api.put(`/admin/catalog/brands/${b._id}`, { name: b.name, logo: b.logo || '', isActive: !b.isActive });
    load();
  };
  const rename = async (b: Brand) => {
    const n = prompt('Brand name', b.name);
    if (!n) return;
    await api.put(`/admin/catalog/brands/${b._id}`, { name: n, logo: b.logo || '', isActive: b.isActive });
    load();
  };
  const del = async (b: Brand) => {
    try {
      await api.delete(`/admin/catalog/brands/${b._id}`);
      load();
    } catch (err) {
      alert(errorMessage(err));
    }
  };
  if (!list) return <Loading />;
  return (
    <div className="max-w-2xl">
      <PageTitle title="Brands" />
      <form onSubmit={add} className="mb-4 flex gap-2">
        <input className="input" placeholder="New brand name" value={name} onChange={(e) => setName(e.target.value)} required />
        <button className="btn-primary">Add</button>
      </form>
      {error && <Alert>{error}</Alert>}
      <div className="card">
        <table className="table">
          <tbody>
            {list.map((b) => (
              <tr key={b._id}>
                <td>{b.name}</td>
                <td>
                  <Badge status={b.isActive ? 'paid' : 'cancelled'}>{b.isActive ? 'Active' : 'Hidden'}</Badge>
                </td>
                <td className="text-right">
                  <button className="link mr-3" onClick={() => rename(b)}>
                    Rename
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
    </div>
  );
}
