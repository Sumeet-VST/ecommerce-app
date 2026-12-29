import ApiError from '../utils/ApiError.js';
import * as cartModel from '../models/cart.model.js';
import { calculateTotals, getShippingSettings, unitPricing, fromPaise } from './pricing.service.js';

const MAX_PER_LINE = 100;

// Why a line cannot be bought right now (null = fine)
export const lineIssue = (l) => {
  if (!l.product_active || !l.category_active) return 'UNAVAILABLE';
  if (l.has_variants && l.variant_id === null) return 'CHOOSE_OPTION';
  if (l.variant_id !== null && !l.variant_active) return 'UNAVAILABLE';
  if (l.stock <= 0) return 'OUT_OF_STOCK';
  if (l.quantity > l.stock) return 'INSUFFICIENT_STOCK';
  return null;
};

const buildCart = async (userId) => {
  const cartId = await cartModel.getOrCreateCartId(userId);
  const [rows, shipping] = await Promise.all([
    cartModel.listLines(cartId),
    getShippingSettings(),
  ]);

  const items = rows.map((r) => {
    const { list, unit } = unitPricing(r.list_price, r.sale_price);
    return {
      id: r.id,
      product_id: r.product_id,
      variant_id: r.variant_id,
      name: r.name,
      slug: r.slug,
      variant_label: r.variant_label,
      image_url: r.image_url,
      list_price: fromPaise(list),
      unit_price: fromPaise(unit),
      quantity: r.quantity,
      line_total: fromPaise(unit * r.quantity),
      stock: Math.max(r.stock ?? 0, 0),
      issue: lineIssue(r),
      _sale_price: r.sale_price,
      _list_price: r.list_price,
    };
  });

  // Only lines without problems count toward the totals. Checkout stays blocked
  // until the customer fixes the flagged ones.
  const valid = items.filter((i) => !i.issue);
  const totals = calculateTotals(
    valid.map((i) => ({ list_price: i._list_price, sale_price: i._sale_price, quantity: i.quantity })),
    shipping
  );

  return {
    items: items.map(({ _sale_price, _list_price, ...rest }) => rest),
    summary: {
      item_count: items.reduce((sum, i) => sum + i.quantity, 0),
      line_count: items.length,
      ...totals,
      can_checkout: items.length > 0 && valid.length === items.length,
    },
  };
};

const assertQuantity = (desired, stock, alreadyInCart = 0) => {
  if (stock <= 0) throw ApiError.conflict('This item is out of stock');
  if (desired > MAX_PER_LINE) throw ApiError.badRequest(`You can buy at most ${MAX_PER_LINE} of an item`);
  if (desired > stock) {
    throw ApiError.conflict(
      alreadyInCart > 0
        ? `Only ${stock} available (you already have ${alreadyInCart} in your cart)`
        : `Only ${stock} available`
    );
  }
};

export const getCart = (userId) => buildCart(userId);

export const addItem = async (userId, { product_id, variant_id, quantity }) => {
  const target = await cartModel.findPurchasable(product_id, variant_id);
  if (!target || !target.is_active || !target.category_active) {
    throw ApiError.notFound('Product not found');
  }

  if (target.has_variants) {
    if (variant_id === null) throw ApiError.badRequest('Please choose an option');
    if (target.variant_id === null || !target.variant_active) {
      throw ApiError.badRequest('The selected option is not available');
    }
  } else if (variant_id !== null) {
    throw ApiError.badRequest('This product has no options');
  }

  const stock = variant_id !== null ? target.variant_stock : target.stock_quantity;
  const cartId = await cartModel.getOrCreateCartId(userId);
  const existing = await cartModel.findLine(cartId, product_id, variant_id);
  const inCart = existing?.quantity ?? 0;

  assertQuantity(inCart + quantity, stock, inCart);
  await cartModel.upsertLine({ cartId, productId: product_id, variantId: variant_id, quantity: inCart + quantity });
  return buildCart(userId);
};

export const updateItem = async (userId, itemId, quantity) => {
  const item = await cartModel.findItemForUser(userId, itemId);
  if (!item) throw ApiError.notFound('Cart item not found');

  const target = await cartModel.findPurchasable(item.product_id, item.variant_id);
  const unavailable =
    !target || !target.is_active || !target.category_active ||
    (item.variant_id !== null && !target.variant_active);
  if (unavailable) throw ApiError.conflict('This item is no longer available. Please remove it.');

  const stock = item.variant_id !== null ? target.variant_stock : target.stock_quantity;
  assertQuantity(quantity, stock);
  await cartModel.setQuantity(itemId, quantity);
  return buildCart(userId);
};

export const removeItem = async (userId, itemId) => {
  if (!(await cartModel.deleteItemForUser(userId, itemId))) {
    throw ApiError.notFound('Cart item not found');
  }
  return buildCart(userId);
};

export const clear = async (userId) => {
  await cartModel.clearForUser(userId);
  return buildCart(userId);
};