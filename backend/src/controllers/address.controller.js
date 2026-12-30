import { z } from 'zod';
import { withTransaction } from '../config/db.js';
import asyncHandler from '../utils/asyncHandler.js';
import ApiError from '../utils/ApiError.js';
import { sendSuccess } from '../utils/apiResponse.js';
import * as orderService from '../services/order.service.js';

export const list = asyncHandler(async (req, res) => {
  res.set('Cache-Control', 'no-store');
  sendSuccess(res, await orderService.listAddresses(req.user.id), 'Addresses');
});

export const addressSchema = z.object({
  full_name: z.string().trim().min(2).max(100),
  phone: z.string().trim().regex(/^\d{10}$/, 'Phone must be exactly 10 digits'),
  line1: z.string().trim().min(3).max(255),
  line2: z.string().trim().max(255).optional().default(''),
  city: z.string().trim().min(2).max(100).regex(/^\P{Nd}+$/u, 'City cannot contain numbers'),
  state: z.string().trim().min(2).max(100).regex(/^\P{Nd}+$/u, 'State cannot contain numbers'),
  postal_code: z.string().trim().regex(/^[1-9]\d{5}$/, 'Enter a valid 6-digit PIN code'),
});

const values = (b) => [b.full_name, b.phone, b.line1, b.line2 || null, b.city, b.state, b.postal_code];

// Locks the user so two requests can't both set a default address.
const forUser = (userId, work) =>
  withTransaction(async (client) => {
    await client.query('SELECT id FROM users WHERE id = $1 FOR UPDATE', [userId]);
    return work(client);
  });

export const create = asyncHandler(async (req, res) => {
  await forUser(req.user.id, (c) =>
    c.query(
      `INSERT INTO addresses (user_id, full_name, phone, line1, line2, city, state, postal_code, is_default)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8, NOT EXISTS (SELECT 1 FROM addresses WHERE user_id = $1))`,
      [req.user.id, ...values(req.body)]
    )
  );
  sendSuccess(res, null, 'Address saved');
});

export const update = asyncHandler(async (req, res) => {
  const { rowCount } = await forUser(req.user.id, (c) =>
    c.query(
      `UPDATE addresses SET full_name=$3, phone=$4, line1=$5, line2=$6, city=$7, state=$8,
              postal_code=$9, updated_at=NOW() WHERE id=$1 AND user_id=$2`,
      [Number(req.params.id) || 0, req.user.id, ...values(req.body)]
    )
  );
  if (!rowCount) throw ApiError.notFound('Address not found');
  sendSuccess(res, null, 'Address updated');
});

export const makeDefault = asyncHandler(async (req, res) => {
  const id = Number(req.params.id) || 0;
  await forUser(req.user.id, async (c) => {
    const found = await c.query('SELECT 1 FROM addresses WHERE id=$1 AND user_id=$2', [id, req.user.id]);
    if (!found.rowCount) throw ApiError.notFound('Address not found');
    await c.query('UPDATE addresses SET is_default=FALSE WHERE user_id=$1 AND is_default', [req.user.id]);
    await c.query('UPDATE addresses SET is_default=TRUE WHERE id=$1', [id]);
  });
  sendSuccess(res, null, 'Default address updated');
});

export const remove = asyncHandler(async (req, res) => {
  await forUser(req.user.id, async (c) => {
    const { rows } = await c.query(
      'DELETE FROM addresses WHERE id=$1 AND user_id=$2 RETURNING is_default',
      [Number(req.params.id) || 0, req.user.id]
    );
    if (!rows[0]) throw ApiError.notFound('Address not found');
    if (rows[0].is_default) {
      await c.query(
        `UPDATE addresses SET is_default=TRUE
          WHERE id = (SELECT id FROM addresses WHERE user_id=$1 ORDER BY id DESC LIMIT 1)`,
        [req.user.id]
      );
    }
  });
  sendSuccess(res, null, 'Address deleted');
});