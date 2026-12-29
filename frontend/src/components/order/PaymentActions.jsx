import { useState } from 'react';
import toast from 'react-hot-toast';
import Button from '../common/Button.jsx';
import payForOrder from '../../utils/payForOrder.js';
import { cancelPayment } from '../../services/payment.service.js';
import { getErrorMessage } from '../../utils/errors.js';

export default function PaymentActions({ order }) {
  const [busy, setBusy] = useState(false);

  if (order.payment_method !== 'razorpay' || order.order_status !== 'pending' || order.payment_status === 'paid') {
    return null;
  }

  const pay = async () => {
    setBusy(true);
    if (await payForOrder(order.order_number)) window.location.reload();
    else setBusy(false);
  };

  const cancel = async () => {
    setBusy(true);
    try {
      await cancelPayment(order.order_number);
      window.location.reload();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not cancel the order'));
      setBusy(false);
    }
  };

  return (
    <div className="mt-3 flex flex-wrap gap-2">
      <Button onClick={pay} disabled={busy}>Pay now</Button>
      <Button variant="secondary" onClick={cancel} disabled={busy}>Cancel order</Button>
    </div>
  );
}