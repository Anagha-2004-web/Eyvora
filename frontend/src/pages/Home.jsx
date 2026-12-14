import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';
import ProductCard from '../components/ProductCard';
import { formatCurrency } from '../utils/format';
import { loadRecommendedSize } from '../utils/sizeRecommendation';

const CATEGORY_STYLES = ['cat-a', 'cat-b', 'cat-c', 'cat-d'];

function SparkIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8" strokeLinecap="round" />
      <circle cx="12" cy="12" r="3.2" />
    </svg>
  );
}

function RulerIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.6">
      <rect x="3" y="8" width="18" height="8" rx="2" />
      <path d="M7 8v3M11 8v4M15 8v3M19 8v4" strokeLinecap="round" />
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M12 3l7 3v5c0 4.4-2.9 8.2-7 10-4.1-1.8-7-5.6-7-10V6l7-3z" strokeLinejoin="round" />
      <path d="M9 12l2 2 4-4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function Home() {
  const [featured, setFeatured] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    async function load() {
      try {
        const [featRes, catRes] = await Promise.all([
          api.get('/api/products/featured?limit=8'),
          api.get('/api/categories'),
        ]);
        if (!mounted) return;
        let list = Array.isArray(featRes.data) ? featRes.data : featRes.data?.content || [];
        // A fresh catalogue has no is_featured rows yet. Fall back to the newest
        // products so the hero and editorial cards never render the placeholder.
        if (!list.length) {
          const fallback = await api.get('/api/products?size=4&sort=latest');
          if (!mounted) return;
          list = fallback.data?.content || [];
        }
        setFeatured(list);
        setCategories(Array.isArray(catRes.data) ? catRes.data : []);
      } catch {
        // graceful fallback
      } finally {
        if (mounted) setLoading(false);
      }
    }
    load();
    return () => { mounted = false; };
  }, []);

  const recommended = loadRecommendedSize();
  const heroProduct = featured[0] || null;
  const editorialProduct = featured[1] || featured[0] || null;

  return (
    <div>
      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow">Real-time virtual try-on</span>
          <h1>Eyewear that fits your <em>style</em> — and your face.</h1>
          <p>
            A curated collection of eyeglasses, sunglasses and frames. Try any pair on
            live with your camera, get a size recommendation from your face, and check
            out securely in minutes.
          </p>
          <div className="hero-actions">
            <Link to="/products" className="btn btn-primary btn-lg">Shop the collection <span aria-hidden="true">→</span></Link>
            <Link to="/try-on" className="btn btn-ghost btn-lg">Try on virtually</Link>
          </div>
          <div className="hero-stats">
            <div><strong>100+</strong><span>Curated frames</span></div>
            <div><strong>XS–XL</strong><span>Fit for every face</span></div>
            <div><strong>2 min</strong><span>To find your fit</span></div>
          </div>
        </div>

        <div className="hero-visual">
          <div className="hero-glow" aria-hidden="true" />
          <div className="hero-frame-card">
            <div className="hero-frame-top">
              <span className="pill accent">Featured frame</span>
              <span className="muted">{heroProduct ? `EV-${String(heroProduct.pid).padStart(3, '0')}` : 'New season'}</span>
            </div>
            <div className="hero-frame-media">
              <img
                src={heroProduct?.imageUrl || '/hero-frame.jpg'}
                alt={heroProduct?.name || 'Eyvora eyewear'}
              />
            </div>
            <div className="hero-frame-meta">
              <div>
                <div className="product-name">{heroProduct?.name || 'The Eyvora collection'}</div>
                <div className="product-meta">{heroProduct?.categoryName || 'Eyewear'}</div>
              </div>
              {heroProduct?.priceAvailable || Number(heroProduct?.price) > 0 ? (
                <span className="price">{formatCurrency(heroProduct.price)}</span>
              ) : (
                <Link to="/products" className="btn btn-outline btn-sm">Browse</Link>
              )}
            </div>
          </div>
          <div className="hero-chip hero-chip-a">
            <span className="dot" /> Face-tracked try-on
          </div>
          <div className="hero-chip hero-chip-b">
            <span className="dot accent" />
            {recommended?.size ? `Recommended size: ${recommended.size}` : 'Personal fit guide'}
          </div>
        </div>
      </section>

      {categories.length > 0 && (
        <section className="section">
          <div className="section-head">
            <div>
              <span className="eyebrow">Browse</span>
              <h2 className="section-title" style={{ marginTop: '.6rem' }}>Shop by category</h2>
            </div>
            <Link to="/products" className="btn btn-outline btn-sm">View all frames</Link>
          </div>
          <div className="category-grid">
            {categories.map((c, i) => (
              <Link
                key={c.catId}
                to={`/products?categoryId=${c.catId}`}
                className={`category-tile ${CATEGORY_STYLES[i % CATEGORY_STYLES.length]}`}
              >
                <span className="category-index" aria-hidden="true">0{i + 1}</span>
                <div>
                  <h3>{c.name}</h3>
                  <p>{c.description || 'Explore styles from the Eyvora collection.'}</p>
                </div>
                <span className="category-arrow">Explore <span aria-hidden="true">→</span></span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="section">
        <div className="section-head">
          <div>
            <span className="eyebrow">Handpicked</span>
            <h2 className="section-title" style={{ marginTop: '.6rem' }}>
              {featured.length ? 'Featured picks' : 'Explore the collection'}
            </h2>
            <p className="muted" style={{ marginTop: '.4rem' }}>
              Standout shapes and finishes, chosen for the season.
            </p>
          </div>
          <Link to="/products" className="btn btn-outline btn-sm">View all</Link>
        </div>
        {loading ? <div className="spinner" /> : featured.length ? (
          <div className="grid products-grid">
            {featured.map((p) => <ProductCard key={p.pid} product={p} />)}
          </div>
        ) : (
          <div className="card"><div className="card-body empty">
            <p>Browse our full catalog to discover eyewear styles.</p>
            <Link to="/products" className="btn btn-primary" style={{ marginTop: '.75rem' }}>Browse products</Link>
          </div></div>
        )}
      </section>

      <section className="editorial">
        <div className="editorial-media">
          <img
            src={editorialProduct?.imageUrl || '/hero-frame.jpg'}
            alt={editorialProduct?.name || 'Eyvora frames'}
          />
        </div>
        <div className="editorial-copy">
          <span className="eyebrow">The Eyvora fit</span>
          <h2>Frames that follow your face, not the other way around.</h2>
          <p>
            Our virtual try-on tracks your features in real time and suggests a frame
            size from your face width. Start with the recommended fit, then adjust it
            whenever you like — at the product page or in your cart.
          </p>
          <ul className="check-list">
            <li>Real-time landmark tracking with your camera or a photo</li>
            <li>A size recommendation from XS to XL, auto-applied at checkout</li>
            <li>Change the size at any point before you place the order</li>
          </ul>
          <Link to="/try-on" className="btn btn-primary">Start virtual try-on</Link>
        </div>
      </section>

      <section className="section">
        <div className="feature-strip">
          <div className="feature-item">
            <div className="feature-icon"><SparkIcon /></div>
            <div>
              <h3>Try before you decide</h3>
              <p>See frames on your face live, with real-time tracking and a 3D preview.</p>
            </div>
          </div>
          <div className="feature-item">
            <div className="feature-icon"><RulerIcon /></div>
            <div>
              <h3>A fit built around you</h3>
              <p>Automatic XS–XL sizing from your face, always adjustable before checkout.</p>
            </div>
          </div>
          <div className="feature-item">
            <div className="feature-icon"><ShieldIcon /></div>
            <div>
              <h3>Checkout with confidence</h3>
              <p>Secure Razorpay payments or Cash on Delivery, with clear order tracking.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="cta-band">
        <div>
          <span className="eyebrow" style={{ color: 'rgba(246,241,231,.75)' }}>Not sure where to start?</span>
          <h2 style={{ marginTop: '.7rem' }}>Let your face find the frame.</h2>
          <p>Open the virtual try-on, get your recommended size, and shop with confidence.</p>
        </div>
        <div className="cta-actions">
          <Link to="/try-on" className="btn btn-primary btn-lg">Try on now</Link>
          <Link to="/products" className="btn btn-ghost btn-lg">Browse frames</Link>
        </div>
      </section>
    </div>
  );
}
