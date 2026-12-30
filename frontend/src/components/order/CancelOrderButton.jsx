import toast from 'react-hot-toast';
import api from '../../services/api.js';
import Button from '../common/Button.jsx';
import { getErrorMessage } from '../../utils/errors.js';

export default function CancelOrderButton({ order }) {
  const unpaidOnline = order.payment_method === 'razorpay' && order.payment_status !== 'paid';
  if (!['pending', 'confirmed'].includes(order.order_status) || unpaidOnline) return null;

  const cancel = async () => {
    if (!window.confirm('Cancel this order?')) return;
    try {
      await api.post(`/orders/${order.order_number}/cancel`);
      window.location.reload();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not cancel the order'));
    }
  };

  return (
    <div className="mt-3">
      <Button variant="secondary" onClick={cancel}>Cancel order</Button>
    </div>
  );
}