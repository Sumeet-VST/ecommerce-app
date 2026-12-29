import { pool } from '../config/db.js';

// Reads one row of website_settings (JSONB). Stage 13 adds the admin editor.
export const getSetting = async (key) => {
  const { rows } = await pool.query(
    'SELECT setting_value FROM website_settings WHERE setting_key = $1',
    [key]
  );
  return rows[0]?.setting_value ?? null;
};