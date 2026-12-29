import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { CheckCircle2 } from 'lucide-react';
import { fetchOrder } from '../services/order.service.js';
import { getErrorMessage } from '../utils/errors.js';
import { formatDateTime, formatPrice, paymentMethodLabel } from '../utils/format.js';
import PageLoader from '../components/common/PageLoader.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import Button from '../components/common/Button.jsx';
import StatusBadge from '../components/common/StatusBadge.jsx';

export default function OrderSuccess() {
  const { orderNumber } = useParams();
  const [state, setState] = useState({ loading: true, order: null, error: '' });

  useEffect(() => {
    let active = true;
    fetchOrder(orderNumber)
      .then((order) => active && setState({ loading: false, order, error: '' }))
      .catch((err) => active && setState({ loading: false, order: null, error: getErrorMessage(err, 'Could not load this order') }));
    return () => {
      active = false;
    };
  }, [orderNumber]);

  if (state.loading) return <PageLoader label="Loading your order..." />;
  if (!state.order) {
    return (
      <div className="container-page py-12">
        <EmptyState title="Order not found" text={state.error} action={<Link to="/orders"><Button>My orders</Button></Link>} />
      </div>
    );
  }

  const o = state.order;

  return (
    <div className="container-page max-w-2xl py-10">
      <div className="text-center">
        <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 220, damping: 14 }} className="inline-block">
          <CheckCircle2 className="h-20 w-20 text-emerald-500" aria-hidden="true" />
        </motion.div>
        <h1 className="mt-4 text-2xl font-bold text-slate-900">Your order has been placed successfully!</h1>
        <p className="mt-2 text-slate-600">
          Order <span className="font-semibold text-slate-900">{o.order_number}</span> &middot; {formatDateTime(o.placed_at)}
        </p>
        <div className="mt-3 flex justify-center gap-2">
          <StatusBadge status={o.order_status} />
          <StatusBadge type="payment" status={o.payment_status} />
        </div>
      </div>

      <div className="mt-8 space-y-4 rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        <ul className="divide-y divide-slate-100">
          {o.items.map((i) => (
            <li key={i.id} className="flex justify-between gap-3 py-2.5 text-sm">
              <span className="text-slate-700">
                <span className="font-medium text-slate-900">{i.product_name}</span>
                {i.variant_label && <span className="text-slate-500"> ({i.variant_label})</span>}
                <span className="text-slate-500"> x {i.quantity}</span>
              </span>
              <span className="font-medium text-slate-900">{formatPrice(i.line_total)}</span>
            </li>
          ))}
        </ul>
        <dl className="space-y-1.5 border-t border-slate-200 pt-3 text-sm">
          <div className="flex justify-between"><dt className="text-slate-600">Subtotal</dt><dd>{formatPrice(o.subtotal)}</dd></div>
          {o.product_discount > 0 && <div className="flex justify-between"><dt className="text-slate-600">Discount</dt><dd className="text-emerald-600">- {formatPrice(o.product_discount)}</dd></div>}
          <div className="flex justify-between"><dt className="text-slate-600">Shipping</dt><dd>{o.shipping_amount === 0 ? 'Free' : formatPrice(o.shipping_amount)}</dd></div>
          <div className="flex justify-between pt-1 text-base font-bold text-slate-900"><dt>Total</dt><dd>{formatPrice(o.total_amount)}</dd></div>
        </dl>
        <div className="grid gap-4 border-t border-slate-200 pt-4 text-sm sm:grid-cols-2">
          <div>
            <p className="font-semibold text-slate-900">Delivering to</p>
            <p className="mt-1 text-slate-600">
              {o.customer_name}<br />{o.shipping_line1}{o.shipping_line2 ? `, ${o.shipping_line2}` : ''}<br />
              {o.shipping_city}, {o.shipping_state} {o.shipping_postal}<br />{o.customer_phone}
            </p>
          </div>
          <div>
            <p className="font-semibold text-slate-900">Payment</p>
            <p className="mt-1 text-slate-600">{paymentMethodLabel(o.payment_method)}</p>
            {o.payment_method === 'cod' && <p className="mt-1 text-slate-600">Please keep {formatPrice(o.total_amount)} ready at delivery.</p>}
          </div>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link to={`/orders/${o.order_number}`}><Button variant="secondary">View order details</Button></Link>
        <Link to="/shop"><Button>Continue shopping</Button></Link>
      </div>
    </div>
  );
}