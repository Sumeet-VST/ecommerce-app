import { motion } from 'framer-motion';
import { formatPrice } from '../../utils/format.js';

function Row({ label, value, className = '' }) {
  return (
    <div className={`flex justify-between text-sm ${className}`}>
      <dt className="text-slate-600">{label}</dt>
      <dd className="font-medium text-slate-900">{value}</dd>
    </div>
  );
}

export default function CartSummary({ summary }) {
  const s = summary;
  const threshold = s.free_shipping_threshold;
  const showShippingBar = threshold !== null && s.subtotal > 0;
  const progress = showShippingBar
    ? Math.min(100, Math.round(((threshold - s.amount_to_free_shipping) / threshold) * 100))
    : 0;

  return (
    <div>
      {showShippingBar && (
        <div className="mb-4">
          <p className="text-xs font-medium text-slate-600">
            {s.amount_to_free_shipping > 0
              ? `Add ${formatPrice(s.amount_to_free_shipping)} more for free shipping`
              : 'You have unlocked free shipping'}
          </p>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-200">
            <motion.div
              className="h-full rounded-full bg-emerald-500"
              initial={false}
              animate={{ width: `${progress}%` }}
              transition={{ duration: 0.4 }}
            />
          </div>
        </div>
      )}
      <dl className="space-y-2">
        <Row label="Subtotal" value={formatPrice(s.subtotal)} />
        {s.product_discount > 0 && (
          <Row label="Discount" value={`- ${formatPrice(s.product_discount)}`} className="[&_dd]:text-emerald-600" />
        )}
        {s.coupon_discount > 0 && (
          <Row label="Coupon" value={`- ${formatPrice(s.coupon_discount)}`} className="[&_dd]:text-emerald-600" />
        )}
        <Row label="Shipping" value={s.shipping === 0 ? 'Free' : formatPrice(s.shipping)} />
        <div className="flex justify-between border-t border-slate-200 pt-3 text-base font-bold text-slate-900">
          <dt>Total</dt>
          <dd>{formatPrice(s.total)}</dd>
        </div>
      </dl>
    </div>
  );
}