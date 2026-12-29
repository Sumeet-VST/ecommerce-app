import api from './api.js';

// Every cart endpoint returns the whole fresh cart: { items, summary }
const unwrap = (res) => res.data.data;

export const fetchCart = () => api.get('/cart').then(unwrap);

export const addCartItem = ({ productId, variantId = null, quantity = 1 }) =>
  api.post('/cart/items', { product_id: productId, variant_id: variantId, quantity }).then(unwrap);

export const updateCartItem = (itemId, quantity) =>
  api.patch(`/cart/items/${itemId}`, { quantity }).then(unwrap);

export const removeCartItem = (itemId) => api.delete(`/cart/items/${itemId}`).then(unwrap);

export const clearCart = () => api.delete('/cart').then(unwrap);