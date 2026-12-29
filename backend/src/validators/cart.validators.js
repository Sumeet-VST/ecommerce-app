import { z } from 'zod';

export const addCartItemSchema = z.object({
  product_id: z.coerce.number().int().positive(),
  variant_id: z.coerce.number().int().positive().nullish().transform((v) => v ?? null),
  quantity: z.coerce.number().int().min(1, 'Quantity must be at least 1').max(100).default(1),
});

export const updateCartItemSchema = z.object({
  quantity: z.coerce.number().int().min(1, 'Quantity must be at least 1').max(100),
});