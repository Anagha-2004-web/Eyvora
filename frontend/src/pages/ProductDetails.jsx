import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { getErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { formatCurrency } from '../utils/format';
import {
  hasConfiguredSizes,
  loadRecommendedSize,
  parseFrameSizes,
  sizeLabel,
  sizeMm,
} from '../utils/sizeRecommendation';

export default function ProductDetails() {
  const { pid } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const { addItem } = useCart();
  const [product, setProduct] = useState(null);
  const [activeImage, setActiveImage] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [adding, setAdding] = useState(false);

  // Frame-size selection. spec.frameSize may hold a single size ("M") or
  // several comma-separated options ("M, L, XL"). The automatically
  // recommended size (from virtual try-on) is pre-selected and highlighted.
  const sizeSpec = product?.spec?.frameSize || '';
  const sizesConfigured = hasConfiguredSizes(sizeSpec);
  const specSizes = useMemo(() => parseFrameSizes(sizeSpec), [sizeSpec]);
  const recommended = loadRecommendedSize();
  const recommendedSize = recommended?.size || '';
  const [selectedSize, setSelectedSize] = useState('');
  const [sizeError, setSizeError] = useState('');

  useEffect(() => {
    if (!specSizes.length) {
      setSelectedSize('');
      return;
    }
    if (specSizes.length === 1) {
      setSelectedSize(specSizes[0]);
      return;
    }
    if (recommendedSize && specSizes.includes(recommendedSize)) {
      setSelectedSize(recommendedSize);
      return;
    }
    // Products without real size data expose the standard ladder only as a
    // convenience. Never pre-select XS (or any other guess) for them — that
    // used to look like a recommendation even when no measurement existed.
    setSelectedSize(sizesConfigured ? specSizes[0] : '');
  }, [specSizes, recommendedSize, sizesConfigured]);

  useEffect(() => {
    let mounted = true;
    async function load() {
      setLoading(true); setError('');
      try {
        const { data } = await api.get(`/api/products/${pid}`);
        if (!mounted) return;
        setProduct(data);
        const gallery = data.gallery?.length ? data.gallery : (data.imageUrl ? [data.imageUrl] : []);
        setActiveImage(gallery[0] || '');
      } catch (e) {
        if (mounted) setError(getErrorMessage(e, 'Product not found.'));
      } finally {
        if (mounted) setLoading(false);
      }
    }
    load();
    return () => { mounted = false; };
  }, [pid]);

  const handleAddToCart = async () => {
    if (!isAuthenticated) return navigate('/login', { state: { from: { pathname: `/products/${pid}` } } });
    if (specSizes.length > 0 && !selectedSize) {
      setSizeError('Choose a frame size before adding to cart.');
      return;
    }
    setSizeError('');
    setAdding(true); setMsg('');
    try {
      await addItem(product.pid, 1, selectedSize || undefined);
      setMsg('Added to cart.');
    } catch (e) {
      setMsg(getErrorMessage(e, 'Could not add to cart.'));
    } finally {
      setAdding(false);
    }
  };

  if (loading) return <div className="spinner" />;
  if (error) return <div className="alert error">{error}</div>;
  if (!product) return null;

  const gallery = product.gallery?.length ? product.gallery : (product.imageUrl ? [product.imageUrl] : []);
  const priceAvailable = product.priceAvailable || Number(product.price) > 0;
  const inStock = product.inStock || Number(product.stock) > 0;

  return (
    <div>
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link to="/">Home</Link>
        <span className="sep">/</span>
        <Link to="/products">Products</Link>
        <span className="sep">/</span>
        <span>{product.name}</span>
      </nav>

      <div className="detail">
        <div>
          <div className="gallery-main">
            {activeImage ? <img src={activeImage} alt={product.name} /> : <div className="muted">No image</div>}
          </div>
          {gallery.length > 1 && (
            <div className="thumbs">
              {gallery.map((img) => (
                <button
                  key={img}
                  type="button"
                  className={`thumb ${activeImage === img ? 'active' : ''}`}
                  onClick={() => setActiveImage(img)}
                  aria-label="View product image"
                >
                  <img src={img} alt="" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-body detail-info">
            <div>
              <div className="product-meta">{product.categoryName || 'Eyewear'}</div>
              <h1 className="detail-title">{product.name}</h1>
              {product.dealerName && (
                <div className="muted" style={{ marginTop: '.35rem', fontSize: '.92rem' }}>
                  Sold by <strong style={{ color: 'var(--text)' }}>{product.dealerName}</strong>
                  {product.dealerCity ? ` · ${product.dealerCity}` : ''}
                  <span className="pill" style={{ marginLeft: '.5rem' }}>Marketplace seller</span>
                </div>
              )}
              <div className="price-row">
                {priceAvailable
                  ? <span className="price" style={{ fontSize: '1.5rem' }}>{formatCurrency(product.price)}</span>
                  : <span className="pill warn">Price not set yet</span>}
                {product.compareAtPrice && Number(product.compareAtPrice) > Number(product.price) && priceAvailable && (
                  <span className="price compare">{formatCurrency(product.compareAtPrice)}</span>
                )}
              </div>
              <div style={{ display: 'flex', gap: '.4rem', marginTop: '.6rem', flexWrap: 'wrap' }}>
                {!inStock && <span className="pill danger">Out of stock</span>}
                {priceAvailable && inStock && <span className="pill success">In stock ({product.stock})</span>}
                {!priceAvailable && <span className="pill warn">Not available for purchase yet</span>}
              </div>
            </div>

            {specSizes.length > 0 && (
              <div className="field">
                <label>
                  Frame size{specSizes.length === 1 ? '' : ' *'}
                  {specSizes.length === 1 && <span className="muted" style={{ fontWeight: 500, marginLeft: '.35rem', textTransform: 'none', letterSpacing: 0 }}>(only option)</span>}
                  {!sizesConfigured && <span className="muted" style={{ fontWeight: 500, marginLeft: '.35rem', textTransform: 'none', letterSpacing: 0 }}>(standard sizes)</span>}
                </label>
                <div className="size-options" role="radiogroup" aria-label="Frame size">
                  {specSizes.map((s) => (
                    <label
                      key={s}
                      className={`size-option ${selectedSize === s ? 'is-selected' : ''}`}
                      title={`${sizeLabel(s)} · ${sizeMm(s)}`}
                    >
                      <input
                        type="radio"
                        name="frameSize"
                        value={s}
                        checked={selectedSize === s}
                        onChange={() => { setSelectedSize(s); setSizeError(''); }}
                      />
                      <span>{s}</span>
                      {recommendedSize === s && <span className="size-badge">Recommended</span>}
                    </label>
                  ))}
                </div>
                {recommendedSize && specSizes.includes(recommendedSize) ? (
                  <div className="size-note">
                    <span>✦</span>
                    <span>
                      <strong>{recommendedSize}</strong> was pre-selected from your virtual try-on.
                      You can choose any size before adding to cart.
                    </span>
                  </div>
                ) : (
                  <div className="form-hint" style={{ marginTop: '.35rem' }}>
                    Not sure? <Link to={`/try-on?productId=${product.pid}`} style={{ color: 'var(--primary)', fontWeight: 700 }}>Try this frame on</Link> to get a size recommendation.
                  </div>
                )}
              </div>
            )}

            <p style={{ color: product.description ? 'var(--text)' : 'var(--muted)', lineHeight: 1.65 }}>
              {product.description || 'Product description will be added soon. You can still view images and try this frame virtually.'}
            </p>

            {product.spec && (
              <div>
                <h3 style={{ margin: '0 0 .6rem', fontSize: '1.05rem' }}>Specifications</h3>
                <div className="spec-grid">
                  {[
                    ['Shape', product.spec.frameShape], ['Material', product.spec.frameMaterial],
                    ['Color', product.spec.frameColor], ['Lens', product.spec.lensType],
                    ['Gender', product.spec.gender], ['Size', product.spec.frameSize],
                    ['Frame width', product.spec.frameWidthMm ? `${product.spec.frameWidthMm} mm` : null],
                    ['Bridge', product.spec.bridgeMm ? `${product.spec.bridgeMm} mm` : null],
                  ].filter(([, v]) => v).map(([k, v]) => (
                    <div key={k}><span className="spec-key">{k}</span><br /><span className="spec-val">{v}</span></div>
                  ))}
                </div>
              </div>
            )}

            {msg && <div className={`alert ${msg.includes('Added') ? 'success' : 'error'}`}>{msg}</div>}
            {sizeError && <div className="alert error">{sizeError}</div>}

            <div style={{ display: 'grid', gap: '.65rem' }}>
              <button className="btn btn-primary btn-lg btn-block" onClick={handleAddToCart} disabled={adding || !product.active}>
                {adding ? 'Adding…' : 'Add to cart'}
              </button>
              <Link to={`/try-on?productId=${product.pid}`} className="btn btn-outline btn-block">
                Virtual try-on
              </Link>
            </div>

            <div className="trust-row">
              <span>Free shipping over ₹2,000</span>
              <span>14-day returns</span>
              <span>Secure checkout</span>
            </div>

            {!product.purchasable && (
              <div className="form-hint">
                This item can be added to cart, but checkout requires a set price and available stock.
                Please check back later or contact the store admin.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
