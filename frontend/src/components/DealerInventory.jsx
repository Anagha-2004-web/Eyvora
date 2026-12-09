import { useEffect, useState } from 'react';
import api, { getErrorMessage } from '../api/client';
import DealerProductEditor, { tryOnBadge } from './DealerProductEditor';
import { formatCurrency } from '../utils/format';

export default function DealerInventory({ brands, categories, onChanged }) {
  const [products, setProducts] = useState([]);
  const [q, setQ] = useState('');
  const [activeFilter, setActiveFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorProduct, setEditorProduct] = useState(null);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ size: '100' });
      if (q.trim()) params.set('q', q.trim());
      if (activeFilter !== '') params.set('active', activeFilter);
      const { data } = await api.get(`/api/dealer/products?${params.toString()}`);
      setProducts(data?.content || []);
    } catch (err) {
      setError(getErrorMessage(err, 'Could not load your inventory.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const openEditor = async (product) => {
    setError('');
    setNotice('');
    if (!product) {
      setEditorProduct(null);
      setEditorOpen(true);
      return;
    }
    try {
      const { data } = await api.get(`/api/dealer/products/${product.pid}`);
      setEditorProduct(data);
      setEditorOpen(true);
    } catch (err) {
      setError(getErrorMessage(err, 'Could not open this listing.'));
    }
  };

  const onSaved = async (saved) => {
    await load();
    onChanged?.();
    if (saved?.pid) setEditorProduct(saved);
  };

  const toggleActive = async (product) => {
    setError('');
    setNotice('');
    try {
      await api.patch(`/api/dealer/products/${product.pid}/status`, { active: !product.active });
      setNotice(`"${product.name}" is now ${product.active ? 'hidden' : 'visible'} in the store.`);
      await load();
      onChanged?.();
    } catch (err) {
      setError(getErrorMessage(err, 'Could not update the listing.'));
    }
  };

  return (
    <div>
      {error && <div className="alert error" style={{ marginBottom: '1rem' }}>{error}</div>}
      {notice && <div className="alert success" style={{ marginBottom: '1rem' }}>{notice}</div>}

      <div className="toolbar">
        <div className="field" style={{ minWidth: 230, flex: '1 1 240px' }}>
          <label>Search your catalogue</label>
          <input className="input" value={q} onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') load(); }}
            placeholder="Frame name, shape, colour..." />
        </div>
        <div className="field" style={{ minWidth: 160 }}>
          <label>Visibility</label>
          <select className="input" value={activeFilter} onChange={(e) => setActiveFilter(e.target.value)}>
            <option value="">All listings</option>
            <option value="true">Visible</option>
            <option value="false">Hidden</option>
          </select>
        </div>
        <div style={{ display: 'flex', gap: '.5rem', marginTop: '1.1rem', flexWrap: 'wrap' }}>
          <button className="btn btn-secondary btn-sm" type="button" onClick={load}>Apply</button>
          <button className="btn btn-primary btn-sm" type="button" onClick={() => openEditor(null)}>Add listing</button>
        </div>
      </div>

      {loading ? <div className="spinner" /> : (
        <div className="card"><div className="table-wrap"><table>
          <thead><tr><th>ID</th><th>Frame</th><th>Brand</th><th>Price</th><th>Stock</th><th>Visibility</th><th>Try-on</th><th>Actions</th></tr></thead>
          <tbody>
            {products.map((product) => (
              <tr key={product.pid}>
                <td>{product.pid}</td>
                <td style={{ maxWidth: 330 }}>
                  <div style={{ display: 'flex', gap: '.65rem', alignItems: 'center' }}>
                    {product.imageUrl
                      ? <img src={product.imageUrl} alt="" style={{ width: 46, height: 46, objectFit: 'contain', background: '#fff', borderRadius: 8 }} />
                      : <span className="pill">No image</span>}
                    <div>
                      <div>{product.name}</div>
                      <div className="muted" style={{ fontSize: '.8rem' }}>
                        {product.categoryName || 'Uncategorized'}{product.frameSize ? ` · ${product.frameSize}` : ''}
                      </div>
                    </div>
                  </div>
                </td>
                <td>{product.brandName || '-'}</td>
                <td>{formatCurrency(product.price)}</td>
                <td style={{ color: Number(product.stock) <= 3 ? 'var(--danger)' : undefined }}>
                  {product.stock}
                </td>
                <td><span className={product.active ? 'pill success' : 'pill warn'}>{product.active ? 'Visible' : 'Hidden'}</span></td>
                <td>{tryOnBadge(product.tryOnStatus)}</td>
                <td>
                  <div style={{ display: 'flex', gap: '.4rem', flexWrap: 'wrap' }}>
                    <button className="btn btn-secondary btn-sm" onClick={() => openEditor(product)}>Edit</button>
                    <button className="btn btn-outline btn-sm" onClick={() => toggleActive(product)}>
                      {product.active ? 'Hide' : 'Show'}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {!products.length && <tr><td colSpan="8" className="empty">No listings match this view. Add your first frame to start selling.</td></tr>}
          </tbody>
        </table></div></div>
      )}

      {editorOpen && (
        <DealerProductEditor
          product={editorProduct}
          brands={brands}
          categories={categories}
          onClose={() => { setEditorOpen(false); setEditorProduct(null); }}
          onSaved={onSaved}
        />
      )}
    </div>
  );
}
