import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useShop } from '../../lib/settings';

function getFaqs(email: string, phone: string) {
  return [
    {
      q: 'Why choose WORLD OF UNITY?',
      a: 'We bring together carefully selected fashion, kids wear, lifestyle, footwear, jewellery, perfumes, and handloom products at affordable prices with reliable delivery and dedicated customer support.',
    },
    {
      q: 'Which payment methods are accepted?',
      a: 'We accept UPI, Credit & Debit Cards, Net Banking, and Wallets securely via Razorpay.',
    },
    {
      q: 'How are products shipped?',
      a: 'All orders are packed with care and dispatched through trusted courier and logistics partners with live tracking updates across India.',
    },
    {
      q: 'How can customers contact support?',
      a: `You can reach our support team anytime by email at ${email} or call us at ${phone}.`,
    },
  ];
}

export default function About() {
  const { settings } = useShop();
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const FAQS = getFaqs(settings?.email?.trim() || 'worldofunity25@gmail.com', settings?.phone?.trim() || '+91 94268 01194');

  return (
    <div className="mx-auto max-w-7xl space-y-10 px-4 py-8">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl bg-[#C6522C] p-8 text-white shadow-sm md:p-12">
        <div className="relative z-10 max-w-2xl">
          <span className="inline-block rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-white">
            About World Of Unity
          </span>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight md:text-4xl">
            Premium Fashion &amp; Lifestyle Products for Every Generation
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-white/90 md:text-base">
            WORLD OF UNITY is a modern online shopping store offering carefully selected products for kids, fashion, lifestyle, and accessories — including kids wear, newborn wear, ladies wear, toys, ladies footwear, imitation jewellery, and handloom items.
          </p>
        </div>
        <div className="pointer-events-none absolute -bottom-24 -right-24 h-72 w-72 rounded-full bg-white/10" />
        <div className="pointer-events-none absolute -right-10 -top-16 h-44 w-44 rounded-full bg-black/10" />
      </section>

      {/* Story + Why Trust Us */}
      <section className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#E5D7CE] bg-white p-6 shadow-sm sm:p-8 lg:col-span-6">
          <div className="text-xs font-bold uppercase tracking-widest text-[#C6522C]">Who We Are</div>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900">
            Quality, Comfort &amp; Modern Trends
          </h2>
          <div className="mt-4 space-y-3 text-sm leading-relaxed text-slate-600">
            <p>
              WORLD OF UNITY is a modern online shopping store offering carefully selected products for kids, fashion, lifestyle, and accessories including kids wear, newborn wear, ladies wear, toys, ladies footwear, imitation jewellery, and handloom items.
            </p>
            <p>
              We focus on quality products, comfortable styles, and customer satisfaction. Our goal is to provide a smooth and reliable online shopping experience with secure online payments and fast delivery service across India.
            </p>
            <p>
              Every product is chosen with attention to quality, affordability, and modern trends so customers can shop confidently from the comfort of their homes.
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E5D7CE] bg-white p-6 shadow-sm sm:p-8 lg:col-span-6">
          <div className="text-xs font-bold uppercase tracking-widest text-[#C6522C]">Why Customers Trust Us</div>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900">Our Promise to Every Shopper</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {[
              ['Quality Products', 'We provide carefully selected fashion, lifestyle, and accessories products for all age groups.'],
              ['Secure Payments', 'All payments are processed securely through trusted online payment gateways.'],
              ['Fast Shipping', 'We work with reliable courier and logistic partners to deliver across India.'],
              ['Customer Support', 'Our support team is available to help customers with order and product-related queries.'],
            ].map(([title, desc]) => (
              <div key={title} className="rounded-xl border border-[#E5D7CE]/80 bg-[#FAF3EF]/60 p-4">
                <div className="text-sm font-bold text-slate-900">{title}</div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How We Work & What We Do */}
      <section className="grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-[#E5D7CE] bg-white p-6 shadow-sm sm:p-7">
          <span className="inline-block rounded-full bg-[#FAF3EF] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#C6522C]">
            How We Work
          </span>
          <h3 className="mt-3 text-xl font-extrabold text-slate-900">Seamless Online &amp; Store Experience</h3>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            WORLD OF UNITY operates as a modern e-commerce store where customers can browse products, place orders securely, and receive deliveries across India. We continuously update our collections based on customer preferences and market trends.
          </p>
        </div>

        <div className="rounded-2xl border border-[#E5D7CE] bg-white p-6 shadow-sm sm:p-7">
          <span className="inline-block rounded-full bg-[#FAF3EF] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#C6522C]">
            What We Do
          </span>
          <h3 className="mt-3 text-xl font-extrabold text-slate-900">Curated Categories for Everyone</h3>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            We offer products in categories including: Kids Wear, Newborn Wear, Ladies Wear, Toys, Ladies Footwear, Imitation Jewellery, Handloom Items, Perfumes, Fashion and Accessories.
          </p>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="rounded-2xl border border-[#E5D7CE] bg-white p-6 shadow-sm sm:p-8">
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <div className="text-xs font-bold uppercase tracking-widest text-[#C6522C]">FAQs</div>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900">Some of your questions answered here</h2>
            <p className="mt-2 text-sm text-slate-500">We get a lot of questions about our store. Here are quick answers to the most common ones.</p>
            <Link to="/stores" className="btn-primary mt-5 inline-flex rounded-xl px-5 py-2.5 text-xs font-bold">
              Contact us
            </Link>
          </div>
          <div className="divide-y divide-slate-100 lg:col-span-8">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="py-3.5 first:pt-0 last:pb-0">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-3 text-left text-sm font-bold text-slate-900 hover:text-[#C6522C]"
                  >
                    <span>{item.q}</span>
                    <span className="text-lg font-normal text-[#C6522C]">{isOpen ? '−' : '+'}</span>
                  </button>
                  {isOpen && <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.a}</p>}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
