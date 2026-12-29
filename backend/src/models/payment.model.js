import { pool } from '../config/db.js';

export const insertAttempt = (orderId, razorpayOrderId, amount) =>
  pool.query(
    `INSERT INTO payments (order_id, provider, razorpay_order_id, amount)
     VALUES ($1, 'razorpay', $2, $3)`,
    [orderId, razorpayOrderId, amount]
  );

export const listForOrder = async (orderId, client = pool) => {
  const { rows } = await client.query(
    `SELECT id, razorpay_order_id, razorpay_payment_id, status
       FROM payments WHERE order_id = $1 AND provider = 'razorpay' ORDER BY id DESC`,
    [orderId]
  );
  return rows;
};

export const findByRazorpayOrderId = async (razorpayOrderId) => {
  const { rows } = await pool.query(
    'SELECT order_id FROM payments WHERE razorpay_order_id = $1',
    [razorpayOrderId]
  );
  return rows[0] ?? null;
};

export const setFailureReason = (razorpayOrderId, reason) =>
  pool.query(
    `UPDATE payments SET failure_reason = $2, updated_at = NOW()
      WHERE razorpay_order_id = $1 AND status = 'created'`,
    [razorpayOrderId, reason]
  );

export const lockOrder = async (orderId, client) => {
  const { rows } = await client.query(
    'SELECT id, order_status, payment_status, payment_method FROM orders WHERE id = $1 FOR UPDATE',
    [orderId]
  );
  return rows[0] ?? null;
};

export const findExpired = async (minutes) => {
  const { rows } = await pool.query(
    `SELECT id FROM orders
      WHERE payment_method = 'razorpay' AND order_status = 'pending' AND payment_status <> 'paid'
        AND placed_at < NOW() - make_interval(mins => $1)
      ORDER BY id LIMIT 50`,
    [minutes]
  );
  return rows.map((r) => r.id);
};