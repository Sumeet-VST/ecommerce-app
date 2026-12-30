import { pool, withTransaction } from '../config/db.js';
import asyncHandler from '../utils/asyncHandler.js';
import ApiError from '../utils/ApiError.js';
import { sendSuccess } from '../utils/apiResponse.js';
import * as orderModel from '../models/order.model.js';
import { releaseOrder } from '../services/payment.service.js';
import { sendOrderEmail } from '../services/email.service.js';

const NEXT = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['processing', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['out_for_delivery', 'delivered'],
  out_for_delivery: ['delivered'],
};

const isUnpaidOnline = (o) => o.payment_method === 'razorpay' && o.payment_status !== 'paid';

const allowed = (o) =>
  (NEXT[o.order_status] ?? []).filter((s) => !isUnpaidOnline(o) || s === 'cancelled');

export const list = asyncHandler(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT id, order_number, customer_name, total_amount, order_status,
            payment_status, payment_method, placed_at
       FROM orders ORDER BY placed_at DESC LIMIT 100`
  );
  sendSuccess(res, rows.map((o) => ({ ...o, next: allowed(o) })), 'Orders');
});

const restock = async (orderId, client) => {
  const { rows } = await client.query(
    'SELECT product_id, variant_id, variant_label, quantity FROM order_items WHERE order_id = $1',
    [orderId]
  );
  await orderModel.lockProducts(rows.map((i) => i.product_id).filter((v) => v !== null), client);
  await orderModel.lockVariants(rows.map((i) => i.variant_id).filter((v) => v !== null), client);
  for (const i of rows) {
    if (i.variant_id !== null) {
      await client.query('UPDATE product_variants SET stock_quantity = stock_quantity + $2 WHERE id = $1', [i.variant_id, i.quantity]);
    } else if (!i.variant_label && i.product_id !== null) {
      await client.query('UPDATE products SET stock_quantity = stock_quantity + $2 WHERE id = $1', [i.product_id, i.quantity]);
    }
  }
};

export const updateStatus = asyncHandler(async (req, res) => {
  const { status } = req.body ?? {};
  const found = await pool.query('SELECT * FROM orders WHERE order_number = $1', [req.params.orderNumber]);
  const current = found.rows[0];
  if (!current) throw ApiError.notFound('Order not found');
  if (!allowed(current).includes(status)) throw ApiError.badRequest('That status change is not allowed');

  // Unpaid online orders are checked with Razorpay before cancelling.
  if (isUnpaidOnline(current)) {
    const done = await releaseOrder(current.id, 'Cancelled by admin', req.user.id);
    if (!done) throw ApiError.badRequest('This order has changed. Please refresh.');
    sendOrderEmail(current.order_number);
    return sendSuccess(res, null, 'Order cancelled');
  }

  await withTransaction(async (client) => {
    const { rows } = await client.query('SELECT * FROM orders WHERE id = $1 FOR UPDATE', [current.id]);
    const order = rows[0];
    if (!allowed(order).includes(status)) throw ApiError.badRequest('This order has changed. Please refresh.');

    if (status === 'cancelled') await restock(order.id, client);
    const collected = status === 'delivered' && order.payment_method === 'cod';

    await client.query(
      `UPDATE orders SET order_status = $2, payment_status = $3, updated_at = NOW(),
              cancelled_at = CASE WHEN $4 THEN NOW() ELSE cancelled_at END
        WHERE id = $1`,
      [order.id, status, collected ? 'paid' : order.payment_status, status === 'cancelled']
    );
    const refund = status === 'cancelled' && order.payment_status === 'paid';
    await orderModel.insertHistory(
      {
        orderId: order.id,
        fromStatus: order.order_status,
        toStatus: status,
        note: refund ? 'Cancelled by admin. A refund is needed.' : 'Updated by admin',
        changedBy: req.user.id,
      },
      client
    );
  });
  sendOrderEmail(current.order_number);
  return sendSuccess(res, null, 'Order updated');
});

export const cancelOwn = asyncHandler(async (req, res) => {
  await withTransaction(async (client) => {
    const { rows } = await client.query(
      'SELECT * FROM orders WHERE order_number = $1 AND user_id = $2 FOR UPDATE',
      [req.params.orderNumber, req.user.id]
    );
    const o = rows[0];
    if (!o) throw ApiError.notFound('Order not found');
    if (!['pending', 'confirmed'].includes(o.order_status) || isUnpaidOnline(o)) {
      throw ApiError.badRequest('This order cannot be cancelled here');
    }
    await restock(o.id, client);
    await client.query(
      `UPDATE orders SET order_status = 'cancelled', cancel_reason = 'Cancelled by customer',
              cancelled_at = NOW(), updated_at = NOW() WHERE id = $1`,
      [o.id]
    );
    await orderModel.insertHistory(
      {
        orderId: o.id,
        fromStatus: o.order_status,
        toStatus: 'cancelled',
        note: o.payment_status === 'paid' ? 'Cancelled by customer. A refund is needed.' : 'Cancelled by customer',
        changedBy: req.user.id,
      },
      client
    );
  });
  sendOrderEmail(req.params.orderNumber);
  sendSuccess(res, null, 'Order cancelled');
});