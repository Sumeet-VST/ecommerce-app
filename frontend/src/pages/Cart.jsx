import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { ShoppingBag } from 'lucide-react';
import useCart from '../hooks/useCart.js';
import CartLine from '../components/cart/CartLine.jsx';
import CartSummary from '../components/cart/CartSummary.jsx';
import Button from '../components/common/Button.jsx';
import ConfirmDialog from '../components/common/ConfirmDialog.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import PageLoader from '../components/common/PageLoader.jsx';

export default function Cart() {
  const { items, summary, loading, pending, clearCart } = useCart();
  const navigate = useNavigate();
  const [confirmClear, setConfirmClear] = useState(false);

  if (loading) return <PageLoader label="Loading your cart..." />;

  if (items.length === 0) {
    return (
      <div className="container-page py-12">
        <EmptyState
          icon={ShoppingBag}
          title="Your cart is empty"
          text="Looks like you have not added anything yet."
          action={<Link to="/shop"><Button>Start shopping</Button></Link>}
        />
      </div>
    );
  }

  return (
    <div className="container-page py-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-900">Shopping cart ({summary.item_count})</h1>
        <button onClick={() => setConfirmClear(true)} className="text-sm font-medium text-red-600 hover:underline">
          Clear cart
        </button>
      </div>

      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_22rem]">
        <ul className="divide-y divide-slate-100 rounded-xl bg-white px-5 shadow-sm ring-1 ring-slate-200">
          <AnimatePresence initial={false}>
            {items.map((item) => <CartLine key={item.id} item={item} />)}
          </AnimatePresence>
        </ul>

        <aside className="h-fit space-y-4 rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-200 lg:sticky lg:top-24">
          <h2 className="font-semibold text-slate-900">Order summary</h2>
          <CartSummary summary={summary} />
          {!summary.can_checkout && (
            <p className="text-xs font-medium text-amber-700">Resolve the highlighted items to continue.</p>
          )}
          <Button className="w-full" size="lg" disabled={!summary.can_checkout || pending} onClick={() => navigate('/checkout')}>
            Proceed to checkout
          </Button>
          <Link to="/shop" className="block text-center text-sm font-medium text-brand-600 hover:underline">
            Continue shopping
          </Link>
        </aside>
      </div>

      <ConfirmDialog
        open={confirmClear}
        title="Clear your cart?"
        message="All items will be removed from your cart."
        confirmText="Clear cart"
        loading={pending}
        onConfirm={async () => { await clearCart(); setConfirmClear(false); }}
        onCancel={() => setConfirmClear(false)}
      />
    </div>
  );
}