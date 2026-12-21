import { Link, useParams } from 'react-router-dom';
import { useShop } from '../../lib/settings';

const TITLES: Record<string, string> = {
  shipping: 'Shipping Policy',
  returns: 'Refund and Returns Policy',
  privacy: 'Privacy Policy',
  terms: 'Terms & Conditions',
};

const DEFAULT_RETURNS_TEXT = 'Unused items can be returned within the return window from delivery.';

function ReturnsPolicyContent({
  days,
  storeName,
  email,
  phone,
  extraNote,
}: {
  days: number;
  storeName: string;
  email: string;
  phone: string;
  extraNote: string;
}) {
  return (
    <div className="space-y-7 text-sm leading-relaxed text-slate-600">
      <p>
        At <strong className="font-semibold text-slate-900">{storeName}</strong>, customer satisfaction is our priority. If you are not completely satisfied with your purchase, we are here to help.
      </p>

      <section className="space-y-2.5">
        <h2 className="text-xl font-extrabold tracking-tight text-slate-900">Returns</h2>
        <p>You may request a return within {days} days of receiving your order.</p>
        <p>To be eligible for a return:</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>The item must be unused and in its original condition.</li>
          <li>The item must be returned with original tags and packaging.</li>
          <li>A valid proof of purchase or order ID is required.</li>
        </ul>
      </section>

      <section className="space-y-2.5 border-t border-slate-100 pt-6">
        <h2 className="text-xl font-extrabold tracking-tight text-slate-900">Non-Returnable Items</h2>
        <p>The following items are not eligible for return or exchange:</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Innerwear and personal hygiene products</li>
          <li>Used or damaged products</li>
          <li>Customized or altered items</li>
          <li>Products purchased during clearance or special sale offers</li>
        </ul>
      </section>

      <section className="space-y-2.5 border-t border-slate-100 pt-6">
        <h2 className="text-xl font-extrabold tracking-tight text-slate-900">Refunds</h2>
        <p>Once we receive and inspect your returned item, we will notify you regarding the approval or rejection of your refund.</p>
        <p>If approved, the refund will be processed to your original payment method within 5–7 business days.</p>
      </section>

      <section className="space-y-2.5 border-t border-slate-100 pt-6">
        <h2 className="text-xl font-extrabold tracking-tight text-slate-900">Late or Missing Refunds</h2>
        <p>If you haven&apos;t received your refund yet:</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Check your bank account again.</li>
          <li>Contact your card provider or bank, as processing times may vary.</li>
          <li>If the issue still persists, contact us using the details below.</li>
        </ul>
      </section>

      <section className="space-y-2.5 border-t border-slate-100 pt-6">
        <h2 className="text-xl font-extrabold tracking-tight text-slate-900">Exchanges</h2>
        <p>We replace items only if they are defective, damaged, or received in the wrong size/product.</p>
      </section>

      <section className="space-y-2.5 border-t border-slate-100 pt-6">
        <h2 className="text-xl font-extrabold tracking-tight text-slate-900">Shipping Returns</h2>
        <p>Customers are responsible for return shipping charges unless the product received is damaged or incorrect.</p>
        <p>We recommend using a trackable shipping service for returns.</p>
      </section>

      {extraNote && extraNote !== DEFAULT_RETURNS_TEXT && (
        <section className="space-y-2 border-t border-slate-100 pt-6">
          <h2 className="text-lg font-bold text-slate-900">Additional Store Policy Notes</h2>
          <p className="whitespace-pre-line">{extraNote}</p>
        </section>
      )}

      <section className="space-y-4 border-t border-slate-100 pt-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold tracking-tight text-slate-900">Need Help?</h2>
            <p className="mt-1 text-sm text-slate-600">If you have any questions regarding refunds or returns, please contact {storeName}:</p>
          </div>
          <Link
            to="/stores"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#C6522C] px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#b04623]"
          >
            Contact Us <span>→</span>
          </Link>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <a
            href={`mailto:${email}`}
            className="group flex items-center gap-3.5 rounded-2xl border border-[#E5D7CE] bg-white p-4 transition hover:border-[#C6522C] hover:shadow-sm"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FAF3EF] text-[#C6522C] transition group-hover:bg-[#C6522C] group-hover:text-white">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
                <rect width="20" height="16" x="2" y="4" rx="2" />
                <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
              </svg>
            </span>
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Email Support</div>
              <div className="truncate text-sm font-semibold text-slate-900 group-hover:text-[#C6522C]">{email}</div>
            </div>
          </a>

          <a
            href={`tel:${phone.replace(/[^\d+]/g, '')}`}
            className="group flex items-center gap-3.5 rounded-2xl border border-[#E5D7CE] bg-white p-4 transition hover:border-[#C6522C] hover:shadow-sm"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FAF3EF] text-[#C6522C] transition group-hover:bg-[#C6522C] group-hover:text-white">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
                <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92Z" />
              </svg>
            </span>
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Call Support</div>
              <div className="truncate text-sm font-semibold text-slate-900 group-hover:text-[#C6522C]">{phone}</div>
            </div>
          </a>
        </div>
      </section>
    </div>
  );
}

export default function Policy() {
  const { page = 'terms' } = useParams();
  const { settings } = useShop();
  const title = TITLES[page] || 'Policy';
  const text = settings?.policies?.[page as keyof typeof settings.policies]?.trim() || '';
  const storeName = settings?.storeName?.trim() || 'World Of Unity';
  const email = settings?.email?.trim() || 'worldofunity25@gmail.com';
  const phone = settings?.phone?.trim() || '+91 94268 01194';

  return (
    <div className="pb-12">
      <div className="border-b border-[#E5D7CE] bg-[#FAF3EF]/70 py-8 text-center">
        <div className="mx-auto max-w-5xl px-4">
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 md:text-4xl">{title}</h1>
          <div className="mt-2 text-xs font-medium text-slate-500">
            <Link to="/" className="hover:text-[#C6522C] hover:underline">
              Home
            </Link>
            <span className="mx-2">/</span>
            <span className="text-slate-800">{title}</span>
          </div>
        </div>
      </div>

      <div className="mx-auto mt-8 max-w-4xl px-4">
        <div className="rounded-2xl border border-[#E5D7CE] bg-white p-6 shadow-sm sm:p-10">
          {page === 'returns' ? (
            <ReturnsPolicyContent
              days={settings?.returnWindowDays ?? 7}
              storeName={storeName}
              email={email}
              phone={phone}
              extraNote={text}
            />
          ) : (
            <div className="whitespace-pre-line text-sm leading-relaxed text-slate-700">
              {text || 'Policy details are currently being updated.'}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
