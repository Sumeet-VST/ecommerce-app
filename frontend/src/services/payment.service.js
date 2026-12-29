import api from './api.js';

const unwrap = (res) => res.data.data;

export const startPayment = (n) => api.post(`/payments/${n}/start`).then(unwrap);
export const verifyPayment = (n, body) => api.post(`/payments/${n}/verify`, body).then(unwrap);
export const cancelPayment = (n) => api.post(`/payments/${n}/cancel`).then(unwrap);