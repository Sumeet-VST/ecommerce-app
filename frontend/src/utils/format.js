const inr = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export const formatPrice = (value) => inr.format(Number(value) || 0);

export const discountPercent = (price, salePrice) =>
  salePrice != null && price > 0 ? Math.round((1 - salePrice / price) * 100) : 0;

export const formatDateTime = (value) =>
  new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });

export const paymentMethodLabel = (method) =>
  method === 'cod' ? 'Cash on Delivery' : method === 'razorpay' ? 'Online payment (UPI / Card)' : method;