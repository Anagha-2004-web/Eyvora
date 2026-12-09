import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getErrorMessage } from '../api/client';

/**
 * Dedicated sign-in for dealer shops.
 *
 * Customers keep using /login. The role is checked before redirecting so a
 * customer account can never drift into the dealer inventory.
 */
export default function DealerLogin() {
  const { login, logout, isDealer, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const requested = location.state?.from?.pathname;
  const target = requested && requested.startsWith('/dealer') ? requested : '/dealer';

  const [form, setForm] = useState({ identifier: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (isDealer) return <Navigate to={target} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.identifier || !form.password) {
      setError('Enter the dealer email and password.');
      return;
    }
    setLoading(true);
    try {
      const data = await login(form);
      const role = String(data?.user?.role || '').toLowerCase();
      if (role !== 'dealer' && role !== 'seller') {
        await logout();
        setError('That account is not a dealer shop. Use the store login instead.');
        return;
      }
      navigate(target, { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, 'Sign in failed. Check the dealer credentials.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: 460, margin: '0 auto' }}>
      <div className="card">
        <div className="card-body">
          <div className="pill accent" style={{ marginBottom: '.75rem' }}>Dealer portal</div>
          <h1 style={{ marginTop: 0 }}>Shop sign in</h1>
          <p className="muted">Manage your frames, stock and customer shipments.</p>

          {isAuthenticated && !isDealer && (
            <div className="alert info" style={{ marginBottom: '1rem' }}>
              You are signed in as <strong>{user?.email || user?.name}</strong>.
              Sign out first, then use a dealer shop account.
              <div style={{ marginTop: '.6rem' }}>
                <button type="button" className="btn btn-secondary btn-sm" onClick={logout}>Sign out</button>
              </div>
            </div>
          )}

          {error && <div className="alert error" style={{ marginBottom: '1rem' }}>{error}</div>}

          <form onSubmit={submit} className="form-grid">
            <div className="field">
              <label htmlFor="dealer-identifier">Shop email</label>
              <input
                id="dealer-identifier"
                className="input"
                value={form.identifier}
                onChange={(e) => setForm({ ...form, identifier: e.target.value })}
                autoComplete="username"
                placeholder="dealer1@eyvora.local"
              />
            </div>
            <div className="field">
              <label htmlFor="dealer-password">Password</label>
              <input
                id="dealer-password"
                type="password"
                className="input"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                autoComplete="current-password"
              />
            </div>
            <button className="btn btn-primary" type="submit" disabled={loading}>
              {loading ? 'Signing in...' : 'Sign in to shop'}
            </button>
          </form>

          <div className="alert info" style={{ marginTop: '1rem', fontSize: '.9rem' }}>
            <strong>Demo shops</strong>
            <div>dealer1@eyvora.local · Sharma Opticals, Bengaluru</div>
            <div>dealer2@eyvora.local · Lens Loft, Mumbai</div>
            <div>dealer3@eyvora.local · Vision Point, New Delhi</div>
            <div>Password for all: <code>Dealer12345</code></div>
          </div>

          <p className="muted" style={{ marginTop: '1rem' }}>
            Customer? <Link to="/login">Store login</Link> · <Link to="/">Back to store</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
