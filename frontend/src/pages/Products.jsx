import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api, { getErrorMessage } from '../api/client';
import ProductCard from '../components/ProductCard';

function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3.5-3.5" strokeLinecap="round" />
    </svg>
  );
}

export default function Products() {
  const [params, setParams] = useSearchParams();
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);
  const [dealers, setDealers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [pageInfo, setPageInfo] = useState({ page: 0, totalPages: 0, totalElements: 0 });

  const q = params.get('q') || '';
  const categoryId = params.get('categoryId') || '';
  const brandId = params.get('brandId') || '';
  const city = params.get('city') || '';
  const sort = params.get('sort') || 'latest';
  const inStock = params.get('inStock') || '';
  const featured = params.get('featured') || '';
  const frameSize = params.get('frameSize') || '';
  const page = Number(params.get('page') || 0);

  useEffect(() => {
    api.get('/api/categories').then(({ data }) => setCategories(Array.isArray(data) ? data : [])).catch(() => {});
    api.get('/api/brands').then(({ data }) => setBrands(Array.isArray(data) ? data : [])).catch(() => {});
    api.get('/api/dealers').then(({ data }) => setDealers(Array.isArray(data) ? data : [])).catch(() => {});
  }, []);

  useEffect(() => {
    let mounted = true;
    async function load() {
      setLoading(true); setError('');
      try {
        const query = new URLSearchParams();
        if (q) query.set('q', q);
        if (categoryId) query.set('categoryId', categoryId);
        if (brandId) query.set('brandId', brandId);
        if (city) query.set('city', city);
        if (sort) query.set('sort', sort);
        if (inStock) query.set('inStock', inStock);
        if (featured) query.set('featured', featured);
        if (frameSize) query.set('frameSize', frameSize);
        query.set('page', String(page));
        query.set('size', '12');
        const { data } = await api.get(`/api/products?${query.toString()}`);
        if (!mounted) return;
        const content = data?.content || data || [];
        setItems(content);
        setPageInfo({ page: data?.page ?? 0, totalPages: data?.totalPages ?? 1, totalElements: data?.totalElements ?? content.length });
      } catch (e) {
        if (mounted) setError(getErrorMessage(e, 'Failed to load products.'));
      } finally {
        if (mounted) setLoading(false);
      }
    }
    load();
    return () => { mounted = false; };
  }, [q, categoryId, brandId, city, sort, inStock, featured, frameSize, page]);

  const update = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    if (key !== 'page') next.set('page', '0');
    setParams(next);
  };

  const hasFilters = Boolean(q || categoryId || brandId || city || inStock || featured || frameSize);

  return (
    <div>
      <div className="page-header">
        <div>
          <span className="eyebrow">The collection</span>
          <h1 style={{ marginTop: '.6rem' }}>Find your frame</h1>
          <p className="muted" style={{ marginTop: '.35rem' }}>
            Eyeglasses, sunglasses and frames — with real-time virtual try-on.
          </p>
        </div>
        <div className="muted"><strong style={{ color: 'var(--text)' }}>{pageInfo.totalElements}</strong> frames</div>
      </div>

      <div className="filter-bar">
        <label className="filter-search">
          <span className="sr-only">Search products</span>
          <SearchIcon />
          <input
            className="input"
            placeholder="Search frames, shapes, colours…"
            value={q}
            onChange={(e) => update('q', e.target.value)}
          />
        </label>
        <select value={categoryId} onChange={(e) => update('categoryId', e.target.value)} aria-label="Category">
          <option value="">All categories</option>
          {categories.map((c) => <option key={c.catId} value={c.catId}>{c.name}</option>)}
        </select>
        <select value={brandId} onChange={(e) => update('brandId', e.target.value)} aria-label="Brand">
          <option value="">All brands</option>
          {brands.map((b) => <option key={b.brandId} value={b.brandId}>{b.name}</option>)}
        </select>
        <select value={city} onChange={(e) => update('city', e.target.value)} aria-label="Shop city">
          <option value="">All cities</option>
          {dealers.map((d) => <option key={d.dealerId} value={d.city}>{d.city}</option>)}
        </select>
        <select value={sort} onChange={(e) => update('sort', e.target.value)} aria-label="Sort">
          <option value="latest">Latest</option>
          <option value="price_asc">Price: Low to High</option>
          <option value="price_desc">Price: High to Low</option>
          <option value="name_asc">Name</option>
          <option value="featured">Featured</option>
        </select>
        <select value={inStock} onChange={(e) => update('inStock', e.target.value)} aria-label="Availability">
          <option value="">Any stock</option>
          <option value="true">In stock</option>
        </select>
        <select value={featured} onChange={(e) => update('featured', e.target.value)} aria-label="Featured">
          <option value="">All frames</option>
          <option value="true">Featured only</option>
        </select>
        <select value={frameSize} onChange={(e) => update('frameSize', e.target.value)} aria-label="Frame size">
          <option value="">Any size</option>
          <option value="XS">XS — Extra Small</option>
          <option value="S">S — Small</option>
          <option value="M">M — Medium</option>
          <option value="L">L — Large</option>
          <option value="XL">XL — Extra Large</option>
        </select>
      </div>

      {frameSize && (
        <div className="alert info" style={{ marginBottom: '1.25rem' }}>
          Showing frames matching size <strong>{frameSize}</strong>. Sizes are approximate — use virtual
          try-on for a face-based recommendation.
        </div>
      )}
      {hasFilters && (
        <div className="results-bar">
          <span>Filters applied</span>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => setParams(new URLSearchParams())}
          >
            Clear filters
          </button>
        </div>
      )}

      {error && <div className="alert error" style={{ marginBottom: '1rem' }}>{error}</div>}
      {loading ? <div className="spinner" /> : items.length ? (
        <>
          <div className="grid products-grid">
            {items.map((p) => <ProductCard key={p.pid} product={p} />)}
          </div>
          {pageInfo.totalPages > 1 && (
            <div style={{ display: 'flex', gap: '.5rem', justifyContent: 'center', alignItems: 'center', marginTop: '2rem' }}>
              <button className="btn btn-secondary btn-sm" disabled={page <= 0} onClick={() => update('page', String(page - 1))}>Previous</button>
              <span className="muted">Page {page + 1} of {pageInfo.totalPages}</span>
              <button className="btn btn-secondary btn-sm" disabled={page + 1 >= pageInfo.totalPages} onClick={() => update('page', String(page + 1))}>Next</button>
            </div>
          )}
        </>
      ) : (
        <div className="card"><div className="card-body empty">No products found. Try adjusting your filters.</div></div>
      )}
    </div>
  );
}
