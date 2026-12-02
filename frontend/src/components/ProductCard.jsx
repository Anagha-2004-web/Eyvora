import { Link } from 'react-router-dom';
import { formatCurrency } from '../utils/format';
import { loadRecommendedSize, sizeLabel } from '../utils/sizeRecommendation';

export default function ProductCard({ product }) {
  const priceAvailable = product.priceAvailable || Number(product.price) > 0;
  const inStock = product.inStock || Number(product.stock) > 0;
  const purchasable = product.purchasable;

  const recommended = loadRecommendedSize();
  const isRecommendedSize =
    recommended?.size && product.frameSize && product.frameSize.toLowerCase() === recommended.size.toLowerCase();

  return (
    <div className="card product-card">
      <Link to={`/products/${product.pid}`} className="product-image">
        <img src={product.imageUrl || '/placeholder.svg'} alt={product.name} loading="lazy" />
      </Link>
      <div className="product-info">
        <Link to={`/products/${product.pid}`}><h3 className="product-name">{product.name}</h3></Link>
        <div className="product-meta">{product.categoryName || 'Eyewear'}{product.frameShape ? ` · ${product.frameShape}` : ''}</div>
        <div className="price-row">
          {priceAvailable ? <span className="price">{formatCurrency(product.price)}</span> : <span className="pill warn">Price coming soon</span>}
          {product.compareAtPrice && Number(product.compareAtPrice) > Number(product.price) && priceAvailable && (
            <span className="price compare">{formatCurrency(product.compareAtPrice)}</span>
          )}
        </div>
        <div style={{ display: 'flex', gap: '.4rem', flexWrap: 'wrap', marginTop: '.2rem' }}>
          {!inStock && priceAvailable && <span className="pill danger">Out of stock</span>}
          {purchasable && <span className="pill success">Available</span>}
          {product.featured && <span className="pill">Featured</span>}
          {isRecommendedSize && (
            <span className="pill" style={{ background: '#eef8f6', color: 'var(--primary)', fontSize: '.72rem' }}>
              Recommended size
            </span>
          )}
        </div>
        <div style={{ marginTop: 'auto', paddingTop: '.5rem', display: 'flex', gap: '.5rem' }}>
          <Link to={`/products/${product.pid}`} className="btn btn-secondary btn-sm" style={{ flex: 1 }}>View</Link>
          <Link to={`/try-on?productId=${product.pid}`} className="btn btn-outline btn-sm" style={{ flex: 1 }}>Try On</Link>
        </div>
      </div>
    </div>
  );
}
