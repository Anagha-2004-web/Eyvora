import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api, { getErrorMessage } from '../api/client';
import ProductCard from '../components/ProductCard';

export default function Products() {
  const [params, setParams] = useSearchParams();
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [pageInfo, setPageInfo] = useState({ page: 0, totalPages: 0, totalElements: 0 });

  const q = params.get('q') || '';
  const categoryId = params.get('categoryId') || '';
  const sort = params.get('sort') || 'latest';
  const inStock = params.get('inStock') || '';
  const featured = params.get('featured') || '';
  const frameSize = params.get('frameSize') || '';
  const page = Number(params.get('page') || 0);

  useEffect(() => {
    api.get('/api/categories').then(({ data }) => setCategories(Array.isArray(data) ? data : [])).catch(() => {});
  }, []);

  useEffect(() => {
    let mounted = true;
    async function load() {
      setLoading(true); setError('');
      try {
        const query = new URLSearchParams();
        if (q) query.set('q', q);
        if (categoryId) query.set('categoryId', categoryId);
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
  }, [q, categoryId, sort, inStock, featured, frameSize, page]);

  const update = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    if (key !== 'page') next.set('page', '0');
    setParams(next);
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Products</h1>
          <p className="muted" style={{ margin: 0 }}>Browse eyeglasses, sunglasses, and frames from our catalog.</p>
        </div>
        <div className="muted">{pageInfo.totalElements} items</div>
      </div>

      {frameSize && (
        <div className="muted" style={{ marginBottom: '.75rem' }}>
          Showing frames matching size <strong>{frameSize}</strong>. Sizes are approximate — use virtual try-on for a
          face-based recommendation.
        </div>
      )}

      <div className="toolbar card" style={{ padding: '.75rem' }}>
        <input className="input" placeholder="Search products..." value={q}
          onChange={(e) => update('q', e.target.value)} style={{ flex: '1 1 220px' }} />
        <select value={categoryId} onChange={(e) => update('categoryId', e.target.value)}>
          <option value="">All categories</option>
          {categories.map((c) => <option key={c.catId} value={c.catId}>{c.name}</option>)}
        </select>
        <select value={sort} onChange={(e) => update('sort', e.target.value)}>
          <option value="latest">Latest</option>
          <option value="price_asc">Price: Low to High</option>
          <option value="price_desc">Price: High to Low</option>
          <option value="name_asc">Name</option>
          <option value="featured">Featured</option>
        </select>
        <select value={inStock} onChange={(e) => update('inStock', e.target.value)}>
          <option value="">Any stock</option>
          <option value="true">In stock</option>
        </select>
        <select value={featured} onChange={(e) => update('featured', e.target.value)}>
          <option value="">All</option>
          <option value="true">Featured only</option>
        </select>
        <select value={frameSize} onChange={(e) => update('frameSize', e.target.value)}>
          <option value="">Any size</option>
          <option value="XS">XS (Extra Small)</option>
          <option value="S">S (Small)</option>
          <option value="M">M (Medium)</option>
          <option value="L">L (Large)</option>
          <option value="XL">XL (Extra Large)</option>
        </select>
      </div>

      {error && <div className="alert error" style={{ marginBottom: '1rem' }}>{error}</div>}
      {loading ? <div className="spinner" /> : items.length ? (
        <>
          <div className="grid products-grid">
            {items.map((p) => <ProductCard key={p.pid} product={p} />)}
          </div>
          {pageInfo.totalPages > 1 && (
            <div style={{ display: 'flex', gap: '.5rem', justifyContent: 'center', marginTop: '1.5rem' }}>
              <button className="btn btn-secondary btn-sm" disabled={page <= 0} onClick={() => update('page', String(page - 1))}>Previous</button>
              <span className="muted" style={{ alignSelf: 'center' }}>Page {page + 1} of {pageInfo.totalPages}</span>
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
