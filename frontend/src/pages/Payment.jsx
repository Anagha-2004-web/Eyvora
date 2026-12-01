import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { getErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { formatCurrency } from '../utils/format';

function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const existing = document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(true));
      existing.addEventListener('error', () => resolve(false));
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function Payment() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { refresh } = useCart();
  const [status, setStatus] = useState('initializing'); // initializing | ready | processing | success | error
  const [message, setMessage] = useState('Preparing secure payment...');
  const [details, setDetails] = useState(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const pending = sessionStorage.getItem('eyvora_pending_checkout');
    if (!pending) {
      setStatus('error'); setMessage('No pending checkout found. Please return to checkout.'); return;
    }
    let checkoutData;
    try { checkoutData = JSON.parse(pending); } catch { setStatus('error'); setMessage('Invalid checkout session.'); return; }
    if (!checkoutData?.shipping) { setStatus('error'); setMessage('Shipping details missing.'); return; }

    async function start() {
      try {
        const scriptOk = await loadRazorpayScript();
        if (!scriptOk) throw new Error('Unable to load payment gateway. Please try again or choose Cash on Delivery.');
        const prep = await api.post('/api/payments/razorpay/prepare', {});
        const data = prep.data;
        setDetails(data);
        setStatus('ready');
        setMessage('Opening secure payment window...');

        const options = {
          key: data.keyId || import.meta.env.VITE_RAZORPAY_KEY_ID,
          amount: Math.round(Number(data.amount) * 100),
          currency: data.currency || 'INR',
          name: data.name || 'Eyvora',
          description: data.description || 'Eyewear order payment',
          order_id: data.razorpayOrderId,
          prefill: {
            name: checkoutData.shipping.fullName || '',
            contact: checkoutData.shipping.phone || '',
            email: user?.email || '',
          },
          // Promote UPI to the top of the method list when the account has it
          // enabled. show_default_blocks keeps Cards, Netbanking, Wallet and
          // Pay Later available, so nothing is hidden if UPI is unavailable.
          config: {
            display: {
              sequence: ['method.upi'],
              preferences: { show_default_blocks: true },
            },
          },
          handler: async function (response) {
            setStatus('processing');
            setMessage('Verifying payment and placing your order...');
            try {
              await api.post('/api/payments/razorpay/verify', {
                razorpayOrderId: response.razorpay_order_id,
                razorpayPaymentId: response.razorpay_payment_id,
                razorpaySignature: response.razorpay_signature,
              });
              const orderRes = await api.post('/api/orders', {
                paymentMethod: 'razorpay',
                razorpayOrderId: response.razorpay_order_id,
                shipping: checkoutData.shipping,
                prescription: checkoutData.prescription || null,
              });
              sessionStorage.removeItem('eyvora_pending_checkout');
              await refresh();
              setStatus('success');
              setMessage('Payment successful! Your order has been placed.');
              navigate('/orders', { replace: true, state: { placedOrderId: orderRes.data?.orderId, message: 'Payment successful. Your order has been placed.' } });
            } catch (err) {
              setStatus('error');
              setMessage(getErrorMessage(err, 'Payment was received but order confirmation failed. Please contact support with your payment details.'));
            }
          },
          modal: {
            ondismiss: async function () {
              try { await api.post('/api/payments/razorpay/failed', { razorpayOrderId: data.razorpayOrderId, reason: 'Payment cancelled by user' }); } catch {}
              setStatus('error');
              setMessage('Payment was cancelled. You can try again from checkout.');
            },
          },
          theme: { color: '#0f766e' },
        };
        const rzp = new window.Razorpay(options);
        rzp.on('payment.failed', async function (resp) {
          try { await api.post('/api/payments/razorpay/failed', { razorpayOrderId: data.razorpayOrderId, reason: resp.error?.description, code: resp.error?.code }); } catch {}
          setStatus('error');
          setMessage(resp.error?.description || 'Payment failed. Please try again.');
        });
        rzp.open();
      } catch (err) {
        setStatus('error');
        setMessage(getErrorMessage(err, 'Unable to initiate payment.'));
      }
    }
    start();
  }, [navigate, refresh, user]);

  return (
    <div style={{ maxWidth: 640, margin: '0 auto' }}>
      <div className="card"><div className="card-body" style={{ textAlign: 'center', padding: '2rem' }}>
        <h1 style={{ marginTop: 0 }}>Payment</h1>
        {details && <p className="muted">Amount: <strong style={{ color: 'var(--text)' }}>{formatCurrency(details.amount)}</strong></p>}
        {(status === 'initializing' || status === 'ready' || status === 'processing') && <div className="spinner" />}
        <div className={`alert ${status === 'success' ? 'success' : status === 'error' ? 'error' : 'info'}`} style={{ marginTop: '1rem', textAlign: 'left' }}>
          {message}
        </div>
        {status === 'error' && (
          <div style={{ marginTop: '1rem', display: 'flex', gap: '.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
            <button className="btn btn-primary" onClick={() => { sessionStorage.removeItem('eyvora_pending_checkout'); navigate('/checkout'); }}>Back to checkout</button>
            <button className="btn btn-secondary" onClick={() => navigate('/cart')}>View cart</button>
          </div>
        )}
        {status === 'success' && <p className="muted" style={{ marginTop: '1rem' }}>Redirecting to your orders...</p>}
      </div></div>
    </div>
  );
}
