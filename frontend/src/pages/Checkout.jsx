import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Banknote, CreditCard, MapPin, ShoppingBag } from 'lucide-react';
import useAuth from '../hooks/useAuth.js';
import useCart from '../hooks/useCart.js';
import { fetchAddresses, placeOrder } from '../services/order.service.js';
import { getErrorMessage, getFieldErrors } from '../utils/errors.js';
import { formatPrice } from '../utils/format.js';
import { INDIAN_STATES } from '../utils/constants.js';
import Input from '../components/common/Input.jsx';
import Button from '../components/common/Button.jsx';
import PageLoader from '../components/common/PageLoader.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import CartSummary from '../components/cart/CartSummary.jsx';
import { Select, Textarea, Checkbox } from '../components/common/FormFields.jsx';
import payForOrder from '../utils/payForOrder.js';
import cleanField from '../utils/cleanField.js';

const ADDRESS_FIELDS = ['name', 'phone', 'line1', 'line2', 'city', 'state', 'postal_code'];

const validate = (f) => {
  const e = {};
  if (f.name.trim().length < 2) e.name = 'Name must be at least 2 characters';
  if (!/^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/.test(f.email.trim())) {
    e.email = 'Enter a valid email address';
  }
  if (!/^[0-9+\-\s]{7,20}$/.test(f.phone.trim())) e.phone = 'Enter a valid phone number';
  if (f.line1.trim().length < 3) e.line1 = 'Address is required';
  if (f.city.trim().length < 2) e.city = 'City is required';
  if (!f.state) e.state = 'Select your state';
  if (!/^[1-9][0-9]{5}$/.test(f.postal_code.trim())) e.postal_code = 'Enter a valid 6-digit PIN code';
  return e;
};

export default function Checkout() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { items, summary, loading, refresh } = useCart();

  const [form, setForm] = useState({
    name: user?.name ?? '',
    email: user?.email ?? '',
    phone: user?.phone ?? '',
    line1: '',
    line2: '',
    city: '',
    state: '',
    postal_code: '',
    notes: '',
  });
  const [paymentMethod, setPaymentMethod] = useState('cod');
  const [saveAddress, setSaveAddress] = useState(true);
  const [savedAddresses, setSavedAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState(null);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  // One key per checkout attempt. If the request is repeated (double click,
  // retry), the server sees the same key and returns the same order.
  const [idempotencyKey] = useState(() => crypto.randomUUID());

  const applyAddress = (a) => {
    setForm((f) => ({
      ...f,
      name: a.full_name,
      phone: a.phone,
      line1: a.line1,
      line2: a.line2 ?? '',
      city: a.city,
      state: a.state,
      postal_code: a.postal_code,
    }));
    setSelectedAddressId(a.id);
    setErrors({});
  };

  useEffect(() => {
    let active = true;
    fetchAddresses()
      .then((list) => {
        if (!active) return;
        setSavedAddresses(list);
        if (list[0]) applyAddress(list[0]); // the default address comes first
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: cleanField(name, value) }));
    setErrors((prev) => ({ ...prev, [name]: undefined }));
    if (ADDRESS_FIELDS.includes(name)) setSelectedAddressId(null); // edited = no longer the saved one
  };

  const useNewAddress = () => {
    setSelectedAddressId(null);
    setForm((f) => ({ ...f, line1: '', line2: '', city: '', state: '', postal_code: '' }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    const found = validate(form);
    if (Object.keys(found).length) {
      setErrors(found);
      return toast.error('Please fix the highlighted fields');
    }

    setSubmitting(true);
    try {
      const order = await placeOrder(
        {
          name: form.name.trim(),
          email: form.email.trim(),
          phone: form.phone.trim(),
          line1: form.line1.trim(),
          line2: form.line2.trim(),
          city: form.city.trim(),
          state: form.state,
          postal_code: form.postal_code.trim(),
          payment_method: paymentMethod,
          notes: form.notes.trim(),
          save_address: saveAddress && !selectedAddressId,
        },
        idempotencyKey
      );
      const online = order.payment_method === 'razorpay';
      const paid = online && (await payForOrder(order.order_number));
      const next = !online || paid ? 'order-success' : 'orders';
      navigate(`/${next}/${order.order_number}`, { replace: true });
      refresh(); // the server emptied the cart; reload our copy
    } catch (err) {
      setErrors(getFieldErrors(err));
      toast.error(getErrorMessage(err, 'Could not place the order'));
      // Stock or price changed? Show the up-to-date cart.
      if ([400, 409].includes(err.response?.status)) refresh();
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <PageLoader label="Preparing checkout..." />;

  if (items.length === 0) {
    return (
      <div className="container-page py-12">
        <EmptyState
          icon={ShoppingBag}
          title="Your cart is empty"
          text="Add something to your cart before checking out."
          action={<Link to="/shop"><Button>Start shopping</Button></Link>}
        />
      </div>
    );
  }

  if (!summary.can_checkout) {
    return (
      <div className="container-page py-12">
        <EmptyState
          title="Some items need your attention"
          text="An item in your cart is unavailable or low on stock. Please review your cart first."
          action={<Link to="/cart"><Button>Go to cart</Button></Link>}
        />
      </div>
    );
  }

  const card = 'space-y-4 rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-200';

  return (
    <form
      onSubmit={handleSubmit}
      onKeyDown={(e) => {
        // Pressing Enter in a text box must never place an order
        if (e.key === 'Enter' && e.target.tagName === 'INPUT') e.preventDefault();
      }}
      noValidate
      className="container-page py-8"
    >
      <h1 className="text-2xl font-bold text-slate-900">Checkout</h1>

      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_24rem]">
        <div className="space-y-6">
          <section className={card}>
            <h2 className="flex items-center gap-2 font-semibold text-slate-900">
              <MapPin className="h-5 w-5 text-brand-600" /> Shipping details
            </h2>

            {savedAddresses.length > 0 && (
              <div className="space-y-2">
                <p className="text-sm font-medium text-slate-700">Saved addresses</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {savedAddresses.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => applyAddress(a)}
                      aria-pressed={selectedAddressId === a.id}
                      className={`rounded-lg p-3 text-left text-sm ring-1 transition ${
                        selectedAddressId === a.id ? 'bg-brand-50 ring-brand-600' : 'bg-white ring-slate-300 hover:ring-brand-500'
                      }`}
                    >
                      <span className="font-semibold text-slate-900">{a.full_name}</span>
                      {a.is_default && <span className="ml-2 text-xs font-semibold text-brand-600">Default</span>}
                      <span className="mt-0.5 block text-slate-600">
                        {a.line1}, {a.city}, {a.state} {a.postal_code}
                      </span>
                    </button>
                  ))}
                </div>
                <button type="button" onClick={useNewAddress} className="text-sm font-medium text-brand-600 hover:underline">
                  Use a new address
                </button>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Full name" name="name" autoComplete="name" value={form.name} onChange={handleChange} error={errors.name} />
              <Input label="Phone" name="phone" type="tel" autoComplete="tel" value={form.phone} onChange={handleChange} error={errors.phone} />
            </div>
            <Input label="Email" name="email" type="email" autoComplete="email" value={form.email} onChange={handleChange} error={errors.email} hint="Order updates are sent here" />
            <Input label="Address" name="line1" autoComplete="address-line1" value={form.line1} onChange={handleChange} error={errors.line1} />
            <Input label="Apartment, landmark (optional)" name="line2" autoComplete="address-line2" value={form.line2} onChange={handleChange} error={errors.line2} />
            <div className="grid gap-4 sm:grid-cols-3">
              <Input label="City" name="city" autoComplete="address-level2" value={form.city} onChange={handleChange} error={errors.city} />
              <Select label="State" name="state" value={form.state} onChange={handleChange} error={errors.state}>
                <option value="">Select state</option>
                {INDIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
              </Select>
              <Input label="PIN code" name="postal_code" inputMode="numeric" maxLength={6} autoComplete="postal-code" value={form.postal_code} onChange={handleChange} error={errors.postal_code} />
            </div>

            {!selectedAddressId && (
              <Checkbox label="Save this address for next time" checked={saveAddress} onChange={(e) => setSaveAddress(e.target.checked)} />
            )}
            <Textarea label="Order notes (optional)" name="notes" rows={2} value={form.notes} onChange={handleChange} error={errors.notes} />
          </section>

          <section className={card}>
            <h2 className="font-semibold text-slate-900">Payment method</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setPaymentMethod('cod')}
                aria-pressed={paymentMethod === 'cod'}
                className={`flex items-start gap-3 rounded-lg p-4 text-left ring-1 transition ${
                  paymentMethod === 'cod' ? 'bg-brand-50 ring-2 ring-brand-600' : 'ring-slate-300 hover:ring-brand-500'
                }`}
              >
                <Banknote className="mt-0.5 h-5 w-5 text-brand-600" />
                <span>
                  <span className="block font-semibold text-slate-900">Cash on Delivery</span>
                  <span className="text-sm text-slate-600">Pay in cash when your order arrives</span>
                </span>
              </button>

              <div aria-disabled="true" className="flex items-start gap-3 rounded-lg bg-slate-50 p-4 opacity-60 ring-1 ring-slate-200">
                <button
  type="button"
  onClick={() => setPaymentMethod('razorpay')}
  aria-pressed={paymentMethod === 'razorpay'}
  className={`flex items-start gap-3 rounded-lg p-4 text-left ring-1 transition ${
    paymentMethod === 'razorpay' ? 'bg-brand-50 ring-2 ring-brand-600' : 'ring-slate-300 hover:ring-brand-500'
  }`}
>
  <CreditCard className="mt-0.5 h-5 w-5 text-brand-600" />
  <span>
    <span className="block font-semibold text-slate-900">UPI / Online payment</span>
    <span className="text-sm text-slate-600">Pay securely with Razorpay</span>
  </span>
</button>
              </div>
            </div>
          </section>
        </div>

        <aside className="h-fit space-y-4 rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-200 lg:sticky lg:top-24">
          <h2 className="font-semibold text-slate-900">Order summary</h2>
          <ul className="divide-y divide-slate-100 text-sm">
            {items.map((item) => (
              <li key={item.id} className="flex justify-between gap-3 py-2">
                <span className="min-w-0 text-slate-700">
                  <span className="line-clamp-1 font-medium text-slate-900">{item.name}</span>
                  {item.variant_label && <span className="block text-xs text-slate-500">{item.variant_label}</span>}
                  <span className="text-xs text-slate-500">Qty {item.quantity}</span>
                </span>
                <span className="shrink-0 font-medium text-slate-900">{formatPrice(item.line_total)}</span>
              </li>
            ))}
          </ul>
          <CartSummary summary={summary} />
          <Button type="submit" size="lg" className="w-full" loading={submitting}>
            Place order - {formatPrice(summary.total)}
          </Button>
          <p className="text-xs text-slate-500">
            The final amount is confirmed by our server when you place the order.
            <Link to="/cart" className="ml-1 font-medium text-brand-600 hover:underline">Edit cart</Link>
          </p>
        </aside>
      </div>
    </form>
  );
}