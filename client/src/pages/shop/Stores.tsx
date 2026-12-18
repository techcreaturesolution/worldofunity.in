import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../../components/Icon';
import { Alert, Loading } from '../../components/ui';
import { api, errorMessage } from '../../lib/api';
import { useShop } from '../../lib/settings';
import { getCachedStores, getInitialStores, type ShopStore } from '../../lib/shopCache';
import { digitsOnly, EMAIL_RE, safeHttpUrl } from '../../lib/validate';

const FALLBACK_ADDRESS = 'Near Unity Food Court, PitruVandan Premises, Near Mota Chiloda Circle, NH 48, Shiholi Moti, Gandhinagar, Gujarat - 382355';
const MAPS_QUERY = encodeURIComponent('Unity Food Court, Mota Chiloda, Gandhinagar, Gujarat 382355');

export default function Stores() {
  const { settings } = useShop();
  const supportEmail = settings?.email?.trim() || 'worldofunity25@gmail.com';
  const supportPhone = settings?.phone?.trim() || '+91 94268 01194';
  const officeAddress = settings?.address?.trim() || FALLBACK_ADDRESS;
  const mapsQuery = settings?.address?.trim() ? encodeURIComponent(settings.address.trim()) : MAPS_QUERY;
  const [stores, setStores] = useState<ShopStore[] | null>(getInitialStores);
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');
  const [sent, setSent] = useState(false);
  const igUrl = safeHttpUrl(settings?.social?.instagram);
  const fbUrl = safeHttpUrl(settings?.social?.facebook);
  const waDigits = settings?.social?.whatsapp ? digitsOnly(settings.social.whatsapp, 15) : '';

  useEffect(() => {
    let live = true;
    getCachedStores()
      .then((list) => live && setStores(list))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (sending) return;
    const name = form.name.trim();
    const email = form.email.trim().toLowerCase();
    const subject = form.subject.trim();
    const message = form.message.trim();
    if (name.length < 2 || name.length > 80) return setSendError('Full name must be between 2 and 80 characters');
    if (!EMAIL_RE.test(email)) return setSendError('Enter a valid email address');
    if (subject.length < 2 || subject.length > 150) return setSendError('Subject must be between 2 and 150 characters');
    if (message.length < 5 || message.length > 3000) return setSendError('Message must be at least 5 characters');
    setSending(true);
    setSendError('');
    setSent(false);
    try {
      await api.post('/shop/contact', { name, email, subject, message });
      setSent(true);
      setForm({ name: '', email: '', subject: '', message: '' });
    } catch (err) {
      setSendError(errorMessage(err));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-14 pb-12">
      {/* 1. Top Hero Banner */}
      <div className="mx-auto max-w-7xl px-4 pt-6">
        <section className="relative flex min-h-[240px] items-center overflow-hidden rounded-3xl bg-[#1A1816] px-8 py-14 text-white shadow-sm md:min-h-[300px] md:px-14">
          <img
            src="/Gemini_Generated_Image_fbo70gfbo70gfbo7.webp"
            alt="Contact World Of Unity"
            className="absolute inset-0 h-full w-full object-cover object-center"
            fetchPriority="high"
            decoding="async"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/40 to-black/15" />

          <div className="relative z-10 max-w-xl">
            <div className="text-[11px] font-bold uppercase tracking-[0.25em] text-white/80">World of Unity</div>
            <h1 className="mt-2 text-4xl font-extrabold tracking-tight md:text-5xl">Contacts</h1>
            <p className="mt-2 text-sm text-white/85">We&apos;re here to help with orders, sizing, and store visits.</p>
          </div>

          {/* Bottom-right breadcrumb */}
          <div className="absolute bottom-4 right-6 z-10 text-xs font-semibold text-white/80">
            <Link to="/" className="hover:text-white">
              Home
            </Link>
            <span className="mx-2 text-white/60">·</span>
            <span className="font-bold text-white">Contacts</span>
          </div>
        </section>
      </div>

      {/* 2. Two-Column Contact Info + Get in Touch Form */}
      <section className="mx-auto max-w-7xl px-4">
        <div className="grid items-start gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left Column: Info */}
          <div className="lg:col-span-6 lg:pt-4">
            <div className="text-xs font-semibold tracking-wider text-[#C6522C]">/ get in touch /</div>
            <h2 className="mt-3 text-3xl font-extrabold leading-tight tracking-tight text-slate-900 md:text-4xl">
              We are always ready to help you and answer your questions
            </h2>
            <p className="mt-4 max-w-lg text-sm leading-relaxed text-slate-600">
              Whether you have a question about sizing, online orders, shipping, or visiting our Gandhinagar store, our team is happy to assist you every day.
            </p>

            <div className="mt-10 grid gap-8 sm:grid-cols-2">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-slate-900">Call Center</div>
                <a href={`tel:${supportPhone.replace(/[^\d+]/g, '')}`} className="mt-2 block text-sm font-semibold text-slate-700 hover:text-[#C6522C]">
                  {supportPhone}
                </a>
                <div className="mt-1 text-xs text-slate-500">Monday – Sunday · 9:00 AM – 9:00 PM</div>
              </div>

              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-slate-900">Our Location</div>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">{officeAddress}</p>
                <a href="#contact-us-map" className="mt-1.5 inline-block text-xs font-semibold text-[#C6522C] hover:underline">
                  Show on a map ↓
                </a>
              </div>

              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-slate-900">Email</div>
                <a href={`mailto:${supportEmail}`} className="mt-2 block text-sm font-semibold text-slate-700 hover:text-[#C6522C]">
                  {supportEmail}
                </a>
              </div>

              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-slate-900">Social network</div>
                <div className="mt-2.5 flex items-center gap-3 text-slate-700">
                  {igUrl && (
                    <a href={igUrl} target="_blank" rel="noopener noreferrer" className="hover:text-[#C6522C]" aria-label="Instagram">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className="h-4 w-4">
                        <rect x="3" y="3" width="18" height="18" rx="5" />
                        <circle cx="12" cy="12" r="4" />
                        <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
                      </svg>
                    </a>
                  )}
                  {fbUrl && (
                    <a href={fbUrl} target="_blank" rel="noopener noreferrer" className="hover:text-[#C6522C]" aria-label="Facebook">
                      <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4">
                        <path d="M13.5 22v-8h2.7l.4-3h-3.1V9.1c0-.9.3-1.5 1.6-1.5h1.6V5c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.4-4 4.1V11H8v3h2.3v8h3.2Z" />
                      </svg>
                    </a>
                  )}
                  {waDigits && (
                    <a
                      href={`https://wa.me/${waDigits}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-semibold hover:text-[#C6522C]"
                    >
                      WhatsApp
                    </a>
                  )}
                  {!igUrl && !fbUrl && !waDigits && (
                    <span className="text-xs text-slate-500">World Of Unity</span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Get in Touch Form Card */}
          <div className="rounded-3xl border border-[#E5D7CE] bg-white p-7 shadow-sm sm:p-10 lg:col-span-6">
            <h3 className="text-2xl font-extrabold tracking-tight text-slate-900">Get in Touch</h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-500">
              Send us a note with your order or product question and our support team will get back to you.
            </p>

            {sent && (
              <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
                Thank you! Your message has been sent. We will contact you shortly.
              </div>
            )}
            {sendError && (
              <div className="mt-4">
                <Alert>{sendError}</Alert>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-5">
              <div>
                <input
                  required
                  minLength={2}
                  maxLength={80}
                  placeholder="Full name"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full border-0 border-b border-slate-200 bg-transparent px-0 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#C6522C] focus:outline-none focus:ring-0"
                />
              </div>
              <div>
                <input
                  required
                  type="email"
                  placeholder="Email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full border-0 border-b border-slate-200 bg-transparent px-0 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#C6522C] focus:outline-none focus:ring-0"
                />
              </div>
              <div>
                <input
                  required
                  minLength={2}
                  maxLength={150}
                  placeholder="Subject"
                  value={form.subject}
                  onChange={(e) => setForm({ ...form, subject: e.target.value })}
                  className="w-full border-0 border-b border-slate-200 bg-transparent px-0 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#C6522C] focus:outline-none focus:ring-0"
                />
              </div>
              <div>
                <textarea
                  required
                  minLength={5}
                  maxLength={3000}
                  rows={3}
                  placeholder="Message"
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  className="w-full border-0 border-b border-slate-200 bg-transparent px-0 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#C6522C] focus:outline-none focus:ring-0"
                />
              </div>
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={sending}
                  className="inline-flex items-center gap-2 rounded-full bg-[#1A1816] px-7 py-3 text-xs font-bold text-white transition hover:bg-[#C6522C] disabled:opacity-60"
                >
                  <span>›</span> {sending ? 'Sending…' : 'Send a message'}
                </button>
              </div>
            </form>
          </div>
        </div>
      </section>

      {/* 3. Full-Width Map */}
      <section id="contact-us-map" className="w-full scroll-mt-24 overflow-hidden border-y border-[#E5D7CE] bg-white">
        <iframe
          title="World Of Unity Location"
          src={`https://maps.google.com/maps?q=${mapsQuery}&t=m&z=15&ie=UTF8&iwloc=&output=embed`}
          className="h-80 w-full border-0 md:h-[420px]"
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
        />
      </section>

      {/* 4. Offline Stores */}
      {stores === null ? (
        <div className="mx-auto max-w-7xl px-4">
          <Loading />
        </div>
      ) : (
        stores.length > 0 && (
          <section className="mx-auto max-w-7xl px-4">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
              <div>
                <div className="text-xs font-bold uppercase tracking-widest text-[#C6522C]">Offline Stores</div>
                <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">Visit Us in Person</h2>
              </div>
              <Link to="/page/about" className="text-xs font-semibold text-[#C6522C] hover:underline">
                About World Of Unity →
              </Link>
            </div>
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
          </section>
        )
      )}
    </div>
  );
}
