import { pool } from '../config/db.js';

// ---------- Used INSIDE the order transaction (always pass `client`) ----------

// Locking the user's cart row makes two checkouts by the same user run one
// after the other instead of at the same time.
export const lockCart = async (userId, client) => {
  const { rows } = await client.query('SELECT id FROM carts WHERE user_id = $1 FOR UPDATE', [userId]);
  return rows[0]?.id ?? null;
};

// Always lock in the same order (sorted ids) so two checkouts can never
// wait on each other in a circle (a deadlock).
export const lockProducts = (ids, client) =>
  client.query('SELECT id FROM products WHERE id = ANY($1::int[]) ORDER BY id FOR UPDATE', [ids]);

export const lockVariants = (ids, client) =>
  client.query('SELECT id FROM product_variants WHERE id = ANY($1::int[]) ORDER BY id FOR UPDATE', [ids]);

export const findNumberByKey = async (userId, key, client = pool) => {
  const { rows } = await client.query(
    'SELECT order_number FROM orders WHERE user_id = $1 AND idempotency_key = $2',
    [userId, key]
  );
  return rows[0]?.order_number ?? null;
};

export const insertOrder = async (o, client) => {
  const { rows } = await client.query(
    `INSERT INTO orders
       (user_id, customer_name, customer_email, customer_phone,
        shipping_line1, shipping_line2, shipping_city, shipping_state, shipping_postal,
        subtotal, product_discount, coupon_discount, shipping_amount, total_amount,
        payment_method, idempotency_key, notes)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
     RETURNING id, order_number`,
    [
      o.userId, o.name, o.email, o.phone,
      o.line1, o.line2, o.city, o.state, o.postal,
      o.subtotal, o.productDiscount, o.couponDiscount, o.shipping, o.total,
      o.paymentMethod, o.idempotencyKey, o.notes,
    ]
  );
  return rows[0];
};

export const insertItem = (i, client) =>
  client.query(
    `INSERT INTO order_items
       (order_id, product_id, variant_id, product_name, variant_label, sku, image_url,
        list_price, unit_price, quantity, line_total)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
    [
      i.orderId, i.productId, i.variantId, i.name, i.variantLabel, i.sku, i.imageUrl,
      i.listPrice, i.unitPrice, i.quantity, i.lineTotal,
    ]
  );

// The "AND stock_quantity >= qty" guard means this can never go negative.
// Zero rows updated = someone else got the stock first.
export const deductProductStock = async (id, qty, client) => {
  const { rowCount } = await client.query(
    'UPDATE products SET stock_quantity = stock_quantity - $2 WHERE id = $1 AND stock_quantity >= $2',
    [id, qty]
  );
  return rowCount === 1;
};

export const deductVariantStock = async (id, qty, client) => {
  const { rowCount } = await client.query(
    'UPDATE product_variants SET stock_quantity = stock_quantity - $2 WHERE id = $1 AND stock_quantity >= $2',
    [id, qty]
  );
  return rowCount === 1;
};

export const insertHistory = ({ orderId, fromStatus, toStatus, note, changedBy }, client) =>
  client.query(
    `INSERT INTO order_status_history (order_id, from_status, to_status, note, changed_by)
     VALUES ($1, $2, $3, $4, $5)`,
    [orderId, fromStatus, toStatus, note, changedBy]
  );

export const clearCartItems = (cartId, client) =>
  client.query('DELETE FROM cart_items WHERE cart_id = $1', [cartId]);

// ---------- Reads (always filtered by user_id, so users only see their own) ----------

const ORDER_COLUMNS = `id, order_number, order_status, payment_status, payment_method,
  customer_name, customer_email, customer_phone,
  shipping_line1, shipping_line2, shipping_city, shipping_state, shipping_postal, shipping_country,
  subtotal, product_discount, coupon_discount, shipping_amount, total_amount,
  notes, cancel_reason, placed_at, delivered_at, cancelled_at`;

export const findForUser = async (userId, orderNumber) => {
  const { rows } = await pool.query(
    `SELECT ${ORDER_COLUMNS} FROM orders WHERE user_id = $1 AND order_number = $2`,
    [userId, orderNumber]
  );
  return rows[0] ?? null;
};

export const getItems = async (orderId) => {
  const { rows } = await pool.query(
    `SELECT oi.id, oi.product_name, oi.variant_label, oi.image_url,
            oi.list_price, oi.unit_price, oi.quantity, oi.line_total,
            p.slug AS product_slug
       FROM order_items oi
       LEFT JOIN products p ON p.id = oi.product_id
      WHERE oi.order_id = $1
      ORDER BY oi.id`,
    [orderId]
  );
  return rows;
};

export const getHistory = async (orderId) => {
  const { rows } = await pool.query(
    `SELECT from_status, to_status, note, created_at
       FROM order_status_history WHERE order_id = $1
      ORDER BY created_at, id`,
    [orderId]
  );
  return rows;
};

export const listForUser = async (userId, { limit, offset }) => {
  const { rows } = await pool.query(
    `SELECT o.order_number, o.order_status, o.payment_status, o.payment_method,
            o.total_amount, o.placed_at,
            (SELECT COALESCE(SUM(quantity), 0) FROM order_items WHERE order_id = o.id) AS item_count,
            (SELECT product_name FROM order_items WHERE order_id = o.id ORDER BY id LIMIT 1) AS first_item_name,
            (SELECT image_url FROM order_items WHERE order_id = o.id ORDER BY id LIMIT 1) AS first_item_image,
            (SELECT COUNT(*) FROM order_items WHERE order_id = o.id) AS line_count
       FROM orders o
      WHERE o.user_id = $1
      ORDER BY o.placed_at DESC, o.id DESC
      LIMIT $2 OFFSET $3`,
    [userId, limit, offset]
  );
  const { rows: count } = await pool.query(
    'SELECT COUNT(*) AS count FROM orders WHERE user_id = $1',
    [userId]
  );
  return { rows, total: count[0].count };
};