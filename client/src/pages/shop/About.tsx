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
      <section className="py-2 sm:py-6">
        <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-6">
            <img
              src="/aboutheader.webp"
              alt="World of Unity"
              className="aspect-[4/4.2] w-full object-cover"
              fetchPriority="high"
              decoding="async"
            />
          </div>
          <div className="lg:col-span-6">
            <div className="text-xs font-semibold text-[#C6522C]">
              About World Of Unity
            </div>
            <h1 className="mt-2.5 text-3xl font-extrabold leading-tight tracking-tight text-slate-900 md:text-4xl lg:text-[42px] lg:leading-[1.15]">
              Premium Fashion &amp; Lifestyle Products for Every Generation
            </h1>
            <div className="mt-5 space-y-3.5 text-sm leading-relaxed text-slate-600 md:text-[15px]">
              <p>
                WORLD OF UNITY is an India-based online shopping brand offering carefully selected products for kids, newborn babies, ladies, accessories, toys, footwear, perfumes, imitation jewellery, and handloom items.
              </p>
              <p>
                We focus on quality products, comfortable styles, and customer satisfaction. Our goal is to provide a smooth and trusted online shopping experience with secure online payments and reliable delivery services across India.
              </p>
              <p>
                Every product is selected with attention to quality, affordability, and modern trends so customers can shop confidently from the comfort of their homes.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Why Customers Trust Us */}
      <section className="py-4 sm:py-8">
        <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-6">
            <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 md:text-4xl">
              Why Customers Trust Us
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 md:text-[15px]">
              Websites in professional use templating systems. Commercial publishing platforms and content management systems ensure show.
            </p>
            <div className="mt-6 divide-y divide-slate-200 border-t border-slate-200">
              {[
                ['Quality Products', 'We provide carefully selected fashion, lifestyle, and accessories products for all age groups.'],
                ['Secure Payments', 'All payments are processed securely through trusted online payment gateways.'],
                ['Fast Shipping', 'We work with reliable courier and logistics partners for safe product delivery across India.'],
                ['Customer Support', 'Our support team is available to help customers with order and product-related queries.'],
              ].map(([title, desc]) => (
                <div key={title} className="py-5">
                  <h3 className="text-lg font-bold text-slate-900">{title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{desc}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="lg:col-span-6">
            <img
              src="/customertrust.jpg"
              alt="Why customers trust World of Unity"
              className="aspect-[4/4.2] w-full object-cover"
              loading="lazy"
              decoding="async"
            />
          </div>
        </div>
      </section>

      {/* Story */}
      <section>
        <div className="rounded-2xl border border-[#E5D7CE] bg-white p-6 shadow-sm sm:p-8">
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
      </section>

      {/* How We Work & What We Do */}
      <section className="grid gap-8 py-4 sm:py-6 md:grid-cols-2">
        <div>
          <img
            src="/howwework.jpg"
            alt="How We Work"
            className="aspect-[16/10] w-full object-cover"
            loading="lazy"
            decoding="async"
          />
          <h3 className="mt-5 text-xl font-extrabold text-slate-900">How We Work</h3>
          <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
            WORLD OF UNITY operates as an online ecommerce store where customers can browse products, place orders securely, and receive deliveries across India. We continuously update our collections based on customer preferences and market trends.
          </p>
        </div>

        <div>
          <img
            src="/whatwedo.jpg"
            alt="What We Do"
            className="aspect-[16/10] w-full object-cover"
            loading="lazy"
            decoding="async"
          />
          <h3 className="mt-5 text-xl font-extrabold text-slate-900">What We Do</h3>
          <div className="mt-2.5 space-y-2.5 text-sm leading-relaxed text-slate-600">
            <p>We offer products in categories including:</p>
            <p>Kids Wear, Newborn Wear, Ladies Wear, Toys, Ladies Footwear, Imitation Jewellery, Handloom Items, Perfumes, Fashion and Accessories</p>
          </div>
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
