import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getErrorMessage } from '../api/client';

/**
 * Dedicated sign-in for the admin console.
 *
 * Customers keep using /login. This page exists so the admin area has its own
 * entry point, and so a normal customer account cannot drift into the console:
 * the role is checked before the redirect, otherwise the session is dropped.
 */
export default function AdminLogin() {
  const { login, logout, isAdmin, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const requested = location.state?.from?.pathname;
  const target = requested && requested.startsWith('/admin') ? requested : '/admin';

  const [form, setForm] = useState({ identifier: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Already signed in as an administrator? Nothing to do here.
  if (isAdmin) return <Navigate to={target} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.identifier || !form.password) {
      setError('Enter the administrator email and password.');
      return;
    }
    setLoading(true);
    try {
      const data = await login(form);
      const role = String(data?.user?.role || '').toLowerCase();
      if (role !== 'admin' && role !== 'super_admin') {
        await logout();
        setError('That account is not an administrator. Use the store login instead.');
        return;
      }
      navigate(target, { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, 'Sign in failed. Check the administrator credentials.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: 460, margin: '0 auto' }}>
      <div className="card">
        <div className="card-body">
          <div className="pill" style={{ marginBottom: '.75rem' }}>Staff only</div>
          <h1 style={{ marginTop: 0 }}>Admin sign in</h1>
          <p className="muted">Manage orders, products, categories and users.</p>

          {isAuthenticated && !isAdmin && (
            <div className="alert info" style={{ marginBottom: '1rem' }}>
              You are signed in as <strong>{user?.email || user?.name}</strong> (customer).
              Sign out first, then use an administrator account.
              <div style={{ marginTop: '.6rem' }}>
                <button type="button" className="btn btn-secondary btn-sm" onClick={logout}>Sign out</button>
              </div>
            </div>
          )}

          {error && <div className="alert error" style={{ marginBottom: '1rem' }}>{error}</div>}

          <form onSubmit={submit} className="form-grid">
            <div className="field">
              <label htmlFor="admin-identifier">Admin email</label>
              <input
                id="admin-identifier"
                className="input"
                value={form.identifier}
                onChange={(e) => setForm({ ...form, identifier: e.target.value })}
                autoComplete="username"
              />
            </div>
            <div className="field">
              <label htmlFor="admin-password">Password</label>
              <input
                id="admin-password"
                type="password"
                className="input"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                autoComplete="current-password"
              />
            </div>
            <button className="btn btn-primary" type="submit" disabled={loading}>
              {loading ? 'Signing in...' : 'Sign in to admin'}
            </button>
          </form>

          <p className="muted" style={{ marginTop: '1rem' }}>
            Not staff? <Link to="/login">Customer login</Link> · <Link to="/">Back to store</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
