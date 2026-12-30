import { z } from 'zod';

const optionalText = (max) =>
  z.string().trim().max(max).nullish().transform((v) => v || null);

// The shipping fields are top-level (not nested) so field errors map directly
// onto the form inputs.
export const placeOrderSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().trim().toLowerCase().email('Enter a valid email address').max(255),
  phone: z.string().trim().regex(/^\d{10}$/, 'Phone must be exactly 10 digits'),
  line1: z.string().trim().min(3, 'Address is required').max(255),
  line2: optionalText(255),
   city: z.string().trim().min(2, 'City is required').max(100).regex(/^\P{Nd}+$/u, 'City cannot contain numbers'),
  state: z.string().trim().min(2, 'State is required').max(100).regex(/^\P{Nd}+$/u, 'State cannot contain numbers'),
  postal_code: z.string().trim().regex(/^[1-9][0-9]{5}$/, 'Enter a valid 6-digit PIN code'),
  payment_method: z.enum(['cod', 'razorpay']),
  notes: optionalText(500),
  save_address: z.boolean().default(false),
});

export const orderListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(10000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

// The client generates this (a UUID) once per checkout attempt.
export const idempotencyKeySchema = z.string().regex(/^[A-Za-z0-9_-]{16,64}$/);