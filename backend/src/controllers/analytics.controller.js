import { pool } from '../config/db.js';
import asyncHandler from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';

const PAID = `o.payment_status = 'paid' AND o.order_status <> 'cancelled'`;

export const overview = asyncHandler(async (req, res) => {
  const [summary, daily, statuses, top, lowStock] = await Promise.all([
    pool.query(`
      SELECT COALESCE(SUM(o.total_amount) FILTER (WHERE ${PAID}), 0)::float AS revenue,
             COUNT(*)::int AS orders,
             COALESCE(AVG(o.total_amount) FILTER (WHERE ${PAID}), 0)::float AS average,
             (SELECT COUNT(*)::int FROM users WHERE role = 'customer') AS customers
        FROM orders o`),
    pool.query(`
      WITH days AS (
        SELECT generate_series(
          (NOW() AT TIME ZONE 'Asia/Kolkata')::date - 29,
          (NOW() AT TIME ZONE 'Asia/Kolkata')::date,
          INTERVAL '1 day')::date AS day
      )
      SELECT to_char(d.day, 'DD Mon') AS day, COALESCE(SUM(o.total_amount), 0)::float AS sales
        FROM days d
        LEFT JOIN orders o ON (o.placed_at AT TIME ZONE 'Asia/Kolkata')::date = d.day AND ${PAID}
       GROUP BY d.day ORDER BY d.day`),
    pool.query(`SELECT order_status AS status, COUNT(*)::int AS count FROM orders GROUP BY order_status`),
    pool.query(`
      SELECT i.product_name AS name, SUM(i.quantity)::int AS sold, SUM(i.line_total)::float AS sales
        FROM order_items i JOIN orders o ON o.id = i.order_id
       WHERE ${PAID}
       GROUP BY i.product_name ORDER BY sold DESC LIMIT 5`),
    pool.query(`
      SELECT name, stock_quantity AS stock FROM products
       WHERE is_active AND NOT has_variants AND stock_quantity <= 5
      UNION ALL
      SELECT p.name || ' (' || v.label || ')', v.stock_quantity
        FROM product_variants v JOIN products p ON p.id = v.product_id
       WHERE p.is_active AND p.has_variants AND v.is_active AND v.stock_quantity <= 5
       ORDER BY stock LIMIT 10`),
  ]);

  sendSuccess(
    res,
    {
      summary: summary.rows[0],
      daily: daily.rows,
      statuses: statuses.rows,
      top: top.rows,
      lowStock: lowStock.rows,
    },
    'Analytics'
  );
});