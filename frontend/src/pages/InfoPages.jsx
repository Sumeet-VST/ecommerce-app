import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Mail, Phone, MapPin, Truck, ShieldCheck, RotateCcw, ArrowRight } from 'lucide-react';
import useSettings from '../hooks/useSettings.js';

const card = 'rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200';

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

const values = [
  { icon: Truck, title: 'Doorstep delivery', text: 'Your order, brought to your address.' },
  { icon: ShieldCheck, title: 'Safe payments', text: 'Pay online or with Cash on Delivery.' },
  { icon: RotateCcw, title: 'Easy cancellation', text: 'Cancel eligible orders from your account.' },
];

export function About() {
  const s = useSettings();
  const shown = values.filter((v) => v.title !== 'Safe payments' || s?.shipping.cod_enabled !== false);

  return (
    <>
      <Hero title="About us" subtitle="Get to know the store behind your order." />
      <div className="container-page space-y-10 py-10 sm:py-14">
        <section className={`${card} mx-auto max-w-3xl`}>
          <h2 className="text-xl font-bold text-slate-900">Our story</h2>
          <p className="mt-3 whitespace-pre-line break-words leading-relaxed text-slate-600">
            {s?.storefront.about || 'Details coming soon.'}
          </p>
        </section>

        <section className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map(({ icon: Icon, title, text }) => (
            <div key={title} className={`${card} text-center transition hover:-translate-y-1 hover:shadow-md`}>
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-brand-50">
                <Icon className="h-6 w-6 text-brand-600" aria-hidden="true" />
              </span>
              <h3 className="mt-3 font-semibold text-slate-900">{title}</h3>
              <p className="mt-1 text-sm text-slate-600">{text}</p>
            </div>
          ))}
        </section>

        <div className="text-center">
          <Link to="/shop" className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-6 py-3 font-semibold text-white hover:bg-brand-700">
            Start shopping <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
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