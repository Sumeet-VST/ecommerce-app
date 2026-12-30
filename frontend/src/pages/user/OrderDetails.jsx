import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ChevronLeft, ImageOff } from 'lucide-react';
import { fetchOrder } from '../../services/order.service.js';
import { getErrorMessage } from '../../utils/errors.js';
import { formatDateTime, formatPrice, paymentMethodLabel } from '../../utils/format.js';
import { orderStatusLabel } from '../../utils/orderStatus.js';
import PageLoader from '../../components/common/PageLoader.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import Button from '../../components/common/Button.jsx';
import StatusBadge from '../../components/common/StatusBadge.jsx';
import PaymentActions from '../../components/order/PaymentActions.jsx';
import CancelOrderButton from '../../components/order/CancelOrderButton.jsx';

export default function OrderDetails() {
  const { orderNumber } = useParams();
  const [state, setState] = useState({ loading: true, order: null, error: '' });

  useEffect(() => {
    let active = true;
    setState({ loading: true, order: null, error: '' });
    fetchOrder(orderNumber)
      .then((order) => active && setState({ loading: false, order, error: '' }))
      .catch((err) => active && setState({ loading: false, order: null, error: getErrorMessage(err, 'Could not load this order') }));
    return () => {
      active = false;
    };
  }, [orderNumber]);

  if (state.loading) return <PageLoader label="Loading order..." />;
  if (!state.order) {
    return (
      <div className="container-page py-12">
        <EmptyState title="Order not found" text={state.error} action={<Link to="/orders"><Button>My orders</Button></Link>} />
      </div>
    );
  }

  const o = state.order;
  const card = 'rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-200';

  return (
    <div className="container-page max-w-3xl space-y-6 py-8">
      <Link to="/orders" className="inline-flex items-center gap-1 text-sm font-medium text-brand-600 hover:underline">
        <ChevronLeft className="h-4 w-4" /> All orders
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{o.order_number}</h1>
          <p className="text-sm text-slate-500">Placed on {formatDateTime(o.placed_at)}</p>
        </div>
        <div className="flex gap-2">
          <StatusBadge status={o.order_status} />
          <StatusBadge type="payment" status={o.payment_status} />
        </div>
      </div>

      <section className={card}>
        <h2 className="font-semibold text-slate-900">Items</h2>
        <ul className="mt-2 divide-y divide-slate-100">
          {o.items.map((i) => (
            <li key={i.id} className="flex gap-3 py-3">
              <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                {i.image_url ? <img src={i.image_url} alt="" className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-slate-400"><ImageOff className="h-5 w-5" /></div>}
              </div>
              <div className="min-w-0 flex-1 text-sm">
                {i.product_slug ? (
                  <Link to={`/product/${i.product_slug}`} className="font-semibold text-slate-900 hover:text-brand-600">{i.product_name}</Link>
                ) : (
                  <span className="font-semibold text-slate-900">{i.product_name}</span>
                )}
                {i.variant_label && <p className="text-xs text-slate-500">{i.variant_label}</p>}
                <p className="mt-1 text-slate-600">{formatPrice(i.unit_price)} x {i.quantity}</p>
              </div>
              <p className="text-sm font-bold text-slate-900">{formatPrice(i.line_total)}</p>
            </li>
          ))}
        </ul>
        <dl className="mt-2 space-y-1.5 border-t border-slate-200 pt-3 text-sm">
          <div className="flex justify-between"><dt className="text-slate-600">Subtotal</dt><dd>{formatPrice(o.subtotal)}</dd></div>
          {o.product_discount > 0 && <div className="flex justify-between"><dt className="text-slate-600">Discount</dt><dd className="text-emerald-600">- {formatPrice(o.product_discount)}</dd></div>}
          {o.coupon_discount > 0 && <div className="flex justify-between"><dt className="text-slate-600">Coupon</dt><dd className="text-emerald-600">- {formatPrice(o.coupon_discount)}</dd></div>}
          <div className="flex justify-between"><dt className="text-slate-600">Shipping</dt><dd>{o.shipping_amount === 0 ? 'Free' : formatPrice(o.shipping_amount)}</dd></div>
          <div className="flex justify-between pt-1 text-base font-bold text-slate-900"><dt>Total</dt><dd>{formatPrice(o.total_amount)}</dd></div>
        </dl>
      </section>

      <div className="grid gap-6 sm:grid-cols-2">
        <section className={card}>
          <h2 className="font-semibold text-slate-900">Delivery address</h2>
          <p className="mt-2 text-sm text-slate-600">
            {o.customer_name}<br />{o.shipping_line1}{o.shipping_line2 ? `, ${o.shipping_line2}` : ''}<br />
            {o.shipping_city}, {o.shipping_state} {o.shipping_postal}<br />{o.customer_phone}<br />{o.customer_email}
          </p>
        </section>
        <section className={card}>
  <h2 className="font-semibold text-slate-900">Payment</h2>
  <p className="mt-2 text-sm text-slate-600">{paymentMethodLabel(o.payment_method)}</p>
  <PaymentActions order={o} />
  <CancelOrderButton order={o} />
  {o.notes && <p className="mt-3 text-sm text-slate-600"><span className="font-medium text-slate-900">Your note:</span> {o.notes}</p>}
</section>
      </div>

      <section className={card}>
        <h2 className="font-semibold text-slate-900">Order timeline</h2>
        <ol className="mt-3 space-y-4 border-l-2 border-slate-200 pl-5">
          {o.history.map((h, idx) => (
            <li key={`${h.to_status}-${idx}`} className="relative">
              <span className="absolute -left-[1.6rem] top-1 h-3 w-3 rounded-full bg-brand-600 ring-4 ring-white" />
              <p className="text-sm font-semibold text-slate-900">{orderStatusLabel(h.to_status)}</p>
              {h.note && <p className="text-sm text-slate-600">{h.note}</p>}
              <p className="text-xs text-slate-500">{formatDateTime(h.created_at)}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}