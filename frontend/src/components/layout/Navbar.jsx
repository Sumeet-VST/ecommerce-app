import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Menu, X, ShoppingCart, User, LogOut, LayoutDashboard, Store, Package } from 'lucide-react';
import toast from 'react-hot-toast';
import useAuth from '../../hooks/useAuth.js';
import useCart from '../../hooks/useCart.js';

const links = [
  { to: '/', label: 'Home', end: true },
  { to: '/shop', label: 'Shop' },
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Contact' },
  { to: '/categories', label: 'Categories' },
];

const desktopLink = ({ isActive }) =>
  `text-sm font-medium transition-colors ${
    isActive ? 'text-brand-600' : 'text-slate-600 hover:text-slate-900'
  }`;

const actionLink =
  'inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100';

const mobileLink =
  'rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100';

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const { itemCount, openDrawer } = useCart();

  const closeMenu = () => setOpen(false);

  const handleLogout = async () => {
    closeMenu();
    await logout();
    toast.success('You have been logged out');
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/80 backdrop-blur">
      <div className="container-page flex h-16 items-center justify-between">
        <Link to="/" className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
          <Store className="h-6 w-6 text-brand-600" aria-hidden="true" />
          ShopEase
        </Link>

        <nav className="hidden items-center gap-8 md:flex" aria-label="Main">
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end} className={desktopLink}>
              {l.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => (user ? openDrawer() : navigate('/cart'))}
            aria-label={`Shopping cart, ${itemCount} item(s)`}
            className="relative rounded-lg p-2 text-slate-600 hover:bg-slate-100"
          >
            <ShoppingCart className="h-5 w-5" />
            {itemCount > 0 && (
              <motion.span
                key={itemCount} /* new key = the badge "pops" whenever the count changes */
                initial={{ scale: 0.4 }}
                animate={{ scale: 1 }}
                className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-600 px-1 text-[11px] font-bold text-white"
              >
                {itemCount > 99 ? '99+' : itemCount}
              </motion.span>
            )}
          </button>

          <div className="hidden items-center gap-2 md:flex">
            {user ? (
              <>
                {isAdmin && (
                  <Link to="/admin" className={actionLink}>
                    <LayoutDashboard className="h-4 w-4" /> Admin
                  </Link>
                )}
                <Link to="/orders" className={actionLink}>
                  <Package className="h-4 w-4" /> Orders
                </Link>
                <Link to="/addresses" className={actionLink}>Addresses</Link>
                <Link to="/profile" className={actionLink}>
                  <User className="h-4 w-4" /> {user.name.split(' ')[0]}
                </Link>
                <button type="button" onClick={handleLogout} className={actionLink}>
                  <LogOut className="h-4 w-4" /> Logout
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
                >
                  Sign up
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden"
            onClick={() => setOpen((o) => !o)}
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden border-t border-slate-200 bg-white md:hidden"
          >
            <nav className="container-page flex flex-col gap-1 py-3" aria-label="Mobile">
              {links.map((l) => (
                <NavLink key={l.to} to={l.to} end={l.end} onClick={closeMenu} className={mobileLink}>
                  {l.label}
                </NavLink>
              ))}
              <hr className="my-2 border-slate-200" />
              {user ? (
                <>
                  {isAdmin && (
                    <Link to="/admin" onClick={closeMenu} className={mobileLink}>
                      Admin dashboard
                    </Link>
                  )}
                  <Link to="/orders" onClick={closeMenu} className={mobileLink}>
                    My orders
                  </Link>
                  <Link to="/addresses" onClick={closeMenu} className={mobileLink}>My addresses</Link>
                  <Link to="/profile" onClick={closeMenu} className={mobileLink}>
                    My profile
                  </Link>
                  <button type="button" onClick={handleLogout} className={`${mobileLink} text-left`}>
                    Logout
                  </button>
                </>
              ) : (
                <>
                  <Link to="/login" onClick={closeMenu} className={mobileLink}>
                    Login
                  </Link>
                  <Link to="/register" onClick={closeMenu} className="rounded-lg bg-brand-600 px-3 py-2.5 text-center text-sm font-semibold text-white">
                    Sign up
                  </Link>
                </>
              )}
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}