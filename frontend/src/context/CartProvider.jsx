import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { CartContext } from './CartContext.js';
import useAuth from '../hooks/useAuth.js';
import * as cartService from '../services/cart.service.js';
import { getErrorMessage } from '../utils/errors.js';

const EMPTY_CART = {
  items: [],
  summary: {
    item_count: 0, line_count: 0, subtotal: 0, product_discount: 0, coupon_discount: 0,
    shipping: 0, total: 0, free_shipping_threshold: null, amount_to_free_shipping: 0,
    can_checkout: false,
  },
};

export default function CartProvider({ children }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  // The cart is tagged with its owner. If the user logs out (or a different
  // user logs in), the old cart is never shown, even for a moment.
  const [cartState, setCartState] = useState({ ownerId: null, data: EMPTY_CART });
  const [loadedFor, setLoadedFor] = useState(null);
  const [pending, setPending] = useState(0); // number of requests in flight
  const [drawerRequested, setDrawerRequested] = useState(false);
  const version = useRef(0); // lets us ignore responses that arrive out of date

  const cart = cartState.ownerId === userId ? cartState.data : EMPTY_CART;
  const loading = userId !== null && loadedFor !== userId;
  const drawerOpen = drawerRequested && userId !== null;

  const refresh = useCallback(async () => {
    if (userId === null) return;
    const v = ++version.current;
    try {
      const data = await cartService.fetchCart();
      if (v === version.current) setCartState({ ownerId: userId, data });
    } catch (err) {
      console.error('Could not load the cart:', err.message);
    }
  }, [userId]);

  // Load the cart whenever a user logs in (including after a page refresh)
  useEffect(() => {
    refresh().finally(() => setLoadedFor(userId));
  }, [refresh, userId]);

  // Runs one cart request. On success the server's fresh cart replaces ours.
  const mutate = useCallback(
    async (action) => {
      const ownerId = userId;
      const v = ++version.current;
      setPending((n) => n + 1);
      try {
        const data = await action();
        if (v === version.current) setCartState({ ownerId, data });
        return true;
      } catch (err) {
        toast.error(getErrorMessage(err));
        if (err.response?.status === 409) refresh(); // stock changed: resync
        return false;
      } finally {
        setPending((n) => n - 1);
      }
    },
    [userId, refresh]
  );

  const addItem = useCallback(
    async ({ productId, variantId = null, quantity = 1 }) => {
      const ok = await mutate(() => cartService.addCartItem({ productId, variantId, quantity }));
      if (ok) setDrawerRequested(true);
      return ok;
    },
    [mutate]
  );
  const updateQuantity = useCallback(
    (itemId, quantity) => mutate(() => cartService.updateCartItem(itemId, quantity)),
    [mutate]
  );
  const removeItem = useCallback((itemId) => mutate(() => cartService.removeCartItem(itemId)), [mutate]);
  const clearCart = useCallback(() => mutate(() => cartService.clearCart()), [mutate]);
  const openDrawer = useCallback(() => setDrawerRequested(true), []);
  const closeDrawer = useCallback(() => setDrawerRequested(false), []);

  const value = useMemo(
    () => ({
      items: cart.items,
      summary: cart.summary,
      itemCount: cart.summary.item_count,
      loading,
      pending: pending > 0,
      drawerOpen,
      openDrawer,
      closeDrawer,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
      refresh,
    }),
    [cart, loading, pending, drawerOpen, openDrawer, closeDrawer, addItem, updateQuantity, removeItem, clearCart, refresh]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}