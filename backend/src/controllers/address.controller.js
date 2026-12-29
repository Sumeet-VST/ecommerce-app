import asyncHandler from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import * as orderService from '../services/order.service.js';

export const list = asyncHandler(async (req, res) => {
  res.set('Cache-Control', 'no-store');
  sendSuccess(res, await orderService.listAddresses(req.user.id), 'Addresses');
});