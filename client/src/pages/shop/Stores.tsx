import { useEffect, useState } from 'react';
import Icon from '../../components/Icon';
import { Loading } from '../../components/ui';
import { api } from '../../lib/api';

interface Store {
  _id: string;
  name: string;
  code: string;
  phone: string;
  address: { line1: string; line2: string; city: string; state: string; pincode: string };
}

export default function Stores() {
  const [stores, setStores] = useState<Store[] | null>(null);
  useEffect(() => {
    api.get('/shop/stores').then((r) => setStores(r.data.stores));
  }, []);
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="rounded-[28px] bg-night-900 p-8 text-white md:p-12">
        <div className="text-xs font-bold uppercase tracking-widest text-mint-400">Offline stores</div>
        <h1 className="mt-2 text-3xl font-extrabold md:text-4xl">Visit us in person</h1>
        <p className="mt-2 max-w-xl text-white/70">Same products and prices as online. Try before you buy, get help from our team, and return online orders at any store.</p>
      </div>
      {!stores ? (
        <Loading />
      ) : (
        <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {stores.map((s) => {
            const addr = [s.address?.line1, s.address?.line2, s.address?.city, s.address?.state, s.address?.pincode].filter(Boolean).join(', ');
            return (
              <div key={s._id} className="rounded-2xl bg-white p-6 ring-1 ring-slate-200">
                <div className="flex items-center gap-3">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
                    <Icon name="store" className="h-6 w-6" />
                  </span>
                  <div>
                    <div className="text-lg font-bold text-night-900">{s.name}</div>
                    <div className="text-xs text-slate-400">{s.address?.city}</div>
                  </div>
                </div>
                <p className="mt-4 flex gap-2 text-sm text-slate-600">
                  <Icon name="pin" className="h-4 w-4 shrink-0 text-slate-400" />
                  {addr}
                </p>
                {s.phone && (
                  <a href={`tel:${s.phone}`} className="mt-2 flex gap-2 text-sm text-slate-600">
                    <Icon name="phone" className="h-4 w-4 text-slate-400" />
                    {s.phone}
                  </a>
                )}
                <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addr)}`} target="_blank" rel="noreferrer" className="btn-dark mt-5 w-full">
                  Get directions
                </a>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
