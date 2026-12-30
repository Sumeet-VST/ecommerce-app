import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import api from '../../services/api.js';
import { getErrorMessage } from '../../utils/errors.js';
import { formatDateTime, formatPrice } from '../../utils/format.js';
import { orderStatusLabel } from '../../utils/orderStatus.js';
import StatusBadge from '../../components/common/StatusBadge.jsx';

export default function AdminOrders() {
  const [orders, setOrders] = useState([]);
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    () =>
      api
        .get('/admin/orders')
        .then((res) => setOrders(res.data.data))
        .catch((err) => toast.error(getErrorMessage(err, 'Could not load orders'))),
    []
  );

  useEffect(() => {
    load();
  }, [load]);

  const change = async (orderNumber, status) => {
    if (!status) return;
    setBusy(true);
    try {
      await api.patch(`/admin/orders/${orderNumber}/status`, { status });
      toast.success('Order updated');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not update the order'));
    }
    await load();
    setBusy(false);
  };

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-slate-900">Orders</h1>
      {orders.length === 0 && <p className="text-slate-600">No orders to show.</p>}
      {orders.map((o) => (
        <div key={o.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
          <div>
            <p className="font-semibold text-slate-900">{o.order_number}</p>
            <p className="text-sm text-slate-600">{o.customer_name} · {formatPrice(Number(o.total_amount))}</p>
            <p className="text-xs text-slate-500">{formatDateTime(o.placed_at)}</p>
          </div>
          <div className="flex items-center gap-2">
            <StatusBadge status={o.order_status} />
            <StatusBadge type="payment" status={o.payment_status} />
            {o.next.length > 0 && (
              <select
                aria-label={`Change status of ${o.order_number}`}
                value=""
                disabled={busy}
                onChange={(e) => change(o.order_number, e.target.value)}
                className="rounded-lg border border-slate-300 px-2 py-1.5 text-sm"
              >
                <option value="">Change status</option>
                {o.next.map((s) => (
                  <option key={s} value={s}>{orderStatusLabel(s)}</option>
                ))}
              </select>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}