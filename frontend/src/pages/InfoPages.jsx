import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Mail, Phone, MapPin, Truck, ShieldCheck, RotateCcw, ArrowRight, Search, ShoppingBag, PackageCheck } from 'lucide-react';
import useSettings from '../hooks/useSettings.js';

const card = 'rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200';

const reveal = {
  initial: { opacity: 0, y: 24 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true },
};

const steps = [
  { icon: Search, title: 'Discover', text: 'Browse categories and find what suits you.' },
  { icon: ShoppingBag, title: 'Order', text: 'Add to cart and check out in a few steps.' },
  { icon: PackageCheck, title: 'Receive', text: 'Follow your order status until it arrives.' },
];

const values = [
  { icon: Truck, title: 'Doorstep delivery', text: 'Your order, brought to your address.' },
  { icon: ShieldCheck, title: 'Safe payments', text: 'Pay online or with Cash on Delivery.' },
  { icon: RotateCcw, title: 'Easy cancellation', text: 'Cancel eligible orders from your account.' },
];

function Hero({ title, subtitle }) {
  return (
    <section className="bg-gradient-to-br from-brand-900 via-brand-700 to-brand-500 text-white">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="container-page py-14 text-center sm:py-20"
      >
        <h1 className="text-3xl font-extrabold sm:text-5xl">{title}</h1>
        <p className="mx-auto mt-4 max-w-xl text-brand-100 sm:text-lg">{subtitle}</p>
      </motion.div>
    </section>
  );
}

export function About() {
  const s = useSettings();
  const shown = values.filter((v) => v.title !== 'Safe payments' || s?.shipping.cod_enabled !== false);

  return (
    <>
      <Hero title="Shopping made simple" subtitle="Quality picks, clear prices and an easy journey from cart to doorstep." />

      <div className="container-page space-y-14 py-10 sm:py-16">
        <motion.section {...reveal} className="mx-auto max-w-3xl text-center">
          <p className="text-sm font-semibold uppercase tracking-widest text-brand-600">Our story</p>
          <h2 className="mt-2 text-2xl font-bold text-slate-900 sm:text-3xl">Why we built ShopEase</h2>
          <p className="mt-5 whitespace-pre-line break-words leading-relaxed text-slate-600 sm:text-lg">
            {s?.storefront.about || 'Details coming soon.'}
          </p>
        </motion.section>

        <section>
          <h2 className="text-center text-2xl font-bold text-slate-900">How it works</h2>
          <div className="mt-6 grid gap-5 sm:grid-cols-3">
            {steps.map(({ icon: Icon, title, text }, i) => (
              <motion.div key={title} {...reveal} transition={{ delay: i * 0.15 }} className={`${card} text-center`}>
                <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-brand-600 text-white">
                  <Icon className="h-6 w-6" aria-hidden="true" />
                </span>
                <h3 className="mt-4 font-semibold text-slate-900">{i + 1}. {title}</h3>
                <p className="mt-1 text-sm text-slate-600">{text}</p>
              </motion.div>
            ))}
          </div>
        </section>

        <section>
          <h2 className="text-center text-2xl font-bold text-slate-900">What you can expect</h2>
          <div className="mt-6 grid gap-5 sm:grid-cols-3">
            {shown.map(({ icon: Icon, title, text }) => (
              <motion.div key={title} {...reveal} className={`${card} transition-shadow hover:shadow-lg`}>
                <Icon className="h-8 w-8 text-brand-600" aria-hidden="true" />
                <h3 className="mt-3 font-semibold text-slate-900">{title}</h3>
                <p className="mt-1 text-sm text-slate-600">{text}</p>
              </motion.div>
            ))}
          </div>
        </section>

        <motion.section {...reveal} className="rounded-3xl bg-gradient-to-r from-brand-900 to-brand-500 px-6 py-12 text-center text-white">
          <h2 className="text-2xl font-bold sm:text-3xl">Find your next favourite</h2>
          <p className="mt-2 text-brand-100">Explore the collection and shop at your own pace.</p>
          <Link to="/shop" className="mt-6 inline-flex items-center gap-2 rounded-lg bg-white px-6 py-3 font-semibold text-brand-700 hover:bg-brand-50">
            Start shopping <ArrowRight className="h-4 w-4" />
          </Link>
        </motion.section>
      </div>
    </>
  );
}

export function Contact() {
  const s = useSettings()?.storefront;
  const items = [
    { icon: Mail, title: 'Email us', value: s?.contact_email, href: `mailto:${s?.contact_email}` },
    { icon: Phone, title: 'Call us', value: s?.contact_phone, href: `tel:${s?.contact_phone}` },
    {
      icon: MapPin,
      title: 'Visit us',
      value: s?.contact_address,
      href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(s?.contact_address ?? '')}`,
    },
  ].filter((i) => i.value);

  return (
    <>
      <Hero title="Contact us" subtitle="Have a question? Reach out and we'll help." />
      <div className="container-page py-10 sm:py-14">
        {items.length === 0 && <p className="text-center text-slate-600">Details coming soon.</p>}
        <div className="mx-auto grid max-w-4xl gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map(({ icon: Icon, title, value, href }) => (
            <a
              key={title}
              href={href}
              target={title === 'Visit us' ? '_blank' : undefined}
              rel="noreferrer"
              className={`${card} block min-w-0 text-center transition hover:-translate-y-1 hover:shadow-md`}
            >
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-brand-50">
                <Icon className="h-6 w-6 text-brand-600" aria-hidden="true" />
              </span>
              <h2 className="mt-3 font-semibold text-slate-900">{title}</h2>
              <p className="mt-1 break-words text-sm text-slate-600">{value}</p>
            </a>
          ))}
        </div>
      </div>
    </>
  );
}