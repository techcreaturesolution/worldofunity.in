import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import ProductCard from '../../components/ProductCard';
import { Loading } from '../../components/ui';
import { api } from '../../lib/api';
import { useShop } from '../../lib/settings';
import type { Product } from '../../lib/types';

export default function Home() {
  const { settings, categories } = useShop();
  const [featured, setFeatured] = useState<Product[] | null>(null);
  const [popular, setPopular] = useState<Product[]>([]);
  const [newest, setNewest] = useState<Product[]>([]);
  const [slide, setSlide] = useState(0);
  const banners = settings?.banners?.length ? settings.banners : [{ image: '', title: settings?.storeName || 'World of Unity', subtitle: settings?.tagline || '', link: '/search' }];

  useEffect(() => {
    api.get('/shop/products?featured=1&limit=8').then((r) => setFeatured(r.data.items));
    api.get('/shop/products?sort=popular&limit=8').then((r) => setPopular(r.data.items));
    api.get('/shop/products?sort=newest&limit=8').then((r) => setNewest(r.data.items));
  }, []);
  useEffect(() => {
    const t = setInterval(() => setSlide((s) => (s + 1) % banners.length), 5000);
    return () => clearInterval(t);
  }, [banners.length]);

  const b = banners[slide % banners.length];
  const roots = categories.filter((c) => !c.parent);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <Link to={b.link || '/search'} className="relative block overflow-hidden rounded-2xl bg-gradient-to-r from-brand-600 to-amber-500 text-white">
        {b.image && <img src={b.image} alt="" className="absolute inset-0 h-full w-full object-cover opacity-60" />}
        <div className="relative px-8 py-14 md:py-20">
          <h1 className="text-3xl font-extrabold md:text-5xl">{b.title}</h1>
          {b.subtitle && <p className="mt-3 max-w-xl text-lg text-white/90">{b.subtitle}</p>}
          <span className="mt-6 inline-block rounded-lg bg-white px-5 py-2 font-semibold text-brand-700">Shop now</span>
        </div>
        {banners.length > 1 && (
          <div className="absolute bottom-3 right-4 flex gap-1.5">
            {banners.map((_, i) => (
              <span key={i} className={`h-2 w-2 rounded-full ${i === slide ? 'bg-white' : 'bg-white/50'}`} />
            ))}
          </div>
        )}
      </Link>

      <div className="mt-6 grid grid-cols-2 gap-3 text-center text-xs text-slate-600 md:grid-cols-4">
        {['Free shipping above ' + (settings ? `₹${settings.shipping.freeAbove}` : ''), settings?.cod.enabled ? 'Cash on Delivery available' : 'Secure online payment', `${settings?.returnWindowDays ?? 7}-day easy returns`, 'Shop online or at our stores'].map((t) => (
          <div key={t} className="card px-3 py-3 font-medium">
            {t}
          </div>
        ))}
      </div>

      <h2 className="mb-3 mt-10 text-xl font-bold">Shop by category</h2>
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6">
        {roots.map((c) => (
          <Link key={c._id} to={`/category/${c.slug}`} className="card overflow-hidden text-center hover:shadow-md">
            <div className="aspect-square bg-slate-100">{c.image && <img src={c.image} alt="" className="h-full w-full object-cover" />}</div>
            <div className="p-2 text-sm font-medium">{c.name}</div>
          </Link>
        ))}
      </div>

      {[
        ['Featured', featured, '/search?featured=1'],
        ['Best sellers', popular, '/search?sort=popular'],
        ['New arrivals', newest, '/search?sort=newest'],
      ].map(([title, list, href]) => (
        <section key={title as string}>
          <div className="mb-3 mt-10 flex items-center justify-between">
            <h2 className="text-xl font-bold">{title as string}</h2>
            <Link to={href as string} className="link text-sm">
              View all
            </Link>
          </div>
          {list === null ? (
            <Loading />
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {(list as Product[]).map((p) => (
                <ProductCard key={p._id} p={p} />
              ))}
            </div>
          )}
        </section>
      ))}
    </div>
  );
}
