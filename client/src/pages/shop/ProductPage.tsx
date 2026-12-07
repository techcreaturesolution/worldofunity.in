import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Icon from '../../components/Icon';
import ProductCard from '../../components/ProductCard';
import { Alert, Loading, Stars } from '../../components/ui';
import { api, errorMessage } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useCart } from '../../lib/cart';
import { date, inr, off } from '../../lib/format';
import type { Product, Variant } from '../../lib/types';

interface Review {
  _id: string;
  userName: string;
  rating: number;
  title: string;
  comment: string;
  verifiedPurchase: boolean;
  createdAt: string;
}

export default function ProductPage() {
  const { slug } = useParams();
  const nav = useNavigate();
  const { user } = useAuth();
  const cart = useCart();
  const [data, setData] = useState<{ product: Product; breadcrumbs: { name: string; slug: string }[]; reviews: Review[]; related: Product[] } | null>(null);
  const [error, setError] = useState('');
  const [sel, setSel] = useState<Record<string, string>>({});
  const [img, setImg] = useState(0);
  const [qty, setQty] = useState(1);
  const [pin, setPin] = useState('');
  const [pinInfo, setPinInfo] = useState('');
  const [msg, setMsg] = useState('');
  const [wish, setWish] = useState(false);
  const [review, setReview] = useState({ rating: 5, title: '', comment: '' });
  const [offers, setOffers] = useState<{ code: string; description: string }[]>([]);
  useEffect(() => {
    api.get('/shop/offers').then((r) => setOffers(r.data.offers));
  }, []);

  useEffect(() => {
    let live = true;
    api
      .get(`/shop/products/${slug}`)
      .then((r) => {
        if (!live) return;
        setData(r.data);
        const first: Variant = r.data.product.variants.find((v: Variant) => (v.stock || 0) > 0) || r.data.product.variants[0];
        setSel(first ? { ...first.options } : {});
        setImg(0);
      })
      .catch((e) => live && setError(errorMessage(e)));
    return () => {
      live = false;
    };
  }, [slug]);

  useEffect(() => {
    if (user?.kind === 'customer' && data) api.get('/account/wishlist').then((r) => setWish(r.data.ids.includes(data.product._id)));
  }, [user, data]);

  const p = data?.product;
  const variant = useMemo(() => p?.variants.find((v) => Object.entries(sel).every(([k, val]) => v.options?.[k] === val)) || (p?.variants.length === 1 ? p.variants[0] : undefined), [p, sel]);

  if (error) return <div className="mx-auto max-w-3xl p-8"><Alert>{error}</Alert></div>;
  if (!data || !p) return <Loading />;

  const optionValues = (name: string) => [...new Set(p.variants.map((v) => v.options?.[name]).filter(Boolean))] as string[];
  const stock = variant?.stock || 0;
  const add = (buy: boolean) => {
    if (!variant) return setMsg('Please choose an option');
    cart.add({ sku: variant.sku, qty, name: p.name, slug: p.slug, image: p.images[0] || '', variant: Object.entries(variant.options || {}).map(([k, v]) => `${k}: ${v}`).join(', '), price: variant.price, mrp: variant.mrp });
    if (buy) nav('/checkout');
    else setMsg('Added to cart');
  };
  const checkPin = async () => {
    try {
      const r = await api.get(`/shop/pincode/${pin}`);
      setPinInfo(r.data.serviceable ? `Delivery in about ${r.data.estimatedDays} days${r.data.cod ? ' · Cash on Delivery available' : ''}` : 'Sorry, we do not deliver to this pincode yet');
    } catch (e) {
      setPinInfo(errorMessage(e));
    }
  };
  const toggleWish = async () => {
    if (user?.kind !== 'customer') return nav(`/login?next=/product/${p.slug}`);
    const r = await api.post(`/account/wishlist/${p._id}`);
    setWish(r.data.inWishlist);
  };
  const submitReview = async () => {
    try {
      const r = await api.post('/account/reviews', { product: p._id, ...review });
      setMsg(r.data.message);
      setReview({ rating: 5, title: '', comment: '' });
    } catch (e) {
      setMsg(errorMessage(e));
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <div className="mb-3 text-xs text-slate-500">
        <Link to="/" className="hover:underline">
          Home
        </Link>
        {data.breadcrumbs.map((b) => (
          <span key={b.slug}>
            {' / '}
            <Link to={`/category/${b.slug}`} className="hover:underline">
              {b.name}
            </Link>
          </span>
        ))}
      </div>
      <div className="grid gap-8 md:grid-cols-2">
        <div>
          <div className="aspect-square overflow-hidden rounded-[28px] bg-white ring-1 ring-slate-200/70 md:sticky md:top-36">{p.images[img] && <img src={p.images[img]} alt={p.name} className="h-full w-full object-cover" />}</div>
          {p.images.length > 1 && (
            <div className="mt-3 flex gap-2">
              {p.images.map((src, i) => (
                <button key={src} onClick={() => setImg(i)} className={`h-16 w-16 overflow-hidden rounded border-2 ${i === img ? 'border-brand-600' : 'border-transparent'}`}>
                  <img src={src} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
        <div>
          {p.brand && typeof p.brand === 'object' && <div className="text-sm font-semibold uppercase text-brand-700">{p.brand.name}</div>}
          <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-night-900">{p.name}</h1>
          {p.ratingCount > 0 && <Stars value={p.ratingAvg} count={p.ratingCount} />}
          <p className="mt-2 text-slate-600">{p.shortDescription}</p>
          {variant && (
            <div className="mt-4 flex items-baseline gap-3">
              <span className="text-4xl font-extrabold text-night-900">{inr(variant.price)}</span>
              {variant.mrp > variant.price && (
                <>
                  <span className="text-slate-400 line-through">{inr(variant.mrp)}</span>
                  <span className="font-semibold text-green-700">{off(variant.mrp, variant.price)}% off</span>
                </>
              )}
            </div>
          )}
          <div className="text-xs text-slate-500">Inclusive of all taxes</div>
          {offers.length > 0 && (
            <div className="mt-4 rounded-2xl bg-brand-50 p-4">
              <div className="mb-2 text-xs font-bold uppercase tracking-widest text-brand-700">Available offers</div>
              {offers.slice(0, 3).map((o) => (
                <div key={o.code} className="flex items-center gap-2 py-0.5 text-sm text-night-900">
                  <Icon name="tag" className="h-4 w-4 text-brand-600" /> {o.description} <span className="rounded bg-white px-1.5 font-mono text-xs font-bold">{o.code}</span>
                </div>
              ))}
            </div>
          )}
          {p.optionNames.map((name) => (
            <div key={name} className="mt-4">
              <div className="label">{name}</div>
              <div className="flex flex-wrap gap-2">
                {optionValues(name).map((val) => {
                  const candidate = p.variants.find((v) => Object.entries({ ...sel, [name]: val }).every(([k, x]) => v.options?.[k] === x));
                  return (
                    <button key={val} onClick={() => setSel({ ...sel, [name]: val })} className={`rounded-lg border px-3 py-1.5 text-sm ${sel[name] === val ? 'border-brand-600 bg-brand-50 font-semibold text-brand-700' : 'border-slate-300'} ${candidate && !candidate.stock ? 'opacity-50' : ''}`}>
                      {val}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
          <div className="mt-4 text-sm">{!variant ? <span className="text-amber-700">This combination is not available</span> : stock > 0 ? <span className="text-green-700">{stock <= 5 ? `Only ${stock} left` : 'In stock'}</span> : <span className="text-red-600">Out of stock</span>}</div>
          <div className="mt-4 flex items-center gap-3">
            <select className="input w-20" value={qty} onChange={(e) => setQty(Number(e.target.value))}>
              {Array.from({ length: Math.max(1, Math.min(10, stock)) }, (_, i) => (
                <option key={i + 1}>{i + 1}</option>
              ))}
            </select>
            <button className="btn flex-1 rounded-2xl bg-brand-600 py-3 text-white hover:bg-brand-700" disabled={!variant || stock < 1} onClick={() => add(false)}>
              Add to cart
            </button>
            <button className="btn flex-1 rounded-2xl bg-night-900 py-3 text-white hover:bg-night-700" disabled={!variant || stock < 1} onClick={() => add(true)}>
              Buy now
            </button>
            <button className="btn-outline" onClick={toggleWish} title="Wishlist">
              {wish ? '♥' : '♡'}
            </button>
          </div>
          {msg && (
            <div className="mt-3">
              <Alert kind="success">
                {msg}{' '}
                {msg === 'Added to cart' && (
                  <Link to="/cart" className="link">
                    View cart
                  </Link>
                )}
              </Alert>
            </div>
          )}
          <div className="mt-6 rounded-2xl bg-white p-5 ring-1 ring-slate-200/70">
            <div className="label">Check delivery</div>
            <div className="flex gap-2">
              <input className="input" placeholder="Enter pincode" maxLength={6} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} />
              <button className="btn-outline" onClick={checkPin} disabled={pin.length !== 6}>
                Check
              </button>
            </div>
            {pinInfo && <div className="mt-2 text-sm">{pinInfo}</div>}
            <div className="mt-4 grid grid-cols-3 gap-2 text-center text-[11px] font-semibold text-slate-600">
              {[
                ['truck', 'Fast delivery'],
                [p.codAllowed ? 'cash' : 'shield', p.codAllowed ? 'COD available' : 'Prepaid only'],
                ['return', p.returnable ? 'Easy returns' : 'No returns'],
              ].map(([ic, t]) => (
                <div key={t} className="rounded-xl bg-slate-50 p-2">
                  <Icon name={ic} className="mx-auto mb-1 h-5 w-5 text-brand-600" />
                  {t}
                </div>
              ))}
            </div>
            <ul className="mt-3 space-y-1 text-xs text-slate-500">
              <li>{p.codAllowed ? 'Cash on Delivery eligible' : 'Prepaid only'}</li>
              <li>{p.returnable ? 'Easy returns' : 'Not returnable'}</li>
              {variant && <li>SKU: {variant.sku}</li>}
            </ul>
          </div>
        </div>
      </div>

      {p.description && (
        <section className="mt-10 rounded-[28px] bg-white p-6 ring-1 ring-slate-200/70">
          <h2 className="mb-2 text-lg font-bold">Product details</h2>
          <div className="whitespace-pre-line text-sm text-slate-700">{p.description}</div>
        </section>
      )}

      <section className="mt-6 rounded-[28px] bg-white p-6 ring-1 ring-slate-200/70">
        <h2 className="mb-3 text-lg font-bold">Ratings &amp; reviews</h2>
        {data.reviews.length === 0 && <p className="text-sm text-slate-500">No reviews yet.</p>}
        {data.reviews.map((r) => (
          <div key={r._id} className="border-b border-slate-100 py-3 text-sm">
            <Stars value={r.rating} /> <b>{r.title}</b>
            <p className="text-slate-700">{r.comment}</p>
            <div className="text-xs text-slate-500">
              {r.userName} · {date(r.createdAt)} {r.verifiedPurchase && '· Verified purchase'}
            </div>
          </div>
        ))}
        {user?.kind === 'customer' && (
          <div className="mt-4 grid gap-2 sm:grid-cols-[120px_1fr]">
            <select className="input" value={review.rating} onChange={(e) => setReview({ ...review, rating: Number(e.target.value) })}>
              {[5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>
                  {n} star{n > 1 ? 's' : ''}
                </option>
              ))}
            </select>
            <input className="input" placeholder="Title" value={review.title} onChange={(e) => setReview({ ...review, title: e.target.value })} />
            <textarea className="input sm:col-span-2" rows={3} placeholder="Share your experience" value={review.comment} onChange={(e) => setReview({ ...review, comment: e.target.value })} />
            <button className="btn-dark sm:w-40" onClick={submitReview}>
              Submit review
            </button>
          </div>
        )}
      </section>

      {data.related.length > 0 && (
        <section>
          <h2 className="mb-3 mt-8 text-xl font-bold">You may also like</h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {data.related.map((r) => (
              <ProductCard key={r._id} p={r} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
