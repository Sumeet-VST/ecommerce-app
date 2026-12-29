import { pool } from '../config/db.js';

export const listForUser = async (userId) => {
  const { rows } = await pool.query(
    `SELECT id, full_name, phone, line1, line2, city, state, postal_code, country, is_default
       FROM addresses WHERE user_id = $1
      ORDER BY is_default DESC, id DESC`,
    [userId]
  );
  return rows;
};

// Saves an address unless the user already has one with the same street line
// and PIN code. The user's first address becomes the default.
export const createIfNew = async (userId, a) => {
  const { rows } = await pool.query(
    `INSERT INTO addresses
       (user_id, full_name, phone, line1, line2, city, state, postal_code, is_default)
     SELECT $1::int, $2::text, $3::text, $4::text, $5::text, $6::text, $7::text, $8::text,
            NOT EXISTS (SELECT 1 FROM addresses WHERE user_id = $1::int)
      WHERE NOT EXISTS (
        SELECT 1 FROM addresses
         WHERE user_id = $1::int AND LOWER(line1) = LOWER($4::text) AND postal_code = $8::text)
     RETURNING id`,
    [userId, a.name, a.phone, a.line1, a.line2, a.city, a.state, a.postal_code]
  );
  return rows[0] ?? null;
};