import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import * as orderService from '../services/order.service.js';
import { idempotencyKeySchema } from '../validators/order.validators.js';
import { sendOrderEmail } from '../services/email.service.js';

export const placeOrder = asyncHandler(async (req, res) => {
  const key = idempotencyKeySchema.safeParse(req.get('Idempotency-Key'));
  if (!key.success) throw ApiError.badRequest('A valid Idempotency-Key header is required');

  const { order, replayed } = await orderService.placeOrder(req.user.id, req.body, key.data);
  if (!replayed && order.payment_method === 'cod') sendOrderEmail(order.order_number);
  res.set('Cache-Control', 'no-store');
  sendSuccess(
    res,
    order,
    replayed ? 'Order already placed' : 'Your order has been placed successfully!',
    replayed ? 200 : 201
  );
});

export const listOrders = asyncHandler(async (req, res) => {
  const { page, limit } = req.validatedQuery;
  const { rows, total } = await orderService.listOrders(req.user.id, { page, limit });
  res.set('Cache-Control', 'no-store');
  sendSuccess(res, rows, 'Orders', 200, { page, limit, total, totalPages: Math.ceil(total / limit) });
});

export const getOrder = asyncHandler(async (req, res) => {
  res.set('Cache-Control', 'no-store');
  sendSuccess(res, await orderService.getOrder(req.user.id, req.params.orderNumber), 'Order');
});