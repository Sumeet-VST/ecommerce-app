import { z } from 'zod';
import { pool, withTransaction } from '../config/db.js';
import asyncHandler from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { getSetting } from '../models/settings.model.js';

const text = (max) => z.string().trim().max(max);

export const settingsSchema = z.object({
  storefront: z.object({
    hero_title: text(120).min(3, 'Title is too short'),
    hero_subtitle: text(200),
    about: text(3000),
    contact_email: text(255),
    contact_phone: text(20),
    contact_address: text(300),
  }),
  shipping: z.object({
    flat_fee: z.coerce.number().min(0).max(10000),
    free_shipping_threshold: z.coerce.number().min(0).max(1000000),
    cod_enabled: z.boolean(),
  }),
});

const DEFAULTS = {
  hero_title: 'Discover products you will love',
  hero_subtitle: 'Quality, style and great prices in one place.',
  about: '',
  contact_email: '',
  contact_phone: '',
  contact_address: '',
};

export const read = asyncHandler(async (req, res) => {
  const [storefront, shipping] = await Promise.all([getSetting('storefront'), getSetting('shipping')]);
  sendSuccess(
    res,
    {
      storefront: { ...DEFAULTS, ...storefront },
      shipping: { flat_fee: 49, free_shipping_threshold: 999, cod_enabled: true, ...shipping },
    },
    'Settings'
  );
});

export const save = asyncHandler(async (req, res) => {
  await withTransaction(async (client) => {
    for (const key of ['storefront', 'shipping']) {
      await client.query(
        `INSERT INTO website_settings (setting_key, setting_value) VALUES ($1, $2)
         ON CONFLICT (setting_key)
         DO UPDATE SET setting_value = website_settings.setting_value || EXCLUDED.setting_value`,
        [key, req.body[key]]
      );
    }
  });
  sendSuccess(res, null, 'Settings saved');
});