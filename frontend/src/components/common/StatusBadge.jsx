import { ORDER_STATUS, PAYMENT_STATUS } from '../../utils/orderStatus.js';

export default function StatusBadge({ type = 'order', status }) {
  const map = type === 'payment' ? PAYMENT_STATUS : ORDER_STATUS;
  const [label, classes] = map[status] ?? [status, 'bg-slate-100 text-slate-700'];
  return (
    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${classes}`}>
      {label}
    </span>
  );
}