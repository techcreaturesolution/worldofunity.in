import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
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
    <div className="mx-auto max-w-7xl space-y-10 px-4 py-8">
      {/* Top Hero */}
      <section className="relative overflow-hidden rounded-3xl bg-[#C6522C] p-8 text-white shadow-sm md:p-12">
        <div className="relative z-10 max-w-2xl">
          <span className="inline-block rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-white">
            Contact &amp; Stores
          </span>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight md:text-4xl">Get in touch or visit us in person</h1>
          <p className="mt-2.5 text-sm leading-relaxed text-white/90 md:text-base">
            Same products and prices as online. Reach our support team anytime or visit our stores to try before you buy and return online orders.
          </p>
        </div>
        <div className="pointer-events-none absolute -bottom-24 -right-24 h-72 w-72 rounded-full bg-white/10" />
        <div className="pointer-events-none absolute -right-10 -top-16 h-44 w-44 rounded-full bg-black/10" />
      </section>

      {/* Direct Contact Info Cards */}
      <section className="grid gap-4 md:grid-cols-3">
        <a
          href="mailto:worldofunity25@gmail.com"
          className="group rounded-2xl border border-[#E5D7CE] bg-white p-6 shadow-sm transition hover:border-[#C6522C]"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FAF3EF] text-[#C6522C] ring-1 ring-[#E5D7CE]">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className="h-5 w-5">
              <rect x="3" y="5" width="18" height="14" rx="2" />
              <path d="m3 7 9 6 9-6" />
            </svg>
          </span>
          <div className="mt-4 text-xs font-bold uppercase tracking-wider text-slate-400">Email us</div>
          <div className="mt-1 text-base font-bold text-slate-900 group-hover:text-[#C6522C]">worldofunity25@gmail.com</div>
          <p className="mt-1 text-xs text-slate-500">For order help, returns, and product queries</p>
        </a>

        <a
          href="tel:+919426801194"
          className="group rounded-2xl border border-[#E5D7CE] bg-white p-6 shadow-sm transition hover:border-[#C6522C]"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FAF3EF] text-[#C6522C] ring-1 ring-[#E5D7CE]">
            <Icon name="phone" className="h-5 w-5" />
          </span>
          <div className="mt-4 text-xs font-bold uppercase tracking-wider text-slate-400">Call us</div>
          <div className="mt-1 text-base font-bold text-slate-900 group-hover:text-[#C6522C]">+91 94268 01194</div>
          <p className="mt-1 text-xs text-slate-500">Customer support available Monday to Saturday</p>
        </a>

        <div className="rounded-2xl border border-[#E5D7CE] bg-white p-6 shadow-sm">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FAF3EF] text-[#C6522C] ring-1 ring-[#E5D7CE]">
            <Icon name="pin" className="h-5 w-5" />
          </span>
          <div className="mt-4 text-xs font-bold uppercase tracking-wider text-slate-400">Head office</div>
          <div className="mt-1 text-sm font-bold leading-snug text-slate-900">
            104- Unity Food Court, Radhakishan Premises, Near Akota Dandia Circle, NH-48, Chhani Road, Gandhinagar, Gujarat - 382210
          </div>
        </div>
      </section>

      {/* Offline Stores from Backend */}
      <section>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-[#C6522C]">Offline Stores</div>
            <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">Visit Us in Person</h2>
          </div>
          <Link to="/page/about" className="text-xs font-semibold text-[#C6522C] hover:underline">
            About World Of Unity →
          </Link>
        </div>

        {!stores ? (
          <Loading />
        ) : stores.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#E5D7CE] bg-white p-6 text-center text-sm text-slate-500">
            Store locations will appear here once added.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {stores.map((s) => {
              const addr = [s.address?.line1, s.address?.line2, s.address?.city, s.address?.state, s.address?.pincode].filter(Boolean).join(', ');
              return (
                <div key={s._id} className="flex flex-col justify-between rounded-2xl border border-[#E5D7CE] bg-white p-6 shadow-sm">
                  <div>
                    <div className="flex items-center gap-3">
                      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FAF3EF] text-[#C6522C] ring-1 ring-[#E5D7CE]">
                        <Icon name="store" className="h-5 w-5" />
                      </span>
                      <div>
                        <div className="text-base font-bold text-slate-900">{s.name}</div>
                        <div className="text-xs text-slate-500">{s.address?.city}</div>
                      </div>
                    </div>
                    <p className="mt-4 flex gap-2 text-sm text-slate-600">
                      <Icon name="pin" className="mt-0.5 h-4 w-4 shrink-0 text-[#C6522C]" />
                      <span>{addr}</span>
                    </p>
                    {s.phone && (
                      <a href={`tel:${s.phone}`} className="mt-2 flex items-center gap-2 text-sm font-medium text-slate-700 hover:text-[#C6522C]">
                        <Icon name="phone" className="h-4 w-4 text-[#C6522C]" />
                        {s.phone}
                      </a>
                    )}
                  </div>
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addr)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-primary mt-5 w-full rounded-xl py-2.5 text-center text-xs font-bold"
                  >
                    Get directions
                  </a>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
