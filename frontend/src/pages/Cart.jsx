import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { formatCurrency } from '../utils/format';
import { getErrorMessage } from '../api/client';
import { useState } from 'react';

export default function Cart() {
  const { isAuthenticated } = useAuth();
  const { cart, loading, updateItem, removeItem, clear } = useCart();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState('');

  if (!isAuthenticated) {
    return (
      <div className="card"><div className="card-body empty">
        <h2>Sign in to view your cart</h2>
        <p className="muted">Your cart is saved to your account.</p>
        <Link to="/login" className="btn btn-primary" style={{ marginTop: '.5rem' }}>Login</Link>
      </div></div>
    );
  }

  const act = async (key, fn) => {
    setBusy(key); setError('');
    try { await fn(); } catch (e) { setError(getErrorMessage(e)); } finally { setBusy(null); }
  };

  if (loading) return <div className="spinner" />;
  const items = cart?.items || [];

  return (
    <div>
      <div className="page-header">
        <div><h1>Shopping cart</h1><p className="muted" style={{ margin: 0 }}>{cart.itemCount || 0} item(s)</p></div>
        {items.length > 0 && <button className="btn btn-secondary btn-sm" onClick={() => act('clear', clear)} disabled={busy==='clear'}>Clear cart</button>}
      </div>
      {error && <div className="alert error" style={{ marginBottom: '1rem' }}>{error}</div>}
      {!items.length ? (
        <div className="card"><div className="card-body empty">
          <p>Your cart is empty.</p>
          <Link to="/products" className="btn btn-primary">Browse products</Link>
        </div></div>
      ) : (
        <div className="split">
          <div className="card"><div className="card-body">
            {items.map((item) => (
              <div key={item.cartId} className="cart-row">
                <div className="cart-thumb"><img src={item.imageUrl || ''} alt={item.name} /></div>
                <div>
                  <Link to={`/products/${item.productId}`} style={{ fontWeight: 650 }}>{item.name}</Link>
                  <div className="muted" style={{ fontSize: '.9rem' }}>
                    {item.priceAvailable ? formatCurrency(item.unitPrice) : 'Price not set'}
                  </div>
                  {item.selectedSize && (
                    <div className="pill" style={{ marginTop: '.25rem', fontSize: '.85rem' }}>
                      Size: {item.selectedSize}
                    </div>
                  )}
                  {item.issue && <div className="pill warn" style={{ marginTop: '.25rem' }}>{item.issue}</div>}
                  <div style={{ marginTop: '.5rem', display: 'flex', gap: '.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                    <div className="qty">
                      <button className="btn btn-secondary btn-sm" onClick={() => act(`u-${item.cartId}`, () => updateItem(item.cartId, Math.max(1, item.quantity - 1)))} disabled={busy || item.quantity <= 1}>-</button>
                      <span>{item.quantity}</span>
                      <button className="btn btn-secondary btn-sm" onClick={() => act(`u-${item.cartId}`, () => updateItem(item.cartId, item.quantity + 1))} disabled={busy}>+</button>
                    </div>
                    <button className="btn btn-danger btn-sm" onClick={() => act(`r-${item.cartId}`, () => removeItem(item.cartId))} disabled={busy}>Remove</button>
                  </div>
                </div>
                <div style={{ textAlign: 'right', fontWeight: 650 }}>{formatCurrency(item.lineTotal)}</div>
              </div>
            ))}
          </div></div>
          <div className="card sticky"><div className="card-body summary">
            <h3 style={{ margin: 0 }}>Order summary</h3>
            <div className="summary-row"><span className="muted">Subtotal</span><span>{formatCurrency(cart.subtotal)}</span></div>
            <div className="summary-row"><span className="muted">Shipping</span><span>Calculated at checkout</span></div>
            <div className="summary-row total"><span>Total</span><span>{formatCurrency(cart.subtotal)}</span></div>
            {!cart.checkoutReady && cart.checkoutMessage && <div className="alert info" style={{ fontSize: '.92rem' }}>{cart.checkoutMessage}</div>}
            <button className="btn btn-primary" disabled={!cart.checkoutReady} onClick={() => navigate('/checkout')}>Proceed to checkout</button>
            {!cart.checkoutReady && <div className="form-hint">Checkout is enabled when all items have a price and sufficient stock.</div>}
          </div></div>
        </div>
      )}
    </div>
  );
}
