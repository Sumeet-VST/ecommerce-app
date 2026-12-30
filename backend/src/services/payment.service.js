import crypto from 'node:crypto';
import { withTransaction } from '../config/db.js';
import { razorpay } from '../config/razorpay.js';
import ApiError from '../utils/ApiError.js';
import * as orderModel from '../models/order.model.js';
import * as paymentModel from '../models/payment.model.js';
import { sendOrderEmail } from './email.service.js';

const callRazorpay = async (path, body) => {
  const res = await fetch(`https://api.razorpay.com/v1${path}`, {
    method: body ? 'POST' : 'GET',
    headers: {
      Authorization: `Basic ${Buffer.from(`${razorpay.keyId}:${razorpay.keySecret}`).toString('base64')}`,
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15_000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.error('Razorpay error:', res.status, data.error?.description);
    throw new ApiError(502, 'The payment service is unavailable. Please try again.');
  }
  return data;
};

const safeEqual = (a, b) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

export const isValidSignature = (payload, signature, secret) =>
  safeEqual(crypto.createHmac('sha256', secret).update(payload).digest('hex'), signature);

const assertEnabled = () => {
  if (!razorpay.enabled) throw ApiError.badRequest('Online payment is not available right now');
};

const ownOnlineOrder = async (userId, orderNumber) => {
  const order = await orderModel.findForUser(userId, orderNumber);
  if (!order) throw ApiError.notFound('Order not found');
  if (order.payment_method !== 'razorpay') throw ApiError.badRequest('This is not an online payment order');
  return order;
};

const markPaid = (orderId, attempt, payment) =>
  withTransaction(async (client) => {
    const order = await paymentModel.lockOrder(orderId, client);
    const { rowCount } = await client.query(
      `UPDATE payments SET status = 'paid', razorpay_payment_id = $2, method = $3,
              failure_reason = NULL, paid_at = NOW(), updated_at = NOW()
        WHERE id = $1 AND status <> 'paid'`,
      [attempt.id, payment.id, payment.method]
    );
    if (rowCount === 0) return; // already recorded

    const history = (toStatus, note) =>
      orderModel.insertHistory(
        { orderId, fromStatus: order.order_status, toStatus, note, changedBy: null },
        client
      );

    if (order.payment_status === 'paid') {
      return history(order.order_status, 'Duplicate payment received. A refund is needed.');
    }
    if (order.order_status === 'cancelled') {
      await client.query(`UPDATE orders SET payment_status = 'paid', updated_at = NOW() WHERE id = $1`, [orderId]);
      return history('cancelled', 'Payment received after cancellation. A refund is needed.');
    }
    await client.query(
      `UPDATE orders SET payment_status = 'paid', order_status = 'confirmed', updated_at = NOW() WHERE id = $1`,
      [orderId]
    );
    await history('confirmed', 'Online payment received');
    return true;
  });

// Asks Razorpay what really happened. Used after checkout, by the webhook, and
// before any cancellation, so a paid order is never cancelled by mistake.
export const reconcile = async (orderId) => {
  let paid = false;
  for (const attempt of await paymentModel.listForOrder(orderId)) {
    if (attempt.status === 'paid') {
      paid = true;
      continue;
    }
    const { items } = await callRazorpay(`/orders/${attempt.razorpay_order_id}/payments`);
    let payment = items.find((p) => p.status === 'captured');
    if (!payment) {
      const authorized = items.find((p) => p.status === 'authorized');
      if (authorized) {
        payment = await callRazorpay(`/payments/${authorized.id}/capture`, {
          amount: authorized.amount,
          currency: authorized.currency,
        });
      }
    }
    if (payment) {
      if ((await markPaid(orderId, attempt, payment)) === true) await sendOrderEmail(orderId);
      paid = true;
    }
  }
  return paid;
};

export const startPayment = async (userId, orderNumber) => {
  assertEnabled();
  const order = await ownOnlineOrder(userId, orderNumber);
  if (order.payment_status === 'paid' || (await reconcile(order.id))) return { paid: true };
  if (order.order_status !== 'pending') throw ApiError.badRequest('This order can no longer be paid');

  // One Razorpay order can take many attempts, so reuse it.
  let razorpayOrderId = (await paymentModel.listForOrder(order.id))[0]?.razorpay_order_id;
  const amount = Math.round(order.total_amount * 100); // paise
  if (!razorpayOrderId) {
    const created = await callRazorpay('/orders', { amount, currency: 'INR', receipt: order.order_number });
    razorpayOrderId = created.id;
    await paymentModel.insertAttempt(order.id, razorpayOrderId, order.total_amount);
  }
  return {
    paid: false,
    key_id: razorpay.keyId,
    razorpay_order_id: razorpayOrderId,
    amount,
    currency: 'INR',
    order_number: order.order_number,
    prefill: { name: order.customer_name, email: order.customer_email, contact: order.customer_phone },
  };
};

export const verifyPayment = async (userId, orderNumber, body) => {
  assertEnabled();
  const order = await ownOnlineOrder(userId, orderNumber);
  const attempts = await paymentModel.listForOrder(order.id);
  const belongs = attempts.some((a) => a.razorpay_order_id === body.razorpay_order_id);
  const signed = isValidSignature(
    `${body.razorpay_order_id}|${body.razorpay_payment_id}`,
    body.razorpay_signature,
    razorpay.keySecret
  );
  if (!belongs || !signed) throw ApiError.badRequest('Payment verification failed');
  return { paid: await reconcile(order.id) };
};

// Cancels an unpaid online order and puts its stock back, exactly once.
export const releaseOrder = async (orderId, reason, changedBy = null) => {
  assertEnabled();
  if (await reconcile(orderId)) return false;

  return withTransaction(async (client) => {
    const order = await paymentModel.lockOrder(orderId, client);
    if (order.payment_method !== 'razorpay' || order.order_status !== 'pending' || order.payment_status === 'paid') {
      return false;
    }
    const { rows: items } = await client.query(
      'SELECT product_id, variant_id, variant_label, quantity FROM order_items WHERE order_id = $1',
      [orderId]
    );
    const ids = (key) => items.map((i) => i[key]).filter((id) => id !== null);
    await orderModel.lockProducts(ids('product_id'), client);
    await orderModel.lockVariants(ids('variant_id'), client);

    for (const i of items) {
      if (i.variant_id !== null) {
        await client.query(
          'UPDATE product_variants SET stock_quantity = stock_quantity + $2 WHERE id = $1',
          [i.variant_id, i.quantity]
        );
      } else if (!i.variant_label && i.product_id !== null) {
        await client.query(
          'UPDATE products SET stock_quantity = stock_quantity + $2 WHERE id = $1',
          [i.product_id, i.quantity]
        );
      }
    }
    await client.query(
      `UPDATE orders SET order_status = 'cancelled', payment_status = 'failed',
              cancel_reason = $2, cancelled_at = NOW(), updated_at = NOW() WHERE id = $1`,
      [orderId, reason]
    );
    await client.query(
      `UPDATE payments SET status = 'failed', updated_at = NOW() WHERE order_id = $1 AND status = 'created'`,
      [orderId]
    );
    await orderModel.insertHistory(
      { orderId, fromStatus: 'pending', toStatus: 'cancelled', note: reason, changedBy },
      client
    );
    return true;
  });
};

export const cancelByUser = async (userId, orderNumber) => {
  const order = await ownOnlineOrder(userId, orderNumber);
  const cancelled = await releaseOrder(order.id, 'Cancelled before payment', userId);
  if (!cancelled) throw ApiError.badRequest('This order cannot be cancelled. Please refresh the page.');
  return { cancelled };
};