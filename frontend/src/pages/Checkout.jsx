import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { getErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { formatCurrency } from '../utils/format';

export default function Checkout() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { cart, refresh } = useCart();
  const [paymentConfig, setPaymentConfig] = useState({ razorpayEnabled: false, codEnabled: true });
  const [form, setForm] = useState({
    fullName: user?.name || '',
    phone: user?.phoneNumber || '',
    addressLine1: '',
    addressLine2: '',
    city: '',
    state: '',
    pincode: '',
    paymentMethod: 'cod',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => {
    api.get('/api/payments/config').then(({ data }) => {
      setPaymentConfig(data || { razorpayEnabled: false, codEnabled: true });
      if (!data?.razorpayEnabled) setForm((f) => ({ ...f, paymentMethod: 'cod' }));
    }).catch(() => {});
  }, []);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const validate = () => {
    const req = ['fullName', 'phone', 'addressLine1', 'city', 'state', 'pincode'];
    for (const k of req) if (!String(form[k] || '').trim()) return 'Please fill in all required shipping fields.';
    if (!/^\d{4,10}$/.test(form.pincode.replace(/\s/g, ''))) return 'Please enter a valid PIN code.';
    return null;
  };

  const placeCod = async (payload) => {
    const { data } = await api.post('/api/orders', payload);
    await refresh();
    return data;
  };

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    const v = validate();
    if (v) { setError(v); return; }
    if (!cart?.checkoutReady) { setError(cart?.checkoutMessage || 'Your cart is not ready for checkout.'); return; }

    const shipping = {
      fullName: form.fullName.trim(),
      phone: form.phone.trim(),
      addressLine1: form.addressLine1.trim(),
      addressLine2: form.addressLine2.trim() || null,
      city: form.city.trim(),
      state: form.state.trim(),
      pincode: form.pincode.trim(),
    };

    setLoading(true);
    try {
      if (form.paymentMethod === 'razorpay') {
        if (!paymentConfig.razorpayEnabled) { setError('Online payment is not available right now. Please choose Cash on Delivery.'); return; }
        sessionStorage.setItem('eyvora_pending_checkout', JSON.stringify({ shipping, paymentMethod: 'razorpay' }));
        navigate('/payment');
        return;
      }
      const order = await placeCod({ paymentMethod: 'cod', shipping });
      sessionStorage.removeItem('eyvora_pending_checkout');
      navigate('/orders', { state: { placedOrderId: order?.orderId, message: 'Order placed successfully with Cash on Delivery.' } });
    } catch (err) {
      setError(getErrorMessage(err, 'Could not place order. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  const items = cart?.items || [];

  return (
    <div>
      <div className="page-header"><h1>Checkout</h1></div>
      {error && <div className="alert error" style={{ marginBottom: '1rem' }}>{error}</div>}
      <form onSubmit={submit} className="split">
        <div className="card"><div className="card-body form-grid">
          <h3 style={{ margin: 0 }}>Shipping details</h3>
          <div className="form-grid cols-2">
            <div className="field"><label>Full name *</label><input className="input" value={form.fullName} onChange={set('fullName')} /></div>
            <div className="field"><label>Phone *</label><input className="input" value={form.phone} onChange={set('phone')} /></div>
          </div>
          <div className="field"><label>Address line 1 *</label><input className="input" value={form.addressLine1} onChange={set('addressLine1')} /></div>
          <div className="field"><label>Address line 2</label><input className="input" value={form.addressLine2} onChange={set('addressLine2')} /></div>
          <div className="form-grid cols-2">
            <div className="field"><label>City *</label><input className="input" value={form.city} onChange={set('city')} /></div>
            <div className="field"><label>State *</label><input className="input" value={form.state} onChange={set('state')} /></div>
          </div>
          <div className="field" style={{ maxWidth: 220 }}><label>PIN code *</label><input className="input" value={form.pincode} onChange={set('pincode')} /></div>

          <h3 style={{ margin: '.5rem 0 0' }}>Payment method</h3>
          <label className="card" style={{ padding: '.75rem 1rem', display: 'flex', gap: '.75rem', alignItems: 'center', cursor: 'pointer' }}>
            <input type="radio" name="payment" checked={form.paymentMethod === 'cod'} onChange={() => setForm({ ...form, paymentMethod: 'cod' })} />
            <div><div style={{ fontWeight: 600 }}>Cash on Delivery</div><div className="muted" style={{ fontSize: '.9rem' }}>Pay when your order is delivered.</div></div>
          </label>
          <label className="card" style={{ padding: '.75rem 1rem', display: 'flex', gap: '.75rem', alignItems: 'center', cursor: paymentConfig.razorpayEnabled ? 'pointer' : 'not-allowed', opacity: paymentConfig.razorpayEnabled ? 1 : .7 }}>
            <input type="radio" name="payment" checked={form.paymentMethod === 'razorpay'} onChange={() => setForm({ ...form, paymentMethod: 'razorpay' })} disabled={!paymentConfig.razorpayEnabled} />
            <div>
              <div style={{ fontWeight: 600 }}>Pay Online (Razorpay)</div>
              <div className="muted" style={{ fontSize: '.9rem' }}>{paymentConfig.razorpayEnabled ? 'UPI, cards, netbanking and more.' : 'Online payment is not configured yet. Use Cash on Delivery.'}</div>
            </div>
          </label>
        </div></div>

        <div className="card sticky"><div className="card-body summary">
          <h3 style={{ margin: 0 }}>Your order</h3>
          <div style={{ maxHeight: 260, overflow: 'auto', display: 'grid', gap: '.5rem' }}>
            {items.map((i) => (
              <div key={i.cartId} className="summary-row" style={{ fontSize: '.95rem' }}>
                <span className="muted">{i.name} × {i.quantity}</span>
                <span>{formatCurrency(i.lineTotal)}</span>
              </div>
            ))}
          </div>
          <div className="summary-row total"><span>Total</span><span>{formatCurrency(cart?.subtotal || 0)}</span></div>
          {!cart?.checkoutReady && <div className="alert info">{cart?.checkoutMessage || 'Cart not ready for checkout.'}</div>}
          <button className="btn btn-primary" type="submit" disabled={loading || !cart?.checkoutReady}>
            {loading ? 'Processing...' : form.paymentMethod === 'razorpay' ? 'Continue to payment' : 'Place order (COD)'}
          </button>
        </div></div>
      </form>
    </div>
  );
}
