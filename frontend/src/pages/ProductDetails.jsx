import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { getErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { formatCurrency } from '../utils/format';
import { loadRecommendedSize, sizeLabel } from '../utils/sizeRecommendation';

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

  // Frame-size selection. spec.frameSize may hold a single size ("Medium") or
  // several comma-separated options ("52, 54, 56"). The automatically
  // recommended size (from virtual try-on) is pre-selected and highlighted.
  const specSizes = product
    ? (product.spec?.frameSize || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : [];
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
    const recommended = loadRecommendedSize();
    if (recommended?.size && specSizes.includes(recommended.size)) {
      setSelectedSize(recommended.size);
    } else {
      setSelectedSize(specSizes[0]);
    }
  }, [specSizes]);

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
      <div className="muted" style={{ marginBottom: '.75rem' }}><Link to="/products">Products</Link> / {product.name}</div>
      <div className="detail">
        <div>
          <div className="gallery-main">
            {activeImage ? <img src={activeImage} alt={product.name} /> : <div className="muted">No image</div>}
          </div>
          {gallery.length > 1 && (
            <div className="thumbs">
              {gallery.map((img) => (
                <button key={img} className={`thumb ${activeImage === img ? 'active' : ''}`} onClick={() => setActiveImage(img)}>
                  <img src={img} alt="" />
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="card"><div className="card-body" style={{ display: 'grid', gap: '1rem' }}>
          <div>
            <div className="muted">{product.categoryName || 'Eyewear'}</div>
            <h1 style={{ margin: '.2rem 0 .5rem', fontSize: '1.8rem' }}>{product.name}</h1>
            <div className="price-row">
              {priceAvailable ? <span className="price" style={{ fontSize: '1.4rem' }}>{formatCurrency(product.price)}</span> : <span className="pill warn">Price not set yet</span>}
              {product.compareAtPrice && Number(product.compareAtPrice) > Number(product.price) && priceAvailable && (
                <span className="price compare">{formatCurrency(product.compareAtPrice)}</span>
              )}
            </div>
            <div style={{ display: 'flex', gap: '.4rem', marginTop: '.5rem', flexWrap: 'wrap' }}>
              {!inStock && <span className="pill danger">Out of stock</span>}
              {priceAvailable && inStock && <span className="pill success">In stock ({product.stock})</span>}
              {!priceAvailable && <span className="pill warn">Not available for purchase yet</span>}
            </div>
          </div>

          {specSizes.length > 0 && (
            <div className="field">
              <label>
                Frame size{specSizes.length === 1 ? '' : ' *'}
                {specSizes.length === 1 && <span className="muted" style={{ fontWeight: 'normal', marginLeft: '.35rem' }}>(available)</span>}
              </label>
              <div style={{ display: 'flex', gap: '.5rem', flexWrap: 'wrap', marginTop: '.35rem' }}>
                {specSizes.map((s) => {
                  const recommended = loadRecommendedSize();
                  return (
                    <label
                      key={s}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '.35rem',
                        cursor: 'pointer',
                        fontWeight: recommended?.size === s ? 700 : 500,
                        color: recommended?.size === s ? 'var(--primary)' : 'inherit',
                      }}
                    >
                      <input
                        type="radio"
                        name="frameSize"
                        checked={selectedSize === s}
                        onChange={() => setSelectedSize(s)}
                      />
                      {s}
                      {recommended?.size === s && (
                        <span className="pill" style={{ fontSize: '.7rem', marginLeft: '.2rem', background: '#eef8f6', color: 'var(--primary)' }}>
                          Recommended
                        </span>
                      )}
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          <p style={{ margin: 0, color: product.description ? 'var(--text)' : 'var(--muted)' }}>
            {product.description || 'Product description will be added soon. You can still view images and try this frame virtually.'}
          </p>

          {product.spec && (
            <div>
              <h3 style={{ margin: '0 0 .5rem', fontSize: '1rem' }}>Specifications</h3>
              <div className="grid" style={{ gridTemplateColumns: 'repeat(2, minmax(0,1fr))', gap: '.4rem .75rem', fontSize: '.95rem' }}>
                {[
                  ['Shape', product.spec.frameShape], ['Material', product.spec.frameMaterial],
                  ['Color', product.spec.frameColor], ['Lens', product.spec.lensType],
                  ['Gender', product.spec.gender], ['Size', product.spec.frameSize],
                  ['Frame width', product.spec.frameWidthMm ? `${product.spec.frameWidthMm} mm` : null],
                  ['Bridge', product.spec.bridgeMm ? `${product.spec.bridgeMm} mm` : null],
                ].filter(([, v]) => v).map(([k, v]) => (
                  <div key={k}><span className="muted">{k}:</span> <strong style={{ fontWeight: 600 }}>{v}</strong></div>
                ))}
              </div>
            </div>
          )}

          {msg && <div className={`alert ${msg.includes('Added') ? 'success' : 'error'}`}>{msg}</div>}
          {sizeError && <div className="alert error">{sizeError}</div>}

          <div style={{ display: 'flex', gap: '.75rem', flexWrap: 'wrap' }}>
            <button className="btn btn-primary" onClick={handleAddToCart} disabled={adding || !product.active}>
              {adding ? 'Adding...' : 'Add to cart'}
            </button>
            <Link to={`/try-on?productId=${product.pid}`} className="btn btn-secondary">Virtual Try-On</Link>
          </div>
          {!product.purchasable && (
            <div className="form-hint">This item can be added to cart, but checkout requires a set price and available stock. Please check back later or contact the store admin.</div>
          )}
        </div></div>
      </div>
    </div>
  );
}
