import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useEyvi } from '../../context/EyviContext';
import { formatCurrency } from '../../utils/format';
import { loadRecommendedSize, parseFrameSizes } from '../../utils/sizeRecommendation';
import './eyvi.css';

function SparkIcon({ className = '' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 2.5l1.9 5.4 5.6 1.6-4.2 3.9.5 5.9L12 16.6l-5.3 2.7.5-5.9-4.2-3.9 5.6-1.6L12 2.5z"
        fill="currentColor" opacity="0.95" />
    </svg>
  );
}

function SendIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 12l16-8-6.2 16-2.6-6.2L4 12z" stroke="currentColor" strokeWidth="1.8"
        strokeLinejoin="round" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function RestartIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 4v6h6M20 20v-6h-6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5.1 15a7 7 0 0011.4 2.6L20 14M4 10l3.5-3.6A7 7 0 0118.9 9" stroke="currentColor"
        strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function statusTone(status) {
  const key = String(status || '').toUpperCase();
  if (key.includes('DELIVER')) return 'success';
  if (key.includes('CANCEL') || key.includes('FAIL')) return 'danger';
  if (key.includes('SHIP') || key.includes('TRANSIT') || key.includes('OUT_FOR')) return 'accent';
  return '';
}

function label(value) {
  return String(value || '').toLowerCase().replace(/_/g, ' ');
}

function pickSize(product) {
  if (!product?.frameSize) return undefined;
  const sizes = parseFrameSizes(product.frameSize);
  const recommended = loadRecommendedSize()?.size;
  if (recommended && sizes.includes(recommended)) return recommended;
  return sizes[0];
}

function ProductTile({ product, onAdd, onAsk, adding }) {
  return (
    <article className="eyvi-product">
      <div className="eyvi-product-media">
        <img
          src={product.imageUrl || '/placeholder.svg'}
          alt={product.name}
          loading="lazy"
          onError={(event) => {
            event.currentTarget.onerror = null;
            event.currentTarget.src = '/placeholder.svg';
          }}
        />
      </div>
      <div className="eyvi-product-body">
        <div className="eyvi-product-meta">
          {product.categoryName || 'Eyewear'}
          {product.frameShape ? ` · ${product.frameShape}` : ''}
        </div>
        <h4 className="eyvi-product-name">{product.name}</h4>
        {product.dealerName && (
          <div className="eyvi-product-dealer">Sold by {product.dealerName}</div>
        )}
        <div className="eyvi-product-price">
          {product.priceAvailable
            ? formatCurrency(product.price)
            : <span className="eyvi-pill">Price coming soon</span>}
          {!product.inStock && <span className="eyvi-pill danger">Out of stock</span>}
        </div>
        {product.rationale && <p className="eyvi-product-reason">{product.rationale}</p>}
        {product.frameSize && (
          <div className="eyvi-product-size">Sizes: {String(product.frameSize).replace(/,/g, ' · ')}</div>
        )}
        <div className="eyvi-product-actions">
          <Link to={`/products/${product.pid}`} className="eyvi-btn eyvi-btn-ghost">View product</Link>
          {product.tryOnReady && (
            <Link
              to={`/try-on?productId=${product.pid}`}
              className="eyvi-btn eyvi-btn-ghost"
              onClick={() => onAsk?.('Try on this frame', { pendingProductId: product.pid })}
            >
              Try on
            </Link>
          )}
          <button
            type="button"
            className="eyvi-btn eyvi-btn-primary"
            disabled={!product.inStock || adding === product.pid}
            onClick={() => onAdd(product)}
          >
            {adding === product.pid ? 'Adding…' : 'Add to cart'}
          </button>
        </div>
      </div>
    </article>
  );
}

function CartBlock({ cart }) {
  if (!cart) return null;
  return (
    <div className="eyvi-cart">
      {(cart.items || []).map((line) => (
        <div className="eyvi-cart-line" key={line.cartId}>
          <img
            src={line.imageUrl || '/placeholder.svg'}
            alt={line.name}
            onError={(event) => {
              event.currentTarget.onerror = null;
              event.currentTarget.src = '/placeholder.svg';
            }}
          />
          <div className="eyvi-cart-copy">
            <strong>{line.name}</strong>
            <span>Qty {line.quantity}{line.selectedSize ? ` · ${line.selectedSize}` : ''}</span>
            {line.issue && <span className="eyvi-warn">{line.issue}</span>}
          </div>
          <span className="eyvi-cart-total">{formatCurrency(line.lineTotal)}</span>
        </div>
      ))}
      {!(cart.items || []).length && <p className="eyvi-muted">Your cart is empty.</p>}
      {!!(cart.items || []).length && (
        <div className="eyvi-cart-summary">
          <span>Subtotal</span>
          <strong>{formatCurrency(cart.subtotal)}</strong>
        </div>
      )}
      {cart.checkoutMessage && !cart.checkoutReady && (cart.items || []).length > 0 && (
        <p className="eyvi-warn">{cart.checkoutMessage}</p>
      )}
    </div>
  );
}

function OrdersBlock({ orders, onAsk }) {
  return (
    <div className="eyvi-orders">
      {orders.map((order) => (
        <button
          type="button"
          key={order.orderId}
          className="eyvi-order-row"
          onClick={() => onAsk(`Track order #${order.orderId}`)}
        >
          <span>
            <strong>#{order.orderId}</strong>
            <small>{order.itemCount} item{order.itemCount === 1 ? '' : 's'}</small>
          </span>
          <span className={`eyvi-status ${statusTone(order.status)}`}>{label(order.status)}</span>
          <span className="eyvi-order-total">{formatCurrency(order.totalAmount)}</span>
        </button>
      ))}
    </div>
  );
}

function OrderBlock({ order }) {
  return (
    <div className="eyvi-order">
      <div className="eyvi-order-head">
        <strong>Order #{order.orderId}</strong>
        <span className={`eyvi-status ${statusTone(order.status)}`}>{label(order.status)}</span>
      </div>
      <div className="eyvi-order-meta">
        <span>{formatCurrency(order.totalAmount)}</span>
        <span>Payment: {label(order.paymentStatus) || 'pending'}</span>
        {order.itemCount ? <span>{order.itemCount} item{order.itemCount === 1 ? '' : 's'}</span> : null}
      </div>
      {(order.shipments || []).map((shipment) => (
        <div className="eyvi-shipment" key={shipment.subOrderId}>
          <div className="eyvi-shipment-title">
            <strong>{shipment.dealerName || 'Shipment'}</strong>
            <span className={`eyvi-status ${statusTone(shipment.status)}`}>{label(shipment.status)}</span>
          </div>
          <div className="eyvi-shipment-meta">
            {shipment.courierPartner ? <span>{shipment.courierPartner}</span> : <span>Courier not assigned</span>}
            {shipment.trackingNumber
              ? <span>Tracking {shipment.trackingNumber}</span>
              : <span>Tracking number not added</span>}
            {shipment.estimatedDelivery && <span>Est. {shipment.estimatedDelivery}</span>}
          </div>
          {shipment.trackingUrl && (
            <a className="eyvi-link" href={shipment.trackingUrl} target="_blank" rel="noreferrer">
              Track shipment ↗
            </a>
          )}
        </div>
      ))}
    </div>
  );
}

function ActionRow({ actions, onAction }) {
  if (!actions?.length) return null;
  return (
    <div className="eyvi-actions">
      {actions.map((action, index) => (
        <button
          type="button"
          key={`${action.label}-${index}`}
          className="eyvi-chip"
          onClick={() => onAction(action)}
        >
          {action.label}
        </button>
      ))}
    </div>
  );
}

function Message({ message, quickActions, onAction, onAdd, onAsk, adding }) {
  const payload = message.payload;
  if (message.role === 'notice') {
    return <div className="eyvi-notice">{message.text}</div>;
  }
  const isUser = message.role === 'user';
  return (
    <div className={`eyvi-msg ${isUser ? 'eyvi-msg-user' : 'eyvi-msg-assistant'}`}>
      {!isUser && <span className="eyvi-msg-avatar" aria-hidden="true">E</span>}
      <div className={`eyvi-bubble ${message.error ? 'eyvi-bubble-error' : ''}`}>
        {message.text && <p className="eyvi-text">{message.text}</p>}
        {!!payload?.products?.length && (
          <div className="eyvi-products">
            {payload.products.map((product) => (
              <ProductTile
                key={product.pid}
                product={product}
                onAdd={onAdd}
                onAsk={onAsk}
                adding={adding}
              />
            ))}
          </div>
        )}
        {payload?.cart && <CartBlock cart={payload.cart} />}
        {!!payload?.orders?.length && <OrdersBlock orders={payload.orders} onAsk={onAsk} />}
        {payload?.order && <OrderBlock order={payload.order} />}
        {!!payload?.actions?.length && <ActionRow actions={payload.actions} onAction={onAction} />}
        {!!payload?.meta?.quickReplies?.length && (
          <div className="eyvi-actions">
            {payload.meta.quickReplies.map((reply) => (
              <button type="button" key={reply} className="eyvi-chip" onClick={() => onAsk(reply)}>
                {reply}
              </button>
            ))}
          </div>
        )}
        {message.quickActions && (
          <div className="eyvi-quick-grid">
            {quickActions.map((action) => (
              <button type="button" key={action} className="eyvi-quick" onClick={() => onAsk(action)}>
                {action}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function EyviWidget() {
  const location = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const { addItem } = useCart();
  const {
    messages, open, sending, unread, quickActions, support,
    setOpen, openWith, send, reset, pushNotice,
  } = useEyvi();

  const [draft, setDraft] = useState('');
  const [adding, setAdding] = useState(null);
  const listRef = useRef(null);
  const inputRef = useRef(null);

  const hidden = useMemo(() => {
    const path = location.pathname || '/';
    return path.startsWith('/admin') || path.startsWith('/dealer')
      || path === '/login' || path === '/register';
  }, [location.pathname]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    const timeout = window.setTimeout(() => inputRef.current?.focus(), 60);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.clearTimeout(timeout);
    };
  }, [open, setOpen]);

  useEffect(() => {
    if (!open) return;
    const node = listRef.current;
    if (!node) return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    node.scrollTo({ top: node.scrollHeight, behavior: reduced ? 'auto' : 'smooth' });
  }, [messages, sending, open]);

  const submit = (event) => {
    event?.preventDefault();
    const text = draft.trim();
    if (!text || sending) return;
    setDraft('');
    send(text);
  };

  const handleAsk = (text, overrides) => {
    if (!text) return;
    send(text, overrides || {});
  };

  const handleAction = (action) => {
    if (!action) return;
    const type = action.action || '';
    if (type === 'ASK' || type === 'ASK_MORE') {
      send(type === 'ASK_MORE' ? 'Show me more' : action.label);
      return;
    }
    if (type === 'ASK_PRODUCTS') {
      send('Explore products');
      return;
    }
    const href = action.href;
    if (!href) return;
    if (/^(https?:|mailto:|tel:)/i.test(href)) {
      window.open(href, '_blank', 'noopener');
      return;
    }
    navigate(href);
    if (window.matchMedia?.('(max-width: 640px)')?.matches) setOpen(false);
  };

  const handleAdd = async (product) => {
    if (!isAuthenticated) {
      setOpen(false);
      navigate('/login', { state: { from: location.pathname } });
      return;
    }
    setAdding(product.pid);
    try {
      await addItem(product.pid, 1, pickSize(product));
      pushNotice(`${product.name} was added to your cart.`);
    } catch (err) {
      pushNotice(err?.message || "I couldn't add that frame to your cart. Please try again.");
    } finally {
      setAdding(null);
    }
  };

  const handleReset = () => reset();

  if (hidden) return null;

  return (
    <div className="eyvi-root">
      {open && (
        <section
          id="eyvi-panel"
          className="eyvi-panel"
          role="dialog"
          aria-label="Eyvi, your AI eyewear stylist"
          aria-modal="false"
        >
          <header className="eyvi-header">
            <span className="eyvi-brand-avatar" aria-hidden="true">
              <SparkIcon className="eyvi-spark" />
            </span>
            <div className="eyvi-brand-copy">
              <strong>Eyvi</strong>
              <span>Your Personal AI Eyewear Stylist</span>
            </div>
            <div className="eyvi-header-actions">
              <button type="button" className="eyvi-icon-btn" onClick={handleReset}
                aria-label="Start a new conversation" title="New conversation">
                <RestartIcon />
              </button>
              <button type="button" className="eyvi-icon-btn" onClick={() => setOpen(false)}
                aria-label="Close Eyvi chat" title="Close">
                <CloseIcon />
              </button>
            </div>
          </header>

          <div className="eyvi-messages" ref={listRef} role="log" aria-live="polite" aria-relevant="additions">
            {messages.map((message) => (
              <Message
                key={message.id}
                message={message}
                quickActions={quickActions}
                onAction={handleAction}
                onAdd={handleAdd}
                onAsk={handleAsk}
                adding={adding}
              />
            ))}
            {sending && (
              <div className="eyvi-msg eyvi-msg-assistant">
                <span className="eyvi-msg-avatar" aria-hidden="true">E</span>
                <div className="eyvi-bubble eyvi-typing" aria-label="Eyvi is typing">
                  <span /><span /><span />
                </div>
              </div>
            )}
          </div>

          <form className="eyvi-composer" onSubmit={submit}>
            <label className="eyvi-sr-only" htmlFor="eyvi-input">Message Eyvi</label>
            <input
              id="eyvi-input"
              ref={inputRef}
              className="eyvi-input"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Ask about frames, fit, cart or orders…"
              maxLength={1000}
              autoComplete="off"
              enterKeyHint="send"
            />
            <button type="submit" className="eyvi-send" disabled={!draft.trim() || sending}
              aria-label="Send message">
              <SendIcon />
            </button>
          </form>
          <p className="eyvi-footnote">
            {support?.hours ? `Support ${support.hours} · ` : ''}
            Fit suggestions are estimates, not optical measurements.
          </p>
        </section>
      )}

      <button
        type="button"
        className={`eyvi-launcher ${open ? 'is-open' : ''}`}
        onClick={() => {
          if (!open && messages.length <= 1) {
            openWith();
          } else {
            setOpen(!open);
          }
        }}
        aria-expanded={open}
        aria-controls="eyvi-panel"
        aria-label={open ? 'Close Eyvi chat' : 'Chat with Eyvi, your AI eyewear stylist'}
      >
        <span className="eyvi-launcher-orb"><SparkIcon /></span>
        {!open && <span className="eyvi-launcher-label">Ask Eyvi</span>}
        {!open && unread > 0 && <span className="eyvi-unread">{unread}</span>}
      </button>
    </div>
  );
}
