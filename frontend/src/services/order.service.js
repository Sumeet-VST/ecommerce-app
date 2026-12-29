import api from './api.js';

const unwrap = (res) => res.data.data;

export const fetchAddresses = () => api.get('/addresses').then(unwrap);

// The Idempotency-Key makes retrying this call safe: the server returns the
// same order instead of creating a second one.
export const placeOrder = (payload, idempotencyKey) =>
  api.post('/orders', payload, { headers: { 'Idempotency-Key': idempotencyKey } }).then(unwrap);

export const fetchOrders = (params) =>
  api.get('/orders', { params }).then((res) => ({ orders: res.data.data, meta: res.data.meta }));

export const fetchOrder = (orderNumber) => api.get(`/orders/${orderNumber}`).then(unwrap);