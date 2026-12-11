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

const OFFICE_ADDRESS = 'Near Unity Food Court, PitruVandan Premises, Near Mota Chiloda Circle, NH 48, Shiholi Moti, Gandhinagar, Gujarat - 382355';
const MAPS_QUERY = encodeURIComponent('Unity Food Court, Mota Chiloda, Gandhinagar, Gujarat 382355');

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
      <section className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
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
          <div className="mt-4 text-xs font-bold uppercase tracking-wider text-slate-400">Email</div>
          <div className="mt-1 break-all text-base font-bold text-slate-900 group-hover:text-[#C6522C]">worldofunity25@gmail.com</div>
          <p className="mt-1 text-xs text-slate-500">For order help, returns, and product queries</p>
        </a>

        <a
          href="tel:+919426801194"
          className="group rounded-2xl border border-[#E5D7CE] bg-white p-6 shadow-sm transition hover:border-[#C6522C]"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FAF3EF] text-[#C6522C] ring-1 ring-[#E5D7CE]">
            <Icon name="phone" className="h-5 w-5" />
          </span>
          <div className="mt-4 text-xs font-bold uppercase tracking-wider text-slate-400">Call Us</div>
          <div className="mt-1 text-base font-bold text-slate-900 group-hover:text-[#C6522C]">+91 94268 01194</div>
          <p className="mt-1 text-xs text-slate-500">Customer support &amp; store inquiries</p>
        </a>

        <div className="rounded-2xl border border-[#E5D7CE] bg-white p-6 shadow-sm">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FAF3EF] text-[#C6522C] ring-1 ring-[#E5D7CE]">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className="h-5 w-5">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7v5l3 2" />
            </svg>
          </span>
          <div className="mt-4 text-xs font-bold uppercase tracking-wider text-slate-400">Opening Hours</div>
          <div className="mt-1 text-base font-bold text-slate-900">Monday – Sunday</div>
          <p className="mt-1 text-xs font-semibold text-[#C6522C]">Hours: 9:00 AM – 9:00 PM</p>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-[#E5D7CE] bg-white p-6 shadow-sm">
          <div>
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FAF3EF] text-[#C6522C] ring-1 ring-[#E5D7CE]">
              <Icon name="pin" className="h-5 w-5" />
            </span>
            <div className="mt-4 text-xs font-bold uppercase tracking-wider text-slate-400">Address</div>
            <div className="mt-1 text-xs font-bold leading-relaxed text-slate-900">{OFFICE_ADDRESS}</div>
          </div>
          <a href="#contact-us-map" className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-[#C6522C] hover:underline">
            Show on a map ↓
          </a>
        </div>
      </section>

      {/* Map Section */}
      <section id="contact-us-map" className="scroll-mt-24 overflow-hidden rounded-3xl border border-[#E5D7CE] bg-white shadow-sm">
        <div className="grid lg:grid-cols-12">
          <div className="flex flex-col justify-between bg-[#FAF3EF]/65 p-6 sm:p-8 lg:col-span-4 lg:border-r lg:border-[#E5D7CE]">
            <div>
              <span className="inline-block rounded-full border border-[#E5D7CE] bg-white px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-[#C6522C]">
                Location Map
              </span>
              <h2 className="mt-3 text-xl font-extrabold tracking-tight text-slate-900">Find Us Here</h2>
              <p className="mt-2 flex gap-2 text-sm leading-relaxed text-slate-600">
                <Icon name="pin" className="mt-0.5 h-4 w-4 shrink-0 text-[#C6522C]" />
                <span>{OFFICE_ADDRESS}</span>
              </p>

              <div className="mt-5 space-y-2.5 border-t border-[#E5D7CE]/80 pt-4 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-500">Days</span>
                  <span className="font-bold text-slate-900">Monday – Sunday</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-500">Hours</span>
                  <span className="font-bold text-[#C6522C]">9:00 AM – 9:00 PM</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-500">Phone</span>
                  <a href="tel:+919426801194" className="font-bold text-slate-900 hover:text-[#C6522C]">
                    +91 94268 01194
                  </a>
                </div>
              </div>
            </div>

            <a
              href={`https://www.google.com/maps/search/?api=1&query=${MAPS_QUERY}`}
              target="_blank"
              rel="noreferrer"
              className="btn-primary mt-6 w-full rounded-xl py-3 text-center text-xs font-bold shadow-sm"
            >
              Get directions on Google Maps ↗
            </a>
          </div>

          <div className="lg:col-span-8">
            <iframe
              title="World Of Unity Location"
              src={`https://maps.google.com/maps?q=${MAPS_QUERY}&t=m&z=15&ie=UTF8&iwloc=&output=embed`}
              className="h-80 w-full border-0 lg:h-full lg:min-h-[380px]"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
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
