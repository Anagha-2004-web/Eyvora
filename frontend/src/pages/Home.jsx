import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';
import ProductCard from '../components/ProductCard';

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
        setFeatured(Array.isArray(featRes.data) ? featRes.data : featRes.data?.content || []);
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

  return (
    <div>
      <section className="hero">
        <div>
          <div className="pill" style={{ marginBottom: '.75rem' }}>New: Real-time Virtual Try-On</div>
          <h1>Eyewear that fits your style — and your face.</h1>
          <p>Explore Eyvora’s curated collection of eyeglasses, sunglasses, and frames. Try them on live with your camera, then checkout securely.</p>
          <div className="hero-actions">
            <Link to="/products" className="btn btn-primary">Shop collection</Link>
            <Link to="/try-on" className="btn btn-secondary">Try on virtually</Link>
          </div>
        </div>
        <div className="hero-panel">
          {featured[0]?.imageUrl ? (
            <img src={featured[0].imageUrl} alt={featured[0].name} />
          ) : (
            <div style={{ textAlign: 'center', color: 'var(--muted)' }}>
              <div style={{ fontSize: '3rem', marginBottom: '.5rem' }}>👓</div>
              <div>Find your perfect pair</div>
            </div>
          )}
        </div>
      </section>

      {categories.length > 0 && (
        <section className="section">
          <div className="page-header"><h1 style={{ fontSize: '1.4rem' }}>Shop by category</h1></div>
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))' }}>
            {categories.map((c) => (
              <Link key={c.catId} to={`/products?categoryId=${c.catId}`} className="card" style={{ padding: '1rem' }}>
                <div style={{ fontWeight: 650 }}>{c.name}</div>
                <div className="muted" style={{ fontSize: '.9rem', marginTop: '.25rem' }}>{c.description || 'Explore styles'}</div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="section">
        <div className="page-header">
          <div>
            <h1 style={{ fontSize: '1.4rem' }}>{featured.length ? 'Featured picks' : 'Explore products'}</h1>
            <p className="muted" style={{ margin: '.25rem 0 0' }}>Handpicked styles from our catalog.</p>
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
            <Link to="/products" className="btn btn-primary" style={{ marginTop: '.5rem' }}>Browse products</Link>
          </div></div>
        )}
      </section>

      <section className="section grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
        {[{ t: 'Virtual Try-On', d: 'Use your camera to see frames on your face in real time.' },
          { t: 'Authentic catalog', d: 'Real product images and details from the Eyvora collection.' },
          { t: 'Secure checkout', d: 'Pay via Razorpay or choose Cash on Delivery.' }].map((f) => (
          <div key={f.t} className="card"><div className="card-body">
            <h3 style={{ margin: '0 0 .35rem' }}>{f.t}</h3>
            <p className="muted" style={{ margin: 0 }}>{f.d}</p>
          </div></div>
        ))}
      </section>
    </div>
  );
}
