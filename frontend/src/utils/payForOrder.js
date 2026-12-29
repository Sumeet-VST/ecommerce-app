import toast from 'react-hot-toast';
import { startPayment, verifyPayment } from '../services/payment.service.js';
import { getErrorMessage } from './errors.js';

const SCRIPT = 'https://checkout.razorpay.com/v1/checkout.js';

const loadCheckout = () =>
  new Promise((resolve, reject) => {
    if (window.Razorpay) return resolve();
    const script = document.createElement('script');
    script.src = SCRIPT;
    script.onload = () => resolve();
    script.onerror = () => {
      script.remove();
      reject(new Error('Could not load Razorpay'));
    };
    document.body.appendChild(script);
  });

// Resolves true only when OUR server confirms the payment. Never throws.
export default async function payForOrder(orderNumber) {
  try {
    const data = await startPayment(orderNumber);
    if (data.paid) return true;
    await loadCheckout();

    return await new Promise((resolve) => {
      const checkout = new window.Razorpay({
        key: data.key_id,
        order_id: data.razorpay_order_id,
        amount: data.amount,
        currency: data.currency,
        name: 'ShopEase',
        description: data.order_number,
        prefill: data.prefill,
        handler: async (response) => {
          try {
            const result = await verifyPayment(orderNumber, response);
            if (result.paid) toast.success('Payment successful');
            else toast('Payment is being confirmed');
            resolve(result.paid);
          } catch (err) {
            toast.error(getErrorMessage(err, 'Could not confirm the payment'));
            resolve(false);
          }
        },
        modal: {
          ondismiss: () => {
            toast('Payment not completed. You can pay from the order page.');
            resolve(false);
          },
        },
      });
      checkout.on('payment.failed', (r) => toast.error(r.error?.description ?? 'Payment failed'));
      checkout.open();
    });
  } catch (err) {
    toast.error(getErrorMessage(err, 'Could not start the payment'));
    return false;
  }
}