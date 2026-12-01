import { NavLink, Outlet, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';

export default function Layout() {
  const { isAuthenticated, isAdmin, user, logout } = useAuth();
  const { count } = useCart();

  return (
    <div className="app-shell">
      <header className="navbar">
        <div className="container nav-inner">
          <Link to="/" className="brand" aria-label="Eyvora home">
            <span className="brand-mark">E</span>
            <span>Eyvora</span>
          </Link>
          <nav className="nav-links">
            <NavLink to="/" end>Home</NavLink>
            <NavLink to="/products">Products</NavLink>
            <NavLink to="/try-on">Virtual Try-On</NavLink>
            <NavLink to="/cart">Cart {count > 0 && <span className="badge-count">{count}</span>}</NavLink>
            {isAuthenticated && <NavLink to="/orders">Orders</NavLink>}
            {isAuthenticated && <NavLink to="/profile">Profile</NavLink>}
            {isAdmin && <NavLink to="/admin">Admin</NavLink>}
          </nav>
          <div className="nav-actions">
            {isAuthenticated ? (
              <>
                <span className="muted" style={{ fontSize: '.9rem' }}>Hi, {user?.name?.split(' ')[0] || 'there'}</span>
                <button className="btn btn-secondary btn-sm" onClick={logout}>Logout</button>
              </>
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
        <div className="container footer-inner">
          <span>© {new Date().getFullYear()} Eyvora Eyewear</span>
          <span>Premium eyewear with virtual try-on</span>
          <Link to="/admin/login" style={{ fontSize: '.85rem' }}>Staff login</Link>
        </div>
      </footer>
    </div>
  );
}
