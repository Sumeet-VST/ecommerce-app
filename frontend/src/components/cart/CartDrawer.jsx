import { useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ShoppingBag, X } from 'lucide-react';
import useCart from '../../hooks/useCart.js';
import CartLine from './CartLine.jsx';
import CartSummary from './CartSummary.jsx';
import Button from '../common/Button.jsx';

export default function CartDrawer() {
  const { drawerOpen, closeDrawer, items, summary, loading } = useCart();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  // Close when the page changes
  useEffect(() => {
    closeDrawer();
  }, [pathname, closeDrawer]);

  // Esc closes it, and the page behind stops scrolling while it is open
  useEffect(() => {
    if (!drawerOpen) return undefined;
    const onKey = (e) => e.key === 'Escape' && closeDrawer();
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [drawerOpen, closeDrawer]);

  const goCheckout = () => {
    closeDrawer();
    navigate('/checkout');
  };

  return (
    <AnimatePresence>
      {drawerOpen && (
        <div className="fixed inset-0 z-50">
          <motion.div
            className="absolute inset-0 bg-slate-900/50"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeDrawer}
          />
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label="Shopping cart"
            className="absolute right-0 top-0 flex h-full w-full max-w-md flex-col bg-white shadow-2xl"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'tween', duration: 0.25 }}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h2 className="text-lg font-bold text-slate-900">Your cart ({summary.item_count})</h2>
              <button onClick={closeDrawer} aria-label="Close cart" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>

            {loading ? (
              <p className="flex-1 p-6 text-sm text-slate-500">Loading your cart...</p>
            ) : items.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
                <ShoppingBag className="h-12 w-12 text-slate-300" aria-hidden="true" />
                <p className="font-semibold text-slate-900">Your cart is empty</p>
                <Link to="/shop" onClick={closeDrawer} className="text-sm font-semibold text-brand-600 hover:underline">
                  Continue shopping
                </Link>
              </div>
            ) : (
              <>
                <ul className="flex-1 divide-y divide-slate-100 overflow-y-auto px-5">
                  <AnimatePresence initial={false}>
                    {items.map((item) => (
                      <CartLine key={item.id} item={item} compact onNavigate={closeDrawer} />
                    ))}
                  </AnimatePresence>
                </ul>
                <div className="space-y-4 border-t border-slate-200 bg-slate-50 px-5 py-4">
                  <CartSummary summary={summary} />
                  {!summary.can_checkout && (
                    <p className="text-xs font-medium text-amber-700">Resolve the highlighted items to continue.</p>
                  )}
                  <div className="grid grid-cols-2 gap-3">
                    <Button variant="secondary" onClick={() => { closeDrawer(); navigate('/cart'); }}>View cart</Button>
                    <Button onClick={goCheckout} disabled={!summary.can_checkout}>Checkout</Button>
                  </div>
                </div>
              </>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}