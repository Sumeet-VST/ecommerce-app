import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { Check, ChevronRight, ImageOff, Minus, Plus, ShoppingCart } from 'lucide-react';
import { fetchProduct, fetchRelated } from '../services/catalog.service.js';
import { discountPercent, formatPrice } from '../utils/format.js';
import useAuth from '../hooks/useAuth.js';
import useCart from '../hooks/useCart.js';
import PageLoader from '../components/common/PageLoader.jsx';
import ProductCard from '../components/product/ProductCard.jsx';
import NotFound from './NotFound.jsx';

const stockLabel = (stock) => {
  if (stock <= 0) return { text: 'Out of stock', cls: 'text-red-600' };
  if (stock <= 10) return { text: `Only ${stock} left`, cls: 'text-amber-600' };
  return { text: 'In stock', cls: 'text-emerald-600' };
};

export default function ProductDetails() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated } = useAuth();
  const { addItem, pending } = useCart();

  const [state, setState] = useState({ loading: true, product: null, notFound: false });
  const [related, setRelated] = useState([]);
  const [active, setActive] = useState(0);
  const [variantId, setVariantId] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    let current = true;
    setState({ loading: true, product: null, notFound: false });
    setActive(0);
    setQuantity(1);
    window.scrollTo({ top: 0 });

    fetchProduct(slug)
      .then((product) => {
        if (!current) return;
        // Preselect the first option that is in stock
        const firstAvailable = product.variants?.find((v) => v.stock_quantity > 0);
        setVariantId(firstAvailable?.id ?? null);
        setState({ loading: false, product, notFound: false });
      })
      .catch((err) => {
        if (!current) return;
        if (err.response?.status === 404) {
          setState({ loading: false, product: null, notFound: true });
        } else {
          console.error('Product load failed:', err);
          setState({ loading: false, product: null, notFound: false, failed: true });
        }
      });
    fetchRelated(slug)
      .then((items) => current && setRelated(items))
      .catch((err) => {
        if (!current) return;
        console.error('Related products load failed:', err);
        setRelated([]);
      });

    return () => {
      current = false;
    };
  }, [slug]);

  // The "Added" tick disappears after 1.5 seconds
  useEffect(() => {
    if (!added) return undefined;
    const timer = setTimeout(() => setAdded(false), 1500);
    return () => clearTimeout(timer);
  }, [added]);

  if (state.loading) return <PageLoader />;
  if (state.notFound) return <NotFound />;
  if (!state.product) {
    return (
      <div className="container-page py-16 text-center">
        <h1 className="text-xl font-bold text-slate-900">Could not load this product</h1>
        <p className="mt-2 text-slate-600">Please refresh the page or try again in a moment.</p>
      </div>
    );
  }

  const p = state.product;
  const variant = p.variants?.find((v) => v.id === variantId) ?? null;

  // Display values come from the chosen option when there is one
  const listPrice = variant ? variant.list_price : p.price;
  const finalPrice = variant ? variant.effective_price : p.effective_price;
  const hasDiscount = finalPrice < listPrice;
  const off = discountPercent(listPrice, hasDiscount ? finalPrice : null);
  const stock = variant ? variant.stock_quantity : p.stock;
  const stockInfo = stockLabel(stock);
  const maxQty = Math.max(1, Math.min(stock, 100));
  const qty = Math.min(Math.max(1, quantity), maxQty);
  const specs = Object.entries(p.specifications ?? {});

  const handleAdd = async () => {
    if (!isAuthenticated) {
      toast('Please log in to add items to your cart');
      return navigate('/login', { state: { from: location } });
    }
    if (p.has_variants && !variant) return toast.error('Please choose an option');
    const ok = await addItem({ productId: p.id, variantId: variant?.id ?? null, quantity: qty });
    if (ok) setAdded(true);
  };

  return (
    <div className="container-page py-8">
      <nav className="flex items-center gap-1 text-sm text-slate-500" aria-label="Breadcrumb">
        <Link to="/shop" className="hover:text-slate-900">Shop</Link>
        <ChevronRight className="h-4 w-4" />
        <Link to={`/shop?category=${p.category_slug}`} className="hover:text-slate-900">{p.category_name}</Link>
        <ChevronRight className="h-4 w-4" />
        <span className="truncate text-slate-900">{p.name}</span>
      </nav>

      <div className="mt-6 grid gap-8 lg:grid-cols-2">
        <div>
          <div className="aspect-square overflow-hidden rounded-2xl bg-slate-100 ring-1 ring-slate-200">
            {p.images[active] ? (
              <img src={p.images[active].image_url} alt={p.images[active].alt_text || p.name} className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full items-center justify-center text-slate-400"><ImageOff className="h-12 w-12" /></div>
            )}
          </div>
          {p.images.length > 1 && (
            <div className="mt-3 flex gap-2 overflow-x-auto">
              {p.images.map((img, i) => (
                <button
                  key={img.id}
                  onClick={() => setActive(i)}
                  aria-label={`Show image ${i + 1}`}
                  className={`h-16 w-16 shrink-0 overflow-hidden rounded-lg ring-2 ${i === active ? 'ring-brand-600' : 'ring-transparent hover:ring-slate-300'}`}
                >
                  <img src={img.image_url} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          <p className="text-sm font-medium uppercase tracking-wide text-brand-600">{p.category_name}</p>
          <h1 className="mt-1 text-3xl font-bold text-slate-900">{p.name}</h1>
          {p.short_description && <p className="mt-2 text-slate-600">{p.short_description}</p>}

          <div className="mt-5 flex flex-wrap items-baseline gap-3">
            <span className="text-3xl font-extrabold text-slate-900">{formatPrice(finalPrice)}</span>
            {hasDiscount && (
              <>
                <span className="text-lg text-slate-400 line-through">{formatPrice(listPrice)}</span>
                <span className="rounded-md bg-red-100 px-2 py-0.5 text-sm font-bold text-red-700">{off}% off</span>
              </>
            )}
          </div>
          <p className={`mt-3 text-sm font-semibold ${stockInfo.cls}`}>{stockInfo.text}</p>

          {p.has_variants && (
            <fieldset className="mt-6">
              <legend className="text-sm font-semibold text-slate-900">Choose an option</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {p.variants.map((v) => {
                  const out = v.stock_quantity <= 0;
                  const selected = v.id === variantId;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      disabled={out}
                      aria-pressed={selected}
                      onClick={() => setVariantId(v.id)}
                      className={`rounded-lg px-4 py-2 text-sm font-medium ring-1 transition ${
                        selected ? 'bg-brand-600 text-white ring-brand-600'
                          : out ? 'cursor-not-allowed bg-slate-50 text-slate-300 line-through ring-slate-200'
                          : 'bg-white text-slate-700 ring-slate-300 hover:ring-brand-500'
                      }`}
                    >
                      {v.label}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-4">
            <div className="inline-flex items-center rounded-lg ring-1 ring-slate-300">
              <button type="button" onClick={() => setQuantity(qty - 1)} disabled={qty <= 1} aria-label="Decrease quantity" className="p-3 text-slate-600 hover:bg-slate-100 disabled:opacity-40">
                <Minus className="h-4 w-4" />
              </button>
              <span className="min-w-10 text-center font-semibold" aria-live="polite">{qty}</span>
              <button type="button" onClick={() => setQuantity(qty + 1)} disabled={qty >= maxQty || stock <= 0} aria-label="Increase quantity" className="p-3 text-slate-600 hover:bg-slate-100 disabled:opacity-40">
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={handleAdd}
              disabled={stock <= 0 || pending}
              className={`inline-flex min-w-48 items-center justify-center gap-2 rounded-lg px-6 py-3 font-semibold text-white transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${added ? 'bg-emerald-600' : 'bg-brand-600 hover:bg-brand-700'}`}
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={added ? 'added' : 'add'}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.15 }}
                  className="inline-flex items-center gap-2"
                >
                  {added ? <><Check className="h-5 w-5" /> Added</> : <><ShoppingCart className="h-5 w-5" /> {stock <= 0 ? 'Out of stock' : 'Add to cart'}</>}
                </motion.span>
              </AnimatePresence>
            </motion.button>
          </div>

          {p.description && (
            <div className="mt-8">
              <h2 className="text-lg font-semibold text-slate-900">Description</h2>
              <p className="mt-2 whitespace-pre-line text-slate-600">{p.description}</p>
            </div>
          )}

          {specs.length > 0 && (
            <div className="mt-8">
              <h2 className="text-lg font-semibold text-slate-900">Specifications</h2>
              <dl className="mt-2 divide-y divide-slate-200 rounded-xl bg-white ring-1 ring-slate-200">
                {specs.map(([key, value]) => (
                  <div key={key} className="flex justify-between gap-4 px-4 py-2.5 text-sm">
                    <dt className="text-slate-500">{key}</dt>
                    <dd className="text-right font-medium text-slate-900">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-16">
          <h2 className="text-xl font-bold text-slate-900">You may also like</h2>
          <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-4">
            {related.map((r) => <ProductCard key={r.id} product={r} />)}
          </div>
        </section>
      )}
    </div>
  );
}