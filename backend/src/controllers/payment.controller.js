import crypto from 'node:crypto';
import { z } from 'zod';
import { pool } from '../config/db.js';
import { razorpay } from '../config/razorpay.js';
import asyncHandler from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import * as paymentService from '../services/payment.service.js';
import * as paymentModel from '../models/payment.model.js';

export const verifySchema = z.object({
  razorpay_order_id: z.string().min(1).max(64),
  razorpay_payment_id: z.string().min(1).max(64),
  razorpay_signature: z.string().min(1).max(255),
});

export const start = asyncHandler(async (req, res) => {
  sendSuccess(res, await paymentService.startPayment(req.user.id, req.params.orderNumber), 'Payment ready');
});

export const verify = asyncHandler(async (req, res) => {
  sendSuccess(res, await paymentService.verifyPayment(req.user.id, req.params.orderNumber, req.body), 'Payment checked');
});

export const cancel = asyncHandler(async (req, res) => {
  sendSuccess(res, await paymentService.cancelByUser(req.user.id, req.params.orderNumber), 'Order cancelled');
});

// Called by Razorpay, not by the browser. req.body is the RAW bytes.
export const webhook = asyncHandler(async (req, res) => {
  const signature = req.get('x-razorpay-signature') ?? '';
  if (
    !razorpay.webhookSecret ||
    !Buffer.isBuffer(req.body) ||
    !paymentService.isValidSignature(req.body, signature, razorpay.webhookSecret)
  ) {
    return res.status(400).json({ success: false, message: 'Invalid signature' });
  }

  const event = JSON.parse(req.body.toString('utf8'));
  const eventId =
    req.get('x-razorpay-event-id') ?? crypto.createHash('sha256').update(req.body).digest('hex');

  await pool.query(
    `INSERT INTO payment_webhook_events (provider, event_id, event_type, payload)
     VALUES ('razorpay', $1, $2, $3) ON CONFLICT (provider, event_id) DO NOTHING`,
    [eventId, event.event, event]
  );
  const { rows } = await pool.query(
    `SELECT processed_at FROM payment_webhook_events WHERE provider = 'razorpay' AND event_id = $1`,
    [eventId]
  );
  if (rows[0]?.processed_at) return res.json({ success: true });

  const payment = event.payload?.payment?.entity;
  if (payment?.order_id) {
    const found = await paymentModel.findByRazorpayOrderId(payment.order_id);
    if (found) {
      if (event.event === 'payment.failed') {
        await paymentModel.setFailureReason(payment.order_id, payment.error_description ?? 'Payment failed');
      } else {
        await paymentService.reconcile(found.order_id);
      }
    }
  }
  // Marked only after success, so Razorpay's retry can finish a failed run.
  await pool.query(
    `UPDATE payment_webhook_events SET processed_at = NOW() WHERE provider = 'razorpay' AND event_id = $1`,
    [eventId]
  );
  return res.json({ success: true });
});