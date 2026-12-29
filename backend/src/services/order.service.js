import { withTransaction } from '../config/db.js';
import ApiError from '../utils/ApiError.js';
import * as cartModel from '../models/cart.model.js';
import * as orderModel from '../models/order.model.js';
import * as addressModel from '../models/address.model.js';
import * as settingsModel from '../models/settings.model.js';
import { lineIssue } from './cart.service.js';
import { calculateTotals, getShippingSettings, unitPricing, fromPaise } from './pricing.service.js';
import { razorpay } from '../config/razorpay.js';

const issueMessage = (l, issue) => {
  const label = l.variant_label ? `${l.name} (${l.variant_label})` : l.name;
  switch (issue) {
    case 'INSUFFICIENT_STOCK':
      return `Only ${l.stock} of "${label}" left in stock. Please reduce the quantity.`;
    case 'OUT_OF_STOCK':
      return `"${label}" is out of stock.`;
    case 'CHOOSE_OPTION':
      return `"${label}" needs an option selected. Please remove it and choose one.`;
    default:
      return `"${label}" is no longer available.`;
  }
};

// A 409 with this code tells the frontend to reload the cart.
const cartChanged = (message) => new ApiError(409, message, null, 'CART_CHANGED');

export const getOrder = async (userId, orderNumber) => {
  const order = await orderModel.findForUser(userId, orderNumber);
  if (!order) throw ApiError.notFound('Order not found');
  const [items, history] = await Promise.all([
    orderModel.getItems(order.id),
    orderModel.getHistory(order.id),
  ]);
  const { id, ...publicOrder } = order; // the internal id is never exposed
  return { ...publicOrder, items, history };
};

export const listOrders = async (userId, { page, limit }) =>
  orderModel.listForUser(userId, { limit, offset: (page - 1) * limit });

export const listAddresses = (userId) => addressModel.listForUser(userId);

/**
 * Places an order from the user's server-side cart. NOTHING about prices,
 * totals or stock comes from the request: it all comes from the database,
 * read again inside the transaction after the rows are locked.
 */
export const placeOrder = async (userId, input, idempotencyKey) => {
 const method = input.payment_method;
  if (method === 'razorpay' && !razorpay.enabled) {
    throw ApiError.badRequest('Online payment is not available right now. Please choose Cash on Delivery.');
  }
  const shippingSetting = (await settingsModel.getSetting('shipping')) ?? {};
  if (method === 'cod' && shippingSetting.cod_enabled === false) {
    throw ApiError.badRequest('Cash on Delivery is currently unavailable');
  }
  const shippingRules = await getShippingSettings();

  let result;
  try {
    result = await withTransaction(async (client) => {
      // 1. Lock the cart: this user's checkouts now run one at a time.
      const cartId = await orderModel.lockCart(userId, client);
      if (!cartId) throw ApiError.badRequest('Your cart is empty');

      // 2. Same key already used? Return that order instead of creating another.
      const duplicate = await orderModel.findNumberByKey(userId, idempotencyKey, client);
      if (duplicate) return { orderNumber: duplicate, replayed: true };

      // 3. Lock the product and variant rows being bought (sorted = no deadlocks).
      const preview = await cartModel.listLines(cartId, client);
      if (preview.length === 0) throw ApiError.badRequest('Your cart is empty');
      const byNumber = (a, b) => a - b;
      const productIds = [...new Set(preview.map((l) => l.product_id))].sort(byNumber);
      const variantIds = [
        ...new Set(preview.filter((l) => l.variant_id !== null).map((l) => l.variant_id)),
      ].sort(byNumber);
      await orderModel.lockProducts(productIds, client);
      await orderModel.lockVariants(variantIds, client);

      // 4. Read the lines AGAIN. Now that we hold the locks, this is the
      //    latest committed price and stock, and nobody can change them
      //    until we commit.
      const lines = await cartModel.listLines(cartId, client);
      if (lines.length === 0) throw ApiError.badRequest('Your cart is empty');
      for (const l of lines) {
        const issue = lineIssue(l);
        if (issue) throw cartChanged(issueMessage(l, issue));
      }

      // 5. Totals, from database prices only.
      const totals = calculateTotals(
        lines.map((l) => ({ list_price: l.list_price, sale_price: l.sale_price, quantity: l.quantity })),
        shippingRules
      );

      // 6. The order row.
      const created = await orderModel.insertOrder(
        {
          userId,
          name: input.name,
          email: input.email,
          phone: input.phone,
          line1: input.line1,
          line2: input.line2,
          city: input.city,
          state: input.state,
          postal: input.postal_code,
          subtotal: totals.subtotal,
          productDiscount: totals.product_discount,
          couponDiscount: totals.coupon_discount,
          shipping: totals.shipping,
          total: totals.total,
          paymentMethod: method,
          idempotencyKey,
          notes: input.notes,
        },
        client
      );

      // 7. Order lines (price snapshots) + stock deduction.
      for (const l of lines) {
        const { list, unit } = unitPricing(l.list_price, l.sale_price);
        await orderModel.insertItem(
          {
            orderId: created.id,
            productId: l.product_id,
            variantId: l.variant_id,
            name: l.name,
            variantLabel: l.variant_label,
            sku: l.sku,
            imageUrl: l.image_url,
            listPrice: fromPaise(list),
            unitPrice: fromPaise(unit),
            quantity: l.quantity,
            lineTotal: fromPaise(unit * l.quantity),
          },
          client
        );

        const deducted =
          l.variant_id !== null
            ? await orderModel.deductVariantStock(l.variant_id, l.quantity, client)
            : await orderModel.deductProductStock(l.product_id, l.quantity, client);
        if (!deducted) throw cartChanged(`"${l.name}" just went out of stock. Please review your cart.`);
      }

      // 8. History + empty the cart. All of it commits together, or none of it does.
      await orderModel.insertHistory(
        { orderId: created.id, fromStatus: null, toStatus: 'pending', note: 'Order placed', changedBy: userId },
        client
      );
      await orderModel.clearCartItems(cartId, client);

      return { orderNumber: created.order_number, replayed: false };
    });
  } catch (err) {
    // Safety net: if two identical requests somehow raced past the checks,
    // the database unique constraint stops the second one. Return the first.
    if (err.code === '23505' && err.constraint === 'uq_orders_user_idempotency') {
      const existing = await orderModel.findNumberByKey(userId, idempotencyKey);
      if (existing) result = { orderNumber: existing, replayed: true };
      else throw err;
    } else {
      throw err;
    }
  }

  // After the commit. Failures here must never undo or duplicate the order.
  if (input.save_address && !result.replayed) {
    try {
      await addressModel.createIfNew(userId, input);
    } catch (err) {
      console.error('Could not save address:', err.message);
    }
  }
  // Stage 11 adds the "order placed" email here, in the same best-effort style.

  return { order: await getOrder(userId, result.orderNumber), replayed: result.replayed };
};