import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { getErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { formatCurrency } from '../utils/format';
import PrescriptionForm from '../components/PrescriptionForm';
import {
  EMPTY_PRESCRIPTION,
  eyeSummary,
  hasPrescriptionValues,
  prescriptionPayload,
} from '../utils/prescription';

const radioCard = {
  padding: '.75rem 1rem',
  display: 'flex',
  gap: '.75rem',
  alignItems: 'center',
  cursor: 'pointer',
  boxShadow: 'none',
};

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
  const [prescriptions, setPrescriptions] = useState([]);
  const [rxMode, setRxMode] = useState('none');
  const [rxId, setRxId] = useState('');
  const [newRx, setNewRx] = useState(EMPTY_PRESCRIPTION);
  const [saveRx, setSaveRx] = useState(true);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => { refresh(); }, [refresh]);

  useEffect(() => {
    api.get('/api/payments/config').then(({ data }) => {
      setPaymentConfig(data || { razorpayEnabled: false, codEnabled: true });
      if (!data?.razorpayEnabled) setForm((f) => ({ ...f, paymentMethod: 'cod' }));
    }).catch(() => {});
  }, []);

  useEffect(() => {
    api.get('/api/prescriptions').then(({ data }) => {
      const list = Array.isArray(data) ? data : [];
      setPrescriptions(list);
      if (list.length) {
        const preferred = list.find((item) => item.isDefault) || list[0];
        setRxId(String(preferred.prescriptionId));
      }
    }).catch(() => {});
  }, []);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const selectedSaved = prescriptions.find((item) => String(item.prescriptionId) === rxId);

  const validate = () => {
    const req = ['fullName', 'phone', 'addressLine1', 'city', 'state', 'pincode'];
    for (const k of req) if (!String(form[k] || '').trim()) return 'Please fill in all required shipping fields.';
    if (!/^\d{4,10}$/.test(form.pincode.replace(/\s/g, ''))) return 'Please enter a valid PIN code.';

    if (rxMode === 'saved' && !rxId) return 'Choose a saved prescription, or select "No prescription".';
    if (rxMode === 'new') {
      if (!hasPrescriptionValues(newRx)) {
        return 'Enter at least one lens power value, or select "No prescription".';
      }
      if (Number(newRx.rightCyl) !== 0 && String(newRx.rightCyl).trim() && !String(newRx.rightAxis).trim()) {
        return 'Enter the right eye axis for the cylinder value.';
      }
      if (Number(newRx.leftCyl) !== 0 && String(newRx.leftCyl).trim() && !String(newRx.leftAxis).trim()) {
        return 'Enter the left eye axis for the cylinder value.';
      }
    }
    return null;
  };

  const buildPrescription = () => {
    if (rxMode === 'none') return null;
    if (rxMode === 'saved') return { mode: 'saved', prescriptionId: Number(rxId) };
    const values = prescriptionPayload(newRx);
    return {
      mode: 'new',
      rightSph: values.rightSph,
      rightCyl: values.rightCyl,
      rightAxis: values.rightAxis,
      rightAdd: values.rightAdd,
      leftSph: values.leftSph,
      leftCyl: values.leftCyl,
      leftAxis: values.leftAxis,
      leftAdd: values.leftAdd,
      pd: values.pd,
      notes: values.notes,
    };
  };

  const saveNewPowerIfRequested = async () => {
    if (rxMode !== 'new' || !saveRx) return;
    try {
      await api.post('/api/prescriptions', prescriptionPayload(newRx, { makeDefault: prescriptions.length === 0 }));
    } catch (err) {
      throw new Error(getErrorMessage(err, 'Could not save the prescription. Uncheck "Save this power to my profile" and try again.'));
    }
  };

  const placeOrder = async (payload) => {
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
    const prescription = buildPrescription();

    setLoading(true);
    try {
      await saveNewPowerIfRequested();
      if (form.paymentMethod === 'razorpay') {
        if (!paymentConfig.razorpayEnabled) { setError('Online payment is not available right now. Please choose Cash on Delivery.'); return; }
        sessionStorage.setItem('eyvora_pending_checkout', JSON.stringify({ shipping, paymentMethod: 'razorpay', prescription }));
        navigate('/payment');
        return;
      }
      const order = await placeOrder({ paymentMethod: 'cod', shipping, prescription });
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
      <div className="page-header">
        <div>
          <span className="eyebrow">Almost there</span>
          <h1 style={{ marginTop: '.6rem' }}>Checkout</h1>
        </div>
      </div>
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

          <h3 style={{ margin: '.5rem 0 0' }}>Lens prescription</h3>
          <div style={{ display: 'grid', gap: '.5rem' }}>
            <label className="card" style={radioCard}>
              <input
                type="radio"
                name="prescription"
                checked={rxMode === 'none'}
                onChange={() => setRxMode('none')}
              />
              <div>
                <div style={{ fontWeight: 600 }}>No prescription (plano)</div>
                <div className="muted" style={{ fontSize: '.9rem' }}>Clear lenses with no power.</div>
              </div>
            </label>

            <div className="card" style={{ ...radioCard, display: 'grid', gap: '.5rem', cursor: 'default' }}>
              <label
                style={{
                  display: 'flex',
                  gap: '.75rem',
                  alignItems: 'center',
                  cursor: prescriptions.length ? 'pointer' : 'not-allowed',
                  opacity: prescriptions.length ? 1 : 0.65,
                }}
              >
                <input
                  type="radio"
                  name="prescription"
                  checked={rxMode === 'saved'}
                  disabled={!prescriptions.length}
                  onChange={() => setRxMode('saved')}
                />
                <div>
                  <div style={{ fontWeight: 600 }}>Use my saved power</div>
                  <div className="muted" style={{ fontSize: '.9rem' }}>
                    {prescriptions.length
                      ? 'Reuse a prescription saved in your profile.'
                      : 'No saved prescription found. Add one from your profile first.'}
                  </div>
                </div>
              </label>
              {rxMode === 'saved' && (
                <div style={{ display: 'grid', gap: '.4rem' }}>
                  <select className="input" value={rxId} onChange={(e) => setRxId(e.target.value)}>
                    {prescriptions.map((item) => (
                      <option key={item.prescriptionId} value={item.prescriptionId}>
                        {item.label}{item.isDefault ? ' (default)' : ''}
                      </option>
                    ))}
                  </select>
                  {selectedSaved && (
                    <div className="muted" style={{ fontSize: '.9rem' }}>
                      <div>R (OD): {eyeSummary(selectedSaved, 'right')}</div>
                      <div>L (OS): {eyeSummary(selectedSaved, 'left')}</div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="card" style={{ ...radioCard, display: 'grid', gap: '.5rem', cursor: 'default' }}>
              <label style={{ display: 'flex', gap: '.75rem', alignItems: 'center', cursor: 'pointer' }}>
                <input
                  type="radio"
                  name="prescription"
                  checked={rxMode === 'new'}
                  onChange={() => setRxMode('new')}
                />
                <div>
                  <div style={{ fontWeight: 600 }}>Enter a new power</div>
                  <div className="muted" style={{ fontSize: '.9rem' }}>Type the values from your optician's prescription.</div>
                </div>
              </label>
              {rxMode === 'new' && (
                <div style={{ display: 'grid', gap: '.5rem' }}>
                  <PrescriptionForm value={newRx} onChange={setNewRx} showLabel={false} idPrefix="checkout-rx" />
                  <label style={{ display: 'flex', gap: '.5rem', alignItems: 'center', fontSize: '.92rem' }}>
                    <input type="checkbox" checked={saveRx} onChange={(e) => setSaveRx(e.target.checked)} />
                    <span>Save this power to my profile for next time</span>
                  </label>
                </div>
              )}
            </div>
          </div>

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
          <div className="summary-items">
            {items.map((i) => (
              <div key={i.cartId} className="summary-row" style={{ fontSize: '.95rem' }}>
                <span>
                  <span className="muted">{i.name} × {i.quantity}</span>
                  {i.selectedSize && (
                    <span className="muted" style={{ display: 'block', fontSize: '.76rem' }}>Size {i.selectedSize}</span>
                  )}
                </span>
                <span>{formatCurrency(i.lineTotal)}</span>
              </div>
            ))}
          </div>
          {rxMode !== 'none' && (
            <div className="summary-row" style={{ fontSize: '.9rem' }}>
              <span className="muted">Lens power</span>
              <span>{rxMode === 'saved' ? selectedSaved?.label || 'Saved power' : 'New power'}</span>
            </div>
          )}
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
