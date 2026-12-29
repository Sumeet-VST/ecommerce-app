import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { AlertCircle, ImageOff, Minus, Plus, Trash2 } from 'lucide-react';
import useCart from '../../hooks/useCart.js';
import { formatPrice } from '../../utils/format.js';

const ISSUES = {
  UNAVAILABLE: 'No longer available. Remove it to continue.',
  CHOOSE_OPTION: 'This product now has options. Remove it and choose one.',
  OUT_OF_STOCK: 'Out of stock. Remove it to continue.',
};

export default function CartLine({ item, compact = false, onNavigate }) {
  const { updateQuantity, removeItem, pending } = useCart();
  const hardIssue = item.issue && item.issue !== 'INSUFFICIENT_STOCK';
  const maxQty = Math.min(item.stock, 100);
  const size = compact ? 'h-16 w-16' : 'h-24 w-24';

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: 30 }}
      transition={{ duration: 0.2 }}
      className="flex gap-3 py-4"
    >
      <Link to={`/product/${item.slug}`} onClick={onNavigate} className={`${size} shrink-0 overflow-hidden rounded-lg bg-slate-100`}>
        {item.image_url ? (
          <img src={item.image_url} alt={item.name} className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full items-center justify-center text-slate-400"><ImageOff className="h-5 w-5" /></div>
        )}
      </Link>

      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <Link to={`/product/${item.slug}`} onClick={onNavigate} className="line-clamp-2 text-sm font-semibold text-slate-900 hover:text-brand-600">
              {item.name}
            </Link>
            {item.variant_label && <p className="text-xs text-slate-500">{item.variant_label}</p>}
          </div>
          <button
            onClick={() => removeItem(item.id)}
            disabled={pending}
            aria-label={`Remove ${item.name}`}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-1 flex items-baseline gap-2 text-sm">
          <span className="font-semibold text-slate-900">{formatPrice(item.unit_price)}</span>
          {item.unit_price < item.list_price && (
            <span className="text-xs text-slate-400 line-through">{formatPrice(item.list_price)}</span>
          )}
        </p>

        {hardIssue ? (
          <p className="mt-2 flex items-start gap-1.5 text-xs font-medium text-red-600">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {ISSUES[item.issue]}
          </p>
        ) : (
          <>
            <div className="mt-2 flex items-center justify-between">
              <div className="inline-flex items-center rounded-lg ring-1 ring-slate-300">
                <button
                  onClick={() => updateQuantity(item.id, item.quantity - 1)}
                  disabled={pending || item.quantity <= 1}
                  aria-label="Decrease quantity"
                  className="p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="min-w-8 text-center text-sm font-medium" aria-live="polite">{item.quantity}</span>
                <button
                  onClick={() => updateQuantity(item.id, item.quantity + 1)}
                  disabled={pending || item.quantity >= maxQty}
                  aria-label="Increase quantity"
                  className="p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
              <span className="text-sm font-bold text-slate-900">{formatPrice(item.line_total)}</span>
            </div>
            {item.issue === 'INSUFFICIENT_STOCK' && (
              <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs font-medium text-amber-700">
                <AlertCircle className="h-3.5 w-3.5" /> Only {item.stock} left.
                <button onClick={() => updateQuantity(item.id, item.stock)} disabled={pending} className="underline hover:no-underline">
                  Reduce to {item.stock}
                </button>
              </p>
            )}
          </>
        )}
      </div>
    </motion.li>
  );
}