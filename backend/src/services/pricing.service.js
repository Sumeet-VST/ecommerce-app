import * as settingsModel from '../models/settings.model.js';

// Money is calculated in integer PAISE (1 rupee = 100 paise) so floating-point
// errors (0.1 + 0.2 = 0.30000000000000004) can never creep into totals.
export const toPaise = (rupees) => Math.round(Number(rupees) * 100);
export const fromPaise = (paise) => paise / 100;

export const getShippingSettings = async () => {
  const s = (await settingsModel.getSetting('shipping')) ?? {};
  const flat = Number(s.flat_fee);
  const threshold = s.free_shipping_threshold;
  return {
    flatFeePaise: toPaise(Number.isFinite(flat) ? flat : 49),
    thresholdPaise: threshold === null || threshold === undefined ? null : toPaise(threshold),
  };
};

/**
 * list = price before discount. unit = what the customer pays per unit.
 * A sale price only counts when it is genuinely lower than the list price.
 */
export const unitPricing = (listPrice, salePrice) => {
  const list = toPaise(listPrice);
  let unit = list;
  if (salePrice !== null && salePrice !== undefined) {
    const sale = toPaise(salePrice);
    if (sale >= 0 && sale < list) unit = sale;
  }
  return { list, unit };
};

/**
 * Same formula the `orders` table enforces:
 *   total = subtotal - product_discount - coupon_discount + shipping
 * Shipping is free once the amount AFTER product discounts reaches the
 * threshold. Stage 9 reuses this exact function for checkout.
 */
export const calculateTotals = (lines, shipping, couponDiscountPaise = 0) => {
  let subtotal = 0;
  let productDiscount = 0;
  for (const line of lines) {
    const { list, unit } = unitPricing(line.list_price, line.sale_price);
    subtotal += list * line.quantity;
    productDiscount += (list - unit) * line.quantity;
  }
  const merchandise = subtotal - productDiscount;
  const free = shipping.thresholdPaise !== null && merchandise >= shipping.thresholdPaise;
  const shippingPaise = lines.length === 0 || free ? 0 : shipping.flatFeePaise;
  const total = merchandise - couponDiscountPaise + shippingPaise;

  return {
    subtotal: fromPaise(subtotal),
    product_discount: fromPaise(productDiscount),
    coupon_discount: fromPaise(couponDiscountPaise),
    shipping: fromPaise(shippingPaise),
    total: fromPaise(total),
    free_shipping_threshold:
      shipping.thresholdPaise === null ? null : fromPaise(shipping.thresholdPaise),
    amount_to_free_shipping:
      shipping.thresholdPaise === null || lines.length === 0
        ? 0
        : fromPaise(Math.max(shipping.thresholdPaise - merchandise, 0)),
  };
};