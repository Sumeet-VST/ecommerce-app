import asyncHandler from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { parseId } from '../utils/parseId.js';
import * as cartService from '../services/cart.service.js';

// Always identify the cart owner from req.user (set by the auth middleware),
// never from anything the client sends.
const respond = (res, cart, message) => {
  res.set('Cache-Control', 'no-store'); // private data, never cache
  return sendSuccess(res, cart, message);
};

export const getCart = asyncHandler(async (req, res) => {
  respond(res, await cartService.getCart(req.user.id), 'Cart');
});

export const addItem = asyncHandler(async (req, res) => {
  respond(res, await cartService.addItem(req.user.id, req.body), 'Item added to cart');
});

export const updateItem = asyncHandler(async (req, res) => {
  const cart = await cartService.updateItem(req.user.id, parseId(req.params.itemId, 'item id'), req.body.quantity);
  respond(res, cart, 'Cart updated');
});

export const removeItem = asyncHandler(async (req, res) => {
  const cart = await cartService.removeItem(req.user.id, parseId(req.params.itemId, 'item id'));
  respond(res, cart, 'Item removed');
});

export const clear = asyncHandler(async (req, res) => {
  respond(res, await cartService.clear(req.user.id), 'Cart cleared');
});