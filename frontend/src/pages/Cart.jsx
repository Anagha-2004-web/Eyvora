import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api, { getErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { formatCurrency } from '../utils/format';
import { loadRecommendedSize, parseFrameSizes, sizeLabel } from '../utils/sizeRecommendation';

export default function Cart() {
  const { isAuthenticated } = useAuth();
  const { cart, loading, updateItem, removeItem, clear } = useCart();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState('');
  const [sizesByProduct, setSizesByProduct] = useState({});
  const [autoSizing, setAutoSizing] = useState(false);
  const autoSized = useRef(new Set());

  const recommended = loadRecommendedSize();
  const recommendedSize = recommended?.size || '';
  const items = cart?.items || [];

  // Load each product's available frame sizes so the cart can offer a size
  // picker without leaving the cart.
  useEffect(() => {
    const ids = [...new Set(items.map((item) => item.productId).filter(Boolean))];
    const missing = ids.filter((id) => !(id in sizesByProduct));
    if (!missing.length) return undefined;

    let cancelled = false;
    Promise.all(
      missing.map(async (id) => {
        try {
          const { data } = await api.get(`/api/products/${id}`);
          return [id, parseFrameSizes(data?.spec?.frameSize)];
        } catch {
          return [id, []];
        }
      }),
    ).then((entries) => {
      if (cancelled) return;
      setSizesByProduct((prev) => {
        const next = { ...prev };
        entries.forEach(([id, sizes]) => { next[id] = sizes; });
        return next;
      });
    });

    return () => { cancelled = true; };
  }, [items, sizesByProduct]);

  // Auto-apply the recommended size to any cart line that has none yet. The
  // user's explicit choice (item.selectedSize) is never overwritten.
  useEffect(() => {
    const toFix = items.filter((item) => {
      if (!item || item.selectedSize) return false;
      if (autoSized.current.has(item.cartId)) return false;
      return (sizesByProduct[item.productId] || []).length > 0;
    });
    if (!toFix.length) {
      setAutoSizing(false);
      return undefined;
    }

    let cancelled = false;
    setAutoSizing(true);
    (async () => {
      for (const item of toFix) {
        if (cancelled) return;
        const available = sizesByProduct[item.productId] || [];
        // Only auto-apply a size we actually measured. Picking available[0]
        // silently labelled every customer as XS.
        const candidate = recommendedSize && available.includes(recommendedSize)
          ? recommendedSize
          : null;
        if (!candidate) {
          autoSized.current.add(item.cartId);
          continue;
        }
        autoSized.current.add(item.cartId);
        try {
          await updateItem(item.cartId, item.quantity, candidate);
        } catch {
          autoSized.current.delete(item.cartId);
        }
      }
      if (!cancelled) setAutoSizing(false);
    })();

    return () => { cancelled = true; };
  }, [items, sizesByProduct, recommendedSize, updateItem]);

  if (!isAuthenticated) {
    return (
      <div className="card"><div className="card-body empty">
        <h2>Sign in to view your cart</h2>
        <p className="muted">Your cart is saved to your account.</p>
        <Link to="/login" className="btn btn-primary" style={{ marginTop: '.75rem' }}>Login</Link>
      </div></div>
    );
  }

  const act = async (key, fn) => {
    setBusy(key); setError('');
    try { await fn(); } catch (e) { setError(getErrorMessage(e)); } finally { setBusy(null); }
  };

  if (loading && !items.length) return <div className="spinner" />;

  const renderSizePicker = (item) => {
    const available = sizesByProduct[item.productId] || [];
    const options = [...available];
    if (item.selectedSize && !options.includes(item.selectedSize)) options.unshift(item.selectedSize);
    if (!options.length) return null;

    const current = item.selectedSize
      || (recommendedSize && available.includes(recommendedSize) ? recommendedSize : '');
    const isRecommended = Boolean(recommendedSize && current === recommendedSize);

    return (
      <div className="size-field">
        <label htmlFor={`cart-size-${item.cartId}`}>Frame size</label>
        <select
          id={`cart-size-${item.cartId}`}
          className="size-select"
          value={current}
          disabled={Boolean(busy) || autoSizing}
          onChange={(e) => act(`size-${item.cartId}`, () => updateItem(item.cartId, item.quantity, e.target.value))}
        >
          {!current && <option value="" disabled>Select size</option>}
          {options.map((s) => (
            <option key={s} value={s}>{s} — {sizeLabel(s)}</option>
          ))}
        </select>
        {isRecommended && (
          <span className="cart-size-hint">Recommended from your try-on</span>
        )}
      </div>
    );
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <span className="eyebrow">Your bag</span>
          <h1 style={{ marginTop: '.6rem' }}>Shopping cart</h1>
          <p className="muted" style={{ marginTop: '.2rem' }}>{cart.itemCount || 0} item(s)</p>
        </div>
        {items.length > 0 && (
          <button className="btn btn-secondary btn-sm" onClick={() => act('clear', clear)} disabled={busy === 'clear'}>
            Clear cart
          </button>
        )}
      </div>
      {error && <div className="alert error" style={{ marginBottom: '1rem' }}>{error}</div>}

      {!items.length ? (
        <div className="card"><div className="card-body empty">
          <p>Your cart is empty.</p>
          <Link to="/products" className="btn btn-primary" style={{ marginTop: '.75rem' }}>Browse products</Link>
        </div></div>
      ) : (
        <div className="split">
          <div className="card"><div className="card-body">
            {items.map((item) => (
              <article key={item.cartId} className="cart-line">
                <Link to={`/products/${item.productId}`} className="cart-thumb" aria-label={item.name}>
                  <img src={item.imageUrl || ''} alt={item.name} />
                </Link>
                <div className="cart-line-info">
                  <div className="cart-line-top">
                    <div>
                      <Link to={`/products/${item.productId}`} className="cart-line-name">{item.name}</Link>
                      <div className="cart-line-price">
                        {item.priceAvailable ? formatCurrency(item.unitPrice) : 'Price not set'}
                        {item.quantity > 1 ? ' each' : ''}
                      </div>
                    </div>
                    <div className="cart-line-total">{formatCurrency(item.lineTotal)}</div>
                  </div>
                  {item.issue && <div className="pill warn" style={{ width: 'fit-content' }}>{item.issue}</div>}
                  <div className="cart-line-controls">
                    <div className="qty">
                      <button
                        type="button"
                        onClick={() => act(`u-${item.cartId}`, () => updateItem(item.cartId, Math.max(1, item.quantity - 1), item.selectedSize))}
                        disabled={Boolean(busy) || item.quantity <= 1}
                        aria-label="Decrease quantity"
                      >−</button>
                      <span>{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => act(`u-${item.cartId}`, () => updateItem(item.cartId, item.quantity + 1, item.selectedSize))}
                        disabled={Boolean(busy)}
                        aria-label="Increase quantity"
                      >+</button>
                    </div>
                    {renderSizePicker(item)}
                    <button
                      className="link-danger"
                      type="button"
                      onClick={() => act(`r-${item.cartId}`, () => removeItem(item.cartId))}
                      disabled={Boolean(busy)}
                    >Remove</button>
                  </div>
                </div>
              </article>
            ))}
          </div></div>

          <div className="card sticky"><div className="card-body summary">
            <h3 style={{ margin: 0 }}>Order summary</h3>
            <div className="summary-row"><span className="muted">Subtotal</span><span>{formatCurrency(cart.subtotal)}</span></div>
            <div className="summary-row"><span className="muted">Shipping</span><span>Calculated at checkout</span></div>
            <div className="summary-row total"><span>Total</span><span>{formatCurrency(cart.subtotal)}</span></div>

            {recommendedSize ? (
              <div className="size-note-card">
                <span className="pill success" style={{ width: 'fit-content' }}>Recommended size: {recommendedSize}</span>
                <span>Sizes were pre-filled from your last try-on. You can change any size above before checkout.</span>
              </div>
            ) : (
              <div className="size-note-card">
                <span>Want a size recommendation?</span>
                <Link to="/try-on">Try frames on with your camera →</Link>
              </div>
            )}

            {!cart.checkoutReady && cart.checkoutMessage && <div className="alert info" style={{ fontSize: '.9rem' }}>{cart.checkoutMessage}</div>}
            <button className="btn btn-primary" disabled={!cart.checkoutReady || Boolean(busy) || autoSizing} onClick={() => navigate('/checkout')}>
              Proceed to checkout
            </button>
            {!cart.checkoutReady && <div className="form-hint">Checkout is enabled when all items have a price and sufficient stock.</div>}
          </div></div>
        </div>
      )}
    </div>
  );
}
