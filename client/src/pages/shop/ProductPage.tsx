import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Icon from '../../components/Icon';
import ProductCard from '../../components/ProductCard';
import { Alert, Loading, Stars } from '../../components/ui';
import { api, errorMessage } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useCart } from '../../lib/cart';
import { date, imgUrl, inr, off } from '../../lib/format';
import { getCachedOffers, getInitialOffers, type ShopOffer } from '../../lib/shopCache';
import type { Product, Variant } from '../../lib/types';
import { digitsOnly, PINCODE_RE } from '../../lib/validate';
import { useWishlist } from '../../lib/wishlist';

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
  const { has, toggle } = useWishlist();
  const [data, setData] = useState<{ product: Product; breadcrumbs: { name: string; slug: string }[]; reviews: Review[]; related: Product[] } | null>(null);
  const [error, setError] = useState('');
  const [sel, setSel] = useState<Record<string, string>>({});
  const [img, setImg] = useState(0);
  const [qty, setQty] = useState(1);
  const [pin, setPin] = useState('');
  const [pinInfo, setPinInfo] = useState('');
  const [checkingPin, setCheckingPin] = useState(false);
  const [msg, setMsg] = useState('');
  const [review, setReview] = useState({ rating: 5, title: '', comment: '' });
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewFeedback, setReviewFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [showReviews, setShowReviews] = useState(true);
  const buyingRef = useRef(false);
  const wishBusyRef = useRef(false);
  const [offers, setOffers] = useState<ShopOffer[]>(getInitialOffers);
  useEffect(() => {
    let live = true;
    getCachedOffers()
      .then((list) => live && setOffers(list))
      .catch(() => {});
    return () => {
      live = false;
    };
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

  const p = data?.product;
  const wish = has(p?._id);
  const variant = useMemo(() => p?.variants.find((v) => Object.entries(sel).every(([k, val]) => v.options?.[k] === val)) || (p?.variants.length === 1 ? p.variants[0] : undefined), [p, sel]);

  if (error) return <div className="mx-auto max-w-3xl p-8"><Alert>{error}</Alert></div>;
  if (!data || !p) return <Loading />;

  const optionValues = (name: string) => [...new Set(p.variants.map((v) => v.options?.[name]).filter(Boolean))] as string[];
  const stock = variant?.stock || 0;
  const add = (buy: boolean) => {
    if (!variant) return setMsg('Please choose an option');
    if (buy) {
      if (buyingRef.current) return;
      buyingRef.current = true;
    }
    cart.add({ sku: variant.sku, qty, name: p.name, slug: p.slug, image: p.images[0] || '', variant: Object.entries(variant.options || {}).map(([k, v]) => `${k}: ${v}`).join(', '), price: variant.price, mrp: variant.mrp });
    if (buy) nav('/checkout');
    else setMsg('Added to cart');
  };
  const checkPin = async () => {
    if (checkingPin) return;
    if (!PINCODE_RE.test(pin)) {
      setPinInfo('Enter a valid 6-digit Indian pincode');
      return;
    }
    setCheckingPin(true);
    try {
      const r = await api.get(`/shop/pincode/${pin}`);
      setPinInfo(r.data.serviceable ? `Delivery in about ${r.data.estimatedDays} days${r.data.cod ? ' · Cash on Delivery available' : ''}` : 'Sorry, we do not deliver to this pincode yet');
    } catch (e) {
      setPinInfo(errorMessage(e));
    } finally {
      setCheckingPin(false);
    }
  };
  const toggleWish = async () => {
    if (user?.kind !== 'customer') return nav(`/login?next=/product/${p.slug}`);
    if (wishBusyRef.current) return;
    wishBusyRef.current = true;
    try {
      await toggle(p._id);
    } finally {
      wishBusyRef.current = false;
    }
  };
  const submitReview = async () => {
    if (submittingReview) return;
    const title = review.title.trim();
    const comment = review.comment.trim();
    if (review.rating < 1 || review.rating > 5) {
      setReviewFeedback({ kind: 'error', text: 'Select a rating between 1 and 5' });
      return;
    }
    if (!title && !comment) {
      setReviewFeedback({ kind: 'error', text: 'Please add a review title or comment' });
      return;
    }
    if (title.length > 100 || comment.length > 2000) {
      setReviewFeedback({ kind: 'error', text: 'Review exceeds maximum allowed length' });
      return;
    }
    setSubmittingReview(true);
    setReviewFeedback(null);
    try {
      const r = await api.post('/account/reviews', { product: p._id, rating: review.rating, title, comment });
      setReviewFeedback({ kind: 'success', text: r.data.message });
      setReview({ rating: 5, title: '', comment: '' });
    } catch (e) {
      setReviewFeedback({ kind: 'error', text: errorMessage(e) });
    } finally {
      setSubmittingReview(false);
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
          <div className="md:sticky md:top-24">
            <div className="relative aspect-square overflow-hidden bg-white ring-1 ring-slate-200/70">
              {p.images[img] && <img src={imgUrl(p.images[img], 1000)} alt={p.name} className="h-full w-full object-cover" fetchPriority="high" decoding="async" />}
              {p.images.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous image"
                    onClick={() => setImg((i) => (i - 1 + p.images.length) % p.images.length)}
                    className="absolute left-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-slate-800 shadow-md transition hover:bg-white"
                  >
                    ‹
                  </button>
                  <button
                    type="button"
                    aria-label="Next image"
                    onClick={() => setImg((i) => (i + 1) % p.images.length)}
                    className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-slate-800 shadow-md transition hover:bg-white"
                  >
                    ›
                  </button>
                </>
              )}
            </div>
            {p.images.length > 1 && (
              <div className="no-scrollbar mt-3 flex gap-2.5 overflow-x-auto pb-1">
                {p.images.map((src, i) => (
                  <button
                    key={`${src}-${i}`}
                    type="button"
                    onClick={() => setImg(i)}
                    className={`h-20 w-20 shrink-0 overflow-hidden border-2 bg-white transition ${
                      i === img ? 'border-[#C6522C] ring-2 ring-[#C6522C]/20' : 'border-slate-200 opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img src={imgUrl(src, 200)} alt={`${p.name} ${i + 1}`} className="h-full w-full object-cover" loading="lazy" decoding="async" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
        <div>
          {p.brand && typeof p.brand === 'object' && <div className="text-sm font-semibold uppercase text-brand-700">{p.brand.name}</div>}
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-night-900">{p.name}</h1>
            {!variant ? (
              <span className="rounded-md border border-amber-300 bg-amber-50/80 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                Unavailable
              </span>
            ) : stock > 0 ? (
              <span
                className={`rounded-md border px-2.5 py-0.5 text-xs font-semibold ${
                  stock <= 5 ? 'border-amber-300 bg-amber-50/80 text-amber-800' : 'border-emerald-600/25 bg-emerald-50/80 text-emerald-700'
                }`}
              >
                {stock <= 5 ? `Only ${stock} left` : 'In stock'}
              </span>
            ) : (
              <span className="rounded-md border border-red-300 bg-red-50/80 px-2.5 py-0.5 text-xs font-semibold text-red-700">
                Out of stock
              </span>
            )}
          </div>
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
          <div className="mt-5 flex items-center gap-3">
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
            <div className="label">Check Delivery Availability</div>
            <div className="flex gap-2">
              <input className="input" placeholder="Enter pincode" inputMode="numeric" maxLength={6} value={pin} onChange={(e) => setPin(digitsOnly(e.target.value, 6))} />
              <button className="btn-outline" onClick={checkPin} disabled={checkingPin || pin.length !== 6}>
                {checkingPin ? 'Checking…' : 'Check'}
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
        <section className="mt-10 border-t border-[#E5D7CE] pt-7">
          <h2 className="text-xl font-extrabold tracking-tight text-slate-900">Product details</h2>
          <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-700">{p.description}</p>
        </section>
      )}

      <section className="mt-8 border-t border-[#E5D7CE] pt-7">
        <button
          type="button"
          onClick={() => setShowReviews((v) => !v)}
          aria-expanded={showReviews}
          className="flex w-full items-center justify-between gap-3 text-left"
        >
          <div className="flex items-center gap-2.5">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className={`h-5 w-5 shrink-0 text-slate-800 transition-transform duration-200 ${showReviews ? 'rotate-180' : ''}`}
            >
              <path d="m6 9 6 6 6-6" />
            </svg>
            <div>
              <h2 className="text-xl font-extrabold tracking-tight text-slate-900">Ratings &amp; reviews</h2>
              <p className="text-xs text-slate-500">Verified customer feedback</p>
            </div>
          </div>
          {p.ratingCount > 0 && (
            <div className="flex items-center gap-2.5">
              <span className="text-lg font-extrabold text-[#C6522C]">{p.ratingAvg.toFixed(1)}</span>
              <div className="text-xs">
                <Stars value={p.ratingAvg} />
                <div className="text-slate-500">{p.ratingCount} review{p.ratingCount === 1 ? '' : 's'}</div>
              </div>
            </div>
          )}
        </button>

        <div
          className={`grid transition-all duration-300 ease-out ${
            showReviews ? 'mt-5 grid-rows-[1fr] opacity-100' : 'mt-0 grid-rows-[0fr] opacity-0'
          }`}
        >
          <div className="overflow-hidden">
            <div className="space-y-6">
          <div>
            {data.reviews.length === 0 ? (
              <div className="flex items-center gap-3 rounded-xl border border-dashed border-[#E5D7CE] px-5 py-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#E5D7CE] text-lg text-[#C6522C]">
                  ☆
                </span>
                <div>
                  <div className="text-sm font-semibold text-slate-800">No reviews yet</div>
                  <div className="text-xs text-slate-500">Be the first customer to review {p.name}.</div>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {data.reviews.map((r) => (
                  <div key={r._id} className="border-b border-[#E5D7CE] pb-4 text-sm last:border-b-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E5D7CE] text-xs font-bold text-[#C6522C]">
                          {r.userName.slice(0, 2).toUpperCase()}
                        </span>
                        <div>
                          <div className="flex items-center gap-2 font-semibold text-slate-900">
                            <span>{r.userName}</span>
                            {r.verifiedPurchase && (
                              <span className="text-[11px] font-semibold text-emerald-700">
                                · Verified purchase
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-400">{date(r.createdAt)}</div>
                        </div>
                      </div>
                      <Stars value={r.rating} />
                    </div>
                    {r.title && <div className="mt-2 font-bold text-slate-900">{r.title}</div>}
                    <p className="mt-1 text-slate-600">{r.comment}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {user?.kind === 'customer' && (
            <div className="space-y-4 border-t border-[#E5D7CE] pt-6">
              <div>
                <div className="text-base font-bold text-slate-900">Write a review</div>
                <div className="text-xs text-slate-500">Share your experience with this product</div>
              </div>

              <div>
                <div className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">Your rating</div>
                <div className="flex gap-1.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setReview({ ...review, rating: n })}
                      className={`flex h-9 w-9 items-center justify-center rounded-lg border text-base transition ${
                        n <= review.rating
                          ? 'border-[#C6522C] bg-[#C6522C] text-white shadow-sm'
                          : 'border-slate-200 bg-white text-slate-300 hover:border-[#C6522C]/50 hover:text-[#C6522C]'
                      }`}
                    >
                      ★
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="label">Review title</label>
                <input
                  className="w-full border-0 border-b border-[#D8C7BC] bg-transparent px-0 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#C6522C] focus:outline-none focus:ring-0"
                  placeholder="Summarize your experience"
                  maxLength={100}
                  value={review.title}
                  onChange={(e) => setReview({ ...review, title: e.target.value })}
                />
              </div>

              <div>
                <label className="label">Your review</label>
                <textarea
                  className="w-full border-0 border-b border-[#D8C7BC] bg-transparent px-0 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#C6522C] focus:outline-none focus:ring-0"
                  rows={3}
                  maxLength={2000}
                  placeholder="What did you like or dislike?"
                  value={review.comment}
                  onChange={(e) => setReview({ ...review, comment: e.target.value })}
                />
              </div>

              {reviewFeedback && <Alert kind={reviewFeedback.kind}>{reviewFeedback.text}</Alert>}

              <div>
                <button type="button" disabled={submittingReview} className="btn-primary px-8 py-2.5 font-bold disabled:opacity-60" onClick={submitReview}>
                  {submittingReview ? 'Submitting…' : 'Submit review'}
                </button>
              </div>
            </div>
          )}
            </div>
          </div>
        </div>
      </section>

      {data.related.length > 0 && (
        <section className="mt-8 border-t border-[#E5D7CE] pt-7">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-extrabold tracking-tight text-slate-900">Related items</h2>
              <p className="text-xs text-slate-500">You may also like these styles</p>
            </div>
            {data.breadcrumbs[0] && (
              <Link to={`/category/${data.breadcrumbs[0].slug}`} className="text-xs font-semibold text-[#C6522C] hover:underline">
                View all →
              </Link>
            )}
          </div>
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
