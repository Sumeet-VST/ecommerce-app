import { razorpay } from '../config/razorpay.js';
import { findExpired } from '../models/payment.model.js';
import { releaseOrder } from '../services/payment.service.js';

const EXPIRY_MINUTES = 30;

const run = async () => {
  try {
    for (const id of await findExpired(EXPIRY_MINUTES)) {
      try {
        await releaseOrder(id, 'Payment not completed in time');
      } catch (err) {
        console.error(`Could not expire order ${id}:`, err.message);
      }
    }
  } catch (err) {
    console.error('Expiry job failed:', err.message);
  }
};

if (razorpay.enabled) setInterval(run, 5 * 60 * 1000).unref();