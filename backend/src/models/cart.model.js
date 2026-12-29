import { pool } from '../config/db.js';

const exec = (client) => client ?? pool;

const IMAGE_SQL = `(SELECT i.image_url FROM product_images i
                     WHERE i.product_id = p.id
                     ORDER BY i.is_primary DESC, i.sort_order, i.id LIMIT 1)`;

// One cart per user (carts.user_id is UNIQUE). The upsert is safe even if two
// requests arrive at the same moment.
export const getOrCreateCartId = async (userId, client) => {
  const { rows } = await exec(client).query(
    `INSERT INTO carts (user_id) VALUES ($1)
     ON CONFLICT (user_id) DO UPDATE SET updated_at = NOW()
     RETURNING id`,
    [userId]
  );
  return rows[0].id;
};

// Everything needed to price and validate each line, using LIVE product data.
// Variant price rules: a variant's own price wins; otherwise it inherits the
// product's. A variant inherits the product sale price only when it also
// inherits the product price.
export const listLines = async (cartId, client) => {
  const { rows } = await exec(client).query(
    `SELECT ci.id, ci.product_id, ci.variant_id, ci.quantity,
            p.name, p.slug, p.has_variants,
            p.is_active AS product_active, c.is_active AS category_active,
            v.label AS variant_label, v.is_active AS variant_active,
            COALESCE(v.sku, p.sku) AS sku,
            COALESCE(v.price, p.price) AS list_price,
            COALESCE(v.sale_price, CASE WHEN v.price IS NULL THEN p.sale_price END) AS sale_price,
            CASE WHEN ci.variant_id IS NULL THEN p.stock_quantity ELSE v.stock_quantity END AS stock,
            ${IMAGE_SQL} AS image_url
       FROM cart_items ci
       JOIN products p ON p.id = ci.product_id
       JOIN categories c ON c.id = p.category_id
       LEFT JOIN product_variants v ON v.id = ci.variant_id
      WHERE ci.cart_id = $1
      ORDER BY ci.created_at, ci.id`,
    [cartId]
  );
  return rows;
};

// What can be bought right now (and how many)?
export const findPurchasable = async (productId, variantId, client) => {
  const { rows } = await exec(client).query(
    `SELECT p.is_active, c.is_active AS category_active, p.has_variants,
            p.stock_quantity,
            v.id AS variant_id, v.is_active AS variant_active,
            v.stock_quantity AS variant_stock
       FROM products p
       JOIN categories c ON c.id = p.category_id
       LEFT JOIN product_variants v ON v.id = $2::int AND v.product_id = p.id
      WHERE p.id = $1`,
    [productId, variantId]
  );
  return rows[0] ?? null;
};

export const findLine = async (cartId, productId, variantId, client) => {
  const { rows } = await exec(client).query(
    `SELECT id, quantity FROM cart_items
      WHERE cart_id = $1 AND product_id = $2
        AND variant_id IS NOT DISTINCT FROM $3::int`,
    [cartId, productId, variantId]
  );
  return rows[0] ?? null;
};

export const upsertLine = ({ cartId, productId, variantId, quantity }, client) =>
  exec(client).query(
    `INSERT INTO cart_items (cart_id, product_id, variant_id, quantity)
     VALUES ($1, $2, $3::int, $4)
     ON CONFLICT (cart_id, product_id, (COALESCE(variant_id, 0)))
     DO UPDATE SET quantity = EXCLUDED.quantity`,
    [cartId, productId, variantId, quantity]
  );

// Joining carts and filtering by user_id means a user can only ever touch their
// OWN items. Without it, changing the id in the URL would edit someone else's
// cart (an "IDOR" vulnerability).
export const findItemForUser = async (userId, itemId, client) => {
  const { rows } = await exec(client).query(
    `SELECT ci.id, ci.product_id, ci.variant_id
       FROM cart_items ci JOIN carts c ON c.id = ci.cart_id
      WHERE ci.id = $1 AND c.user_id = $2`,
    [itemId, userId]
  );
  return rows[0] ?? null;
};

export const setQuantity = (itemId, quantity, client) =>
  exec(client).query('UPDATE cart_items SET quantity = $2 WHERE id = $1', [itemId, quantity]);

export const deleteItemForUser = async (userId, itemId, client) => {
  const { rowCount } = await exec(client).query(
    `DELETE FROM cart_items AS ci USING carts AS c
      WHERE ci.id = $1 AND ci.cart_id = c.id AND c.user_id = $2`,
    [itemId, userId]
  );
  return rowCount > 0;
};

export const clearForUser = (userId, client) =>
  exec(client).query(
    'DELETE FROM cart_items WHERE cart_id IN (SELECT id FROM carts WHERE user_id = $1)',
    [userId]
  );