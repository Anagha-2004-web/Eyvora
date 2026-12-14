import { NavLink, Outlet, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useEyvi } from '../context/EyviContext';
import BackgroundDecor from './BackgroundDecor';
import EyviWidget from './eyvi/EyviWidget';

function initials(name) {
  return (name || '')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();
}

export default function Layout() {
  const { isAuthenticated, isAdmin, isDealer, user, logout } = useAuth();
  const { count } = useCart();
  const { support } = useEyvi();
  const cartLabel = count > 0
    ? `Cart, ${count} ${count === 1 ? 'item' : 'items'}`
    : 'Cart';

  return (
    <div className="app-shell">
      <BackgroundDecor />
      <div className="announcement">
        <div className="container announcement-inner">
          <span>Complimentary shipping on orders over ₹2,000</span>
          <span>Free 14-day returns</span>
          <span>Real-time virtual try-on</span>
        </div>
      </div>

      <header className="navbar">
        <div className="container nav-inner">
          <Link to="/" className="brand" aria-label="Eyvora home">
            <span className="brand-mark">E</span>
            <span className="brand-name">Eyvora</span>
          </Link>
          <nav className="nav-links">
            <NavLink to="/" end>Home</NavLink>
            <NavLink to="/products">Products</NavLink>
            <NavLink to="/about">About</NavLink>
            <NavLink to="/try-on">Virtual Try-On</NavLink>
            <NavLink to="/cart" className="cart-link" aria-label={cartLabel} title="Cart">
              <svg
                className="cart-icon"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                focusable="false"
              >
                <circle cx="9" cy="20" r="1.35" />
                <circle cx="18.5" cy="20" r="1.35" />
                <path d="M2.75 3.5h2.1l2.15 11.1a1.7 1.7 0 0 0 1.67 1.38h8.85a1.7 1.7 0 0 0 1.65-1.28L20.5 7.4H6.1" />
              </svg>
              {count > 0 && <span className="badge-count" aria-hidden="true">{count}</span>}
            </NavLink>
            {isAuthenticated && <NavLink to="/orders">Orders</NavLink>}
            {isAuthenticated && <NavLink to="/profile">Profile</NavLink>}
            {isAdmin && <NavLink to="/admin">Admin</NavLink>}
            {isDealer && <NavLink to="/dealer">Dealer</NavLink>}
          </nav>
          <div className="nav-actions">
            {isAuthenticated ? (
              <div className="nav-user">
                <span className="avatar" aria-hidden="true">{initials(user?.name) || 'E'}</span>
                <span className="nav-hello">Hi, {user?.name?.split(' ')[0] || 'there'}</span>
                <button className="btn btn-secondary btn-sm" onClick={logout}>Logout</button>
              </div>
            ) : (
              <>
                <NavLink to="/login" className="btn btn-secondary btn-sm">Login</NavLink>
                <NavLink to="/register" className="btn btn-primary btn-sm">Sign up</NavLink>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="main-content">
        <div className="container">
          <Outlet />
        </div>
      </main>

      <footer className="footer">
        <div className="container footer-grid">
          <div className="footer-brand">
            <Link to="/" className="brand" aria-label="Eyvora home">
              <span className="brand-mark">E</span>
              <span className="brand-name">Eyvora</span>
            </Link>
            <p>
              Premium eyewear with real-time virtual try-on. Find frames that fit your
              style — and your face.
            </p>
          </div>
          <div>
            <h4>Shop</h4>
            <div className="footer-links">
              <Link to="/products">All frames</Link>
              <Link to="/products?featured=true">Featured picks</Link>
              <Link to="/try-on">Virtual try-on</Link>
              <Link to="/cart">Your cart</Link>
            </div>
          </div>
          <div>
            <h4>Account</h4>
            <div className="footer-links">
              <Link to="/orders">Orders</Link>
              <Link to="/profile">Profile &amp; prescriptions</Link>
              <Link to="/login">Sign in</Link>
              <Link to="/register">Create account</Link>
            </div>
          </div>
          <div>
            <h4>Support</h4>
            <div className="footer-links">
              <span>{support?.email || 'hello@eyvora.local'}</span>
              <span>{support?.hours || 'Mon–Sat, 10am–7pm IST'}</span>
              <Link to="/about#contact">Contact &amp; FAQs</Link>
              <Link to="/about#style-finder">Personal styling</Link>
              <Link to="/admin/login">Staff login</Link>
              <Link to="/dealer/login">Dealer login</Link>
            </div>
          </div>
        </div>
        <div className="container footer-bottom">
          <span>© {new Date().getFullYear()} Eyvora Eyewear. All rights reserved.</span>
          <span>Secure checkout · Razorpay &amp; Cash on Delivery</span>
        </div>
      </footer>

      <EyviWidget />
    </div>
  );
}
