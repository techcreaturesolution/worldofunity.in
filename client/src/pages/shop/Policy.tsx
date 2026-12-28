import { Link, useParams } from 'react-router-dom';
import { useShop } from '../../lib/settings';

const TITLES: Record<string, string> = {
  shipping: 'Shipping Policy',
  returns: 'Refund and Returns Policy',
  privacy: 'Privacy Policy',
  terms: 'Terms & Conditions',
};

const DEFAULT_RETURNS_TEXT = 'Unused items can be returned within the return window from delivery.';
const DEFAULT_PRIVACY_TEXT = 'We only use your details to process orders and never sell them.';
const DEFAULT_TERMS_TEXT = 'By placing an order you agree to our terms of sale.';

function TermsPolicyContent({
  storeName,
  email,
  phone,
  address,
  extraNote,
}: {
  storeName: string;
  email: string;
  phone: string;
  address: string;
  extraNote: string;
}) {
  return (
    <div className="space-y-7 text-sm leading-relaxed text-slate-600">
      <div className="space-y-1.5">
        <p className="text-xs italic text-slate-500">Last Updated: May 21, 2026</p>
        <p className="pt-1">
          Welcome to <strong className="font-semibold text-slate-900">{storeName}</strong>. By accessing or using our website, you agree to comply with and be bound by the following Terms &amp; Conditions. Please read them carefully before using our website or placing an order.
        </p>
      </div>

      <section className="space-y-2.5 border-t border-slate-100 pt-6">
        <h2 className="text-xl font-extrabold tracking-tight text-slate-900">1. General Information</h2>
        <p>
          This website is operated by <strong className="font-semibold text-slate-900">{storeName}</strong>. Throughout the site, the terms &ldquo;we&rdquo;, &ldquo;us&rdquo;, and &ldquo;our&rdquo; refer to {storeName}.
        </p>
        <div className="pt-1">
          <div className="font-semibold text-slate-900">Business Details:</div>
          <div className="mt-1 space-y-0.5">
            <div>{storeName}</div>
            {address && <div>{address}</div>}
            <div>
              Email:{' '}
              <a href={`mailto:${email}`} className="font-semibold text-slate-900 hover:text-[#C6522C] hover:underline">
                {email}
              </a>
            </div>
            <div>
              Phone:{' '}
              <a href={`tel:${phone.replace(/[^\d+]/g, '')}`} className="font-semibold text-slate-900 hover:text-[#C6522C] hover:underline">
                {phone}
              </a>
            </div>
          </div>
        </div>
      </section>

      <section className="space-y-2.5 border-t border-slate-100 pt-6">
        <h2 className="text-xl font-extrabold tracking-tight text-slate-900">2. Acceptance of Terms</h2>
        <p>By visiting our website and/or purchasing something from us, you agree to be bound by these Terms &amp; Conditions, including any additional policies referenced herein.</p>
        <p>If you do not agree with any part of these terms, please do not use our website.</p>
      </section>

      <section className="space-y-2.5 border-t border-slate-100 pt-6">
        <h2 className="text-xl font-extrabold tracking-tight text-slate-900">3. Products &amp; Services</h2>
        <p>We strive to display product details, images, colors, and pricing as accurately as possible. However:</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Product colors may vary slightly due to screen settings.</li>
          <li>Availability of products may change without notice.</li>
          <li>We reserve the right to limit quantities or discontinue products at any time.</li>
        </ul>
      </section>

      <section className="space-y-2.5 border-t border-slate-100 pt-6">
        <h2 className="text-xl font-extrabold tracking-tight text-slate-900">4. Pricing &amp; Payments</h2>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>All prices are listed in Indian Rupees (₹).</li>
          <li>Prices are subject to change without prior notice.</li>
          <li>
            We accept secure online payments through trusted payment gateways such as <strong className="font-semibold text-slate-900">Razorpay</strong>.
          </li>
          <li>Orders will be processed only after successful payment confirmation.</li>
        </ul>
      </section>

      <section className="space-y-2.5 border-t border-slate-100 pt-6">
        <h2 className="text-xl font-extrabold tracking-tight text-slate-900">5. Shipping &amp; Delivery</h2>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Orders are processed within the estimated timeline mentioned on the website.</li>
          <li>Delivery times may vary depending on location and courier services.</li>
          <li>Delays caused by courier companies, weather, or unforeseen circumstances are beyond our control.</li>
        </ul>
      </section>

      <section className="space-y-2.5 border-t border-slate-100 pt-6">
        <h2 className="text-xl font-extrabold tracking-tight text-slate-900">6. Returns &amp; Refunds</h2>
        <p>
          Please refer to our{' '}
          <Link to="/policy/returns" className="font-semibold text-[#C6522C] hover:underline">
            Refund &amp; Return Policy
          </Link>{' '}
          for complete details regarding returns, exchanges, and refunds.
        </p>
        <p>We reserve the right to refuse returns that do not meet our return policy conditions.</p>
      </section>

      <section className="space-y-2.5 border-t border-slate-100 pt-6">
        <h2 className="text-xl font-extrabold tracking-tight text-slate-900">7. User Responsibilities</h2>
        <p>By using this website, you agree:</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Not to use the website for any unlawful purpose.</li>
          <li>Not to attempt unauthorized access to the website or servers.</li>
          <li>Not to misuse, copy, or exploit website content without permission.</li>
          <li>To provide accurate and complete information while placing orders.</li>
        </ul>
      </section>

      <section className="space-y-2.5 border-t border-slate-100 pt-6">
        <h2 className="text-xl font-extrabold tracking-tight text-slate-900">8. Intellectual Property</h2>
        <p>
          All content on this website including logos, images, text, graphics, and design elements are the property of <strong className="font-semibold text-slate-900">{storeName}</strong> and may not be copied or used without written permission.
        </p>
      </section>

      <section className="space-y-2.5 border-t border-slate-100 pt-6">
        <h2 className="text-xl font-extrabold tracking-tight text-slate-900">9. Limitation of Liability</h2>
        <p>
          {storeName} shall not be liable for any indirect, incidental, or consequential damages arising from the use of our website or products.
        </p>
        <p>Our maximum liability shall not exceed the amount paid by the customer for the purchased product.</p>
      </section>

      <section className="space-y-2.5 border-t border-slate-100 pt-6">
        <h2 className="text-xl font-extrabold tracking-tight text-slate-900">10. Third-Party Services</h2>
        <p>We may use third-party services such as payment gateways, shipping providers, and analytics tools. We are not responsible for the policies or actions of these third-party providers.</p>
      </section>

      <section className="space-y-2.5 border-t border-slate-100 pt-6">
        <h2 className="text-xl font-extrabold tracking-tight text-slate-900">11. Privacy Policy</h2>
        <p>
          Your use of this website is also governed by our{' '}
          <Link to="/policy/privacy" className="font-semibold text-[#C6522C] hover:underline">
            Privacy Policy
          </Link>
          .
        </p>
      </section>

      <section className="space-y-2.5 border-t border-slate-100 pt-6">
        <h2 className="text-xl font-extrabold tracking-tight text-slate-900">12. Changes to Terms</h2>
        <p>We reserve the right to update or modify these Terms &amp; Conditions at any time without prior notice. Changes will be effective immediately upon posting on the website.</p>
      </section>

      <section className="space-y-2.5 border-t border-slate-100 pt-6">
        <h2 className="text-xl font-extrabold tracking-tight text-slate-900">13. Governing Law</h2>
        <p>These Terms &amp; Conditions shall be governed and interpreted in accordance with the laws of India.</p>
      </section>

      {extraNote && extraNote !== DEFAULT_TERMS_TEXT && (
        <section className="space-y-2 border-t border-slate-100 pt-6">
          <h2 className="text-lg font-bold text-slate-900">Additional Store Policy Notes</h2>
          <p className="whitespace-pre-line">{extraNote}</p>
        </section>
      )}

      <section className="space-y-4 border-t border-slate-100 pt-6">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-slate-900">14. Contact Us</h2>
          <p className="mt-1 text-sm text-slate-600">If you have any questions regarding these Terms &amp; Conditions, you may contact us:</p>
          <div className="mt-2 space-y-0.5 text-sm text-slate-600">
            <div className="font-semibold text-slate-900">{storeName}</div>
            {address && <div>{address}</div>}
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <a
            href={`mailto:${email}`}
            className="group flex items-center gap-3.5 rounded-2xl border border-[#E5D7CE] bg-white p-4 transition hover:border-[#C6522C] hover:shadow-sm"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#C6522C] text-white shadow-sm transition group-hover:bg-[#b04623]">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
                <rect width="20" height="16" x="2" y="4" rx="2" />
                <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
              </svg>
            </span>
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Email</div>
              <div className="truncate text-sm font-semibold text-slate-900 group-hover:text-[#C6522C]">{email}</div>
            </div>
          </a>

          <a
            href={`tel:${phone.replace(/[^\d+]/g, '')}`}
            className="group flex items-center gap-3.5 rounded-2xl border border-[#E5D7CE] bg-white p-4 transition hover:border-[#C6522C] hover:shadow-sm"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#C6522C] text-white shadow-sm transition group-hover:bg-[#b04623]">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
                <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92Z" />
              </svg>
            </span>
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Phone</div>
              <div className="truncate text-sm font-semibold text-slate-900 group-hover:text-[#C6522C]">{phone}</div>
            </div>
          </a>
        </div>
      </section>
    </div>
  );
}

function PrivacyPolicyContent({
  storeName,
  email,
  phone,
  address,
  extraNote,
}: {
  storeName: string;
  email: string;
  phone: string;
  address: string;
  extraNote: string;
}) {
  return (
    <div className="space-y-7 text-sm leading-relaxed text-slate-600">
      <div className="space-y-1.5">
        <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">Privacy Policy</h2>
        <p className="text-xs italic text-slate-500">Last updated: May 2026</p>
        <p className="pt-1">
          Welcome to <strong className="font-semibold text-slate-900">{storeName}</strong>. Your privacy is important to us. This Privacy Policy explains how we collect, use, and protect your information when you visit our website.
        </p>
      </div>

      <section className="space-y-2 border-t border-slate-100 pt-6">
        <h2 className="text-xl font-extrabold tracking-tight text-slate-900">Who We Are</h2>
        <div className="space-y-1">
          <div>
            Website: <strong className="font-semibold text-slate-900">worldofunity.in</strong>
          </div>
          <div>
            Business Name: <strong className="font-semibold text-slate-900">{storeName}</strong>
          </div>
          <div>
            Email:{' '}
            <a href={`mailto:${email}`} className="font-semibold text-slate-900 hover:text-[#C6522C] hover:underline">
              {email}
            </a>
          </div>
          <div>
            Phone:{' '}
            <a href={`tel:${phone.replace(/[^\d+]/g, '')}`} className="font-semibold text-slate-900 hover:text-[#C6522C] hover:underline">
              {phone}
            </a>
          </div>
        </div>
      </section>

      <section className="space-y-2.5 border-t border-slate-100 pt-6">
        <h2 className="text-xl font-extrabold tracking-tight text-slate-900">Information We Collect</h2>
        <p>When you use our website, we may collect the following information:</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Name</li>
          <li>Phone number</li>
          <li>Email address</li>
          <li>Shipping and billing address</li>
          <li>Payment information</li>
          <li>Order details</li>
          <li>IP address and browser information</li>
        </ul>
      </section>

      <section className="space-y-2.5 border-t border-slate-100 pt-6">
        <h2 className="text-xl font-extrabold tracking-tight text-slate-900">How We Use Your Information</h2>
        <p>We use your information to:</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Process and deliver your orders</li>
          <li>Provide customer support</li>
          <li>Improve our website and services</li>
          <li>Send order updates and notifications</li>
          <li>Prevent fraud and maintain website security</li>
        </ul>
      </section>

      <section className="space-y-2.5 border-t border-slate-100 pt-6">
        <h2 className="text-xl font-extrabold tracking-tight text-slate-900">Payments</h2>
        <p>
          We use secure third-party payment gateways such as <strong className="font-semibold text-slate-900">Razorpay</strong> for payment processing. We do not store your card or banking details on our servers.
        </p>
        <p>Payment information is processed securely according to Razorpay&apos;s privacy and security policies.</p>
      </section>

      <section className="space-y-2.5 border-t border-slate-100 pt-6">
        <h2 className="text-xl font-extrabold tracking-tight text-slate-900">Shipping</h2>
        <p>
          We may share your order and delivery details with shipping partners such as <strong className="font-semibold text-slate-900">Shipway</strong> to process and deliver your orders.
        </p>
      </section>

      <section className="space-y-2.5 border-t border-slate-100 pt-6">
        <h2 className="text-xl font-extrabold tracking-tight text-slate-900">Cookies</h2>
        <p>Our website may use cookies to:</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Improve website performance</li>
          <li>Remember user preferences</li>
          <li>Keep your account securely signed in</li>
          <li>Maintain shopping cart functionality</li>
          <li>Analyze website traffic</li>
        </ul>
        <p>You can disable cookies through your browser settings.</p>
      </section>

      <section className="space-y-2.5 border-t border-slate-100 pt-6">
        <h2 className="text-xl font-extrabold tracking-tight text-slate-900">Product Information</h2>
        <p>We try to ensure that all product descriptions, images, and prices are accurate. However, slight variations in color, design, or packaging may occur.</p>
      </section>

      <section className="space-y-2.5 border-t border-slate-100 pt-6">
        <h2 className="text-xl font-extrabold tracking-tight text-slate-900">Data Protection</h2>
        <p>We take reasonable security measures to protect your personal information from unauthorized access, misuse, or disclosure.</p>
      </section>

      <section className="space-y-2.5 border-t border-slate-100 pt-6">
        <h2 className="text-xl font-extrabold tracking-tight text-slate-900">Third-Party Services</h2>
        <p>Our website may include links or services from third parties including:</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Razorpay</li>
          <li>Shipway</li>
        </ul>
        <p>These third-party services may collect data according to their own privacy policies.</p>
      </section>

      <section className="space-y-2.5 border-t border-slate-100 pt-6">
        <h2 className="text-xl font-extrabold tracking-tight text-slate-900">Your Rights</h2>
        <p>You may request to:</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Access your personal data</li>
          <li>Correct your information</li>
          <li>Delete your information</li>
          <li>Contact us regarding privacy concerns</li>
        </ul>
        <p className="pt-1">
          To request any changes, contact us at:{' '}
          <a href={`mailto:${email}`} className="font-semibold text-slate-900 hover:text-[#C6522C] hover:underline">
            {email}
          </a>
        </p>
      </section>

      <section className="space-y-2.5 border-t border-slate-100 pt-6">
        <h2 className="text-xl font-extrabold tracking-tight text-slate-900">Children&apos;s Privacy</h2>
        <p>Our website is not intended for children under 13 years of age.</p>
      </section>

      <section className="space-y-2.5 border-t border-slate-100 pt-6">
        <h2 className="text-xl font-extrabold tracking-tight text-slate-900">Changes to This Policy</h2>
        <p>We may update this Privacy Policy at any time without prior notice. Changes will be posted on this page.</p>
      </section>

      {extraNote && extraNote !== DEFAULT_PRIVACY_TEXT && (
        <section className="space-y-2 border-t border-slate-100 pt-6">
          <h2 className="text-lg font-bold text-slate-900">Additional Store Policy Notes</h2>
          <p className="whitespace-pre-line">{extraNote}</p>
        </section>
      )}

      <section className="space-y-4 border-t border-slate-100 pt-6">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-slate-900">Contact Us</h2>
          <div className="mt-2 space-y-0.5 text-sm text-slate-600">
            <div className="font-semibold text-slate-900">{storeName}</div>
            {address && <div>{address}</div>}
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <a
            href={`mailto:${email}`}
            className="group flex items-center gap-3.5 rounded-2xl border border-[#E5D7CE] bg-white p-4 transition hover:border-[#C6522C] hover:shadow-sm"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#C6522C] text-white shadow-sm transition group-hover:bg-[#b04623]">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
                <rect width="20" height="16" x="2" y="4" rx="2" />
                <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
              </svg>
            </span>
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Email</div>
              <div className="truncate text-sm font-semibold text-slate-900 group-hover:text-[#C6522C]">{email}</div>
            </div>
          </a>

          <a
            href={`tel:${phone.replace(/[^\d+]/g, '')}`}
            className="group flex items-center gap-3.5 rounded-2xl border border-[#E5D7CE] bg-white p-4 transition hover:border-[#C6522C] hover:shadow-sm"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#C6522C] text-white shadow-sm transition group-hover:bg-[#b04623]">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
                <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92Z" />
              </svg>
            </span>
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Phone</div>
              <div className="truncate text-sm font-semibold text-slate-900 group-hover:text-[#C6522C]">{phone}</div>
            </div>
          </a>
        </div>
      </section>
    </div>
  );
}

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
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#C6522C] text-white shadow-sm transition group-hover:bg-[#b04623]">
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
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#C6522C] text-white shadow-sm transition group-hover:bg-[#b04623]">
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
  const address = settings?.address?.trim() || 'Near Unity Food Court, PitruVandan Premises, Near Mota Chiloda Circle, NH 48, Shiholi Moti, Gandhinagar, Gujarat - 382355';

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

      <div className="mx-auto max-w-5xl px-4 py-8 sm:py-10">
        {page === 'returns' ? (
          <ReturnsPolicyContent
            days={settings?.returnWindowDays ?? 7}
            storeName={storeName}
            email={email}
            phone={phone}
            extraNote={text}
          />
        ) : page === 'privacy' ? (
          <PrivacyPolicyContent
            storeName={storeName}
            email={email}
            phone={phone}
            address={address}
            extraNote={text}
          />
        ) : page === 'terms' ? (
          <TermsPolicyContent
            storeName={storeName}
            email={email}
            phone={phone}
            address={address}
            extraNote={text}
          />
        ) : (
          <div className="whitespace-pre-line text-sm leading-relaxed text-slate-700">
            {text || 'Policy details are currently being updated.'}
          </div>
        )}
      </div>
    </div>
  );
}
