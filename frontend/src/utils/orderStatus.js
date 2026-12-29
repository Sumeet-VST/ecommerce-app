// Full class names (not built from pieces) so Tailwind can find them.
export const ORDER_STATUS = {
  pending: ['Pending', 'bg-amber-100 text-amber-800'],
  confirmed: ['Confirmed', 'bg-blue-100 text-blue-800'],
  processing: ['Processing', 'bg-indigo-100 text-indigo-800'],
  shipped: ['Shipped', 'bg-purple-100 text-purple-800'],
  out_for_delivery: ['Out for Delivery', 'bg-cyan-100 text-cyan-800'],
  delivered: ['Delivered', 'bg-emerald-100 text-emerald-800'],
  cancelled: ['Cancelled', 'bg-red-100 text-red-700'],
};

export const PAYMENT_STATUS = {
  pending: ['Pending', 'bg-amber-100 text-amber-800'],
  paid: ['Paid', 'bg-emerald-100 text-emerald-800'],
  failed: ['Failed', 'bg-red-100 text-red-700'],
  refunded: ['Refunded', 'bg-slate-200 text-slate-700'],
};

export const orderStatusLabel = (status) => ORDER_STATUS[status]?.[0] ?? status;