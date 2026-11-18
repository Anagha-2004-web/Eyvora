import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getErrorMessage } from '../api/client';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', phoneNumber: '', email: '', password: '', confirmPassword: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.name || !form.phoneNumber || !form.email || !form.password) { setError('Please fill in all required fields.'); return; }
    if (form.password.length < 8) { setError('Password must be at least 8 characters.'); return; }
    if (form.password !== form.confirmPassword) { setError('Passwords do not match.'); return; }
    setLoading(true);
    try {
      await register(form);
      navigate('/', { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, 'Registration failed. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: 520, margin: '0 auto' }}>
      <div className="card"><div className="card-body">
        <h1 style={{ marginTop: 0 }}>Create your account</h1>
        <p className="muted">Join Eyvora to shop and try on eyewear virtually.</p>
        {error && <div className="alert error" style={{ marginBottom: '1rem' }}>{error}</div>}
        <form onSubmit={submit} className="form-grid">
          <div className="form-grid cols-2">
            <div className="field"><label htmlFor="name">Full name</label><input id="name" className="input" value={form.name} onChange={set('name')} /></div>
            <div className="field"><label htmlFor="phone">Phone number</label><input id="phone" className="input" value={form.phoneNumber} onChange={set('phoneNumber')} /></div>
          </div>
          <div className="field"><label htmlFor="email">Email</label><input id="email" type="email" className="input" value={form.email} onChange={set('email')} autoComplete="email" /></div>
          <div className="form-grid cols-2">
            <div className="field"><label htmlFor="password">Password</label><input id="password" type="password" className="input" value={form.password} onChange={set('password')} autoComplete="new-password" /><span className="form-hint">Min 8 characters, include a letter and a number.</span></div>
            <div className="field"><label htmlFor="confirm">Confirm password</label><input id="confirm" type="password" className="input" value={form.confirmPassword} onChange={set('confirmPassword')} autoComplete="new-password" /></div>
          </div>
          <button className="btn btn-primary" type="submit" disabled={loading}>{loading ? 'Creating account...' : 'Create account'}</button>
        </form>
        <p className="muted" style={{ marginTop: '1rem' }}>Already have an account? <Link to="/login">Sign in</Link></p>
      </div></div>
    </div>
  );
}
