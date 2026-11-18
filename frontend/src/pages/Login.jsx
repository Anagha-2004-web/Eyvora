import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getErrorMessage } from '../api/client';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || '/';
  const [form, setForm] = useState({ identifier: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.identifier || !form.password) { setError('Please enter your email/phone and password.'); return; }
    setLoading(true);
    try {
      await login(form);
      navigate(from, { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, 'Login failed. Check your credentials.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: 440, margin: '0 auto' }}>
      <div className="card"><div className="card-body">
        <h1 style={{ marginTop: 0 }}>Welcome back</h1>
        <p className="muted">Sign in with your email or phone number.</p>
        {error && <div className="alert error" style={{ marginBottom: '1rem' }}>{error}</div>}
        <form onSubmit={submit} className="form-grid">
          <div className="field">
            <label htmlFor="identifier">Email or phone</label>
            <input id="identifier" className="input" value={form.identifier} onChange={(e) => setForm({ ...form, identifier: e.target.value })} autoComplete="username" />
          </div>
          <div className="field">
            <label htmlFor="password">Password</label>
            <input id="password" type="password" className="input" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} autoComplete="current-password" />
          </div>
          <button className="btn btn-primary" type="submit" disabled={loading}>{loading ? 'Signing in...' : 'Sign in'}</button>
        </form>
        <p className="muted" style={{ marginTop: '1rem' }}>New to Eyvora? <Link to="/register">Create an account</Link></p>
      </div></div>
    </div>
  );
}
