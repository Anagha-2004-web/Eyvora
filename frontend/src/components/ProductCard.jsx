import { Link } from 'react-router-dom';
import { formatCurrency } from '../utils/format';
import { loadRecommendedSize } from '../utils/sizeRecommendation';

export default function ProductCard({ product }) {
  const priceAvailable = product.priceAvailable || Number(product.price) > 0;
  const inStock = product.inStock || Number(product.stock) > 0;
  const purchasable = product.purchasable;

  const recommended = loadRecommendedSize();
  const isRecommendedSize =
    recommended?.size &&
    product.frameSize &&
    product.frameSize.toLowerCase().includes(recommended.size.toLowerCase());

  const sizeOptions = String(product.frameSize || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  return (
    <div className="card product-card">
      <Link to={`/products/${product.pid}`} className="product-image">
        <img src={product.imageUrl || '/placeholder.svg'} alt={product.name} loading="lazy" />
        <div className="product-badges">
          {!inStock && priceAvailable && <span className="pill danger">Out of stock</span>}
          {purchasable && <span className="pill success">Available</span>}
          {product.featured && <span className="pill">Featured</span>}
        </div>
        {isRecommendedSize && (
          <span className="product-ribbon pill accent">Recommended for you</span>
        )}
      </Link>
      <div className="product-info">
        <div className="product-meta">
          {product.categoryName || 'Eyewear'}{product.frameShape ? ` · ${product.frameShape}` : ''}
        </div>
        <Link to={`/products/${product.pid}`}>
          <h3 className="product-name">{product.name}</h3>
        </Link>
        <div className="price-row">
          {priceAvailable
            ? <span className="price">{formatCurrency(product.price)}</span>
            : <span className="pill warn">Price coming soon</span>}
          {product.compareAtPrice && Number(product.compareAtPrice) > Number(product.price) && priceAvailable && (
            <span className="price compare">{formatCurrency(product.compareAtPrice)}</span>
          )}
        </div>
        {product.dealerName && (
          <div className="sold-by muted" style={{ fontSize: '.82rem', marginTop: '.35rem' }}>
            Sold by <strong style={{ color: 'var(--text)' }}>{product.dealerName}</strong>
            {product.dealerCity ? ` · ${product.dealerCity}` : ''}
          </div>
        )}
        {sizeOptions.length > 0 && (
          <div className="size-hint">Sizes: {sizeOptions.join(' · ')}</div>
        )}
        <div className="product-actions">
          <Link to={`/products/${product.pid}`} className="btn btn-secondary btn-sm">View details</Link>
          <Link to={`/try-on?productId=${product.pid}`} className="btn btn-outline btn-sm">Try on</Link>
        </div>
      </div>
    </div>
  );
}
