import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ImageOff, PackageOpen } from 'lucide-react';
import { fetchOrders } from '../../services/order.service.js';
import { getErrorMessage } from '../../utils/errors.js';
import { formatDateTime, formatPrice } from '../../utils/format.js';
import PageLoader from '../../components/common/PageLoader.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import Pagination from '../../components/common/Pagination.jsx';
import Button from '../../components/common/Button.jsx';
import StatusBadge from '../../components/common/StatusBadge.jsx';

export default function Orders() {
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ orders: [], meta: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    fetchOrders({ page, limit: 10 })
      .then((d) => active && setData(d))
      .catch((err) => active && setError(getErrorMessage(err, 'Could not load your orders')))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [page]);

  return (
    <div className="container-page max-w-3xl py-8">
      <h1 className="text-2xl font-bold text-slate-900">My orders</h1>

      <div className="mt-6">
        {loading ? (
          <PageLoader label="Loading your orders..." />
        ) : error ? (
          <EmptyState title="Something went wrong" text={error} />
        ) : data.orders.length === 0 ? (
          <EmptyState
            icon={PackageOpen}
            title="No orders yet"
            text="When you place an order, it will show up here."
            action={<Link to="/shop"><Button>Start shopping</Button></Link>}
          />
        ) : (
          <>
            <ul className="space-y-3">
              {data.orders.map((o) => (
                <li key={o.order_number}>
                  <Link to={`/orders/${o.order_number}`} className="flex gap-4 rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200 transition hover:shadow-md hover:ring-brand-500">
                    <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                      {o.first_item_image ? (
                        <img src={o.first_item_image} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full items-center justify-center text-slate-400"><ImageOff className="h-5 w-5" /></div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-semibold text-slate-900">{o.order_number}</p>
                        <StatusBadge status={o.order_status} />
                      </div>
                      <p className="mt-0.5 line-clamp-1 text-sm text-slate-600">
                        {o.first_item_name}{o.line_count > 1 ? ` and ${o.line_count - 1} more` : ''}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-sm">
                        <span className="text-slate-500">{formatDateTime(o.placed_at)} &middot; {o.item_count} item(s)</span>
                        <span className="font-bold text-slate-900">{formatPrice(o.total_amount)}</span>
                      </div>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
            <Pagination page={data.meta.page} totalPages={data.meta.totalPages} onChange={setPage} />
          </>
        )}
      </div>
    </div>
  );
}