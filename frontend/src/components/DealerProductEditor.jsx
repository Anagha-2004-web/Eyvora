import { useEffect, useState } from 'react';
import api, { getErrorMessage } from '../api/client';
import { formatCurrency } from '../utils/format';

const EMPTY_SPEC = {
  frameShape: '',
  frameMaterial: '',
  frameColor: '',
  lensType: '',
  gender: 'unisex',
  frameSize: '',
  frameWidthMm: '',
  lensWidthMm: '',
  bridgeMm: '',
  templeMm: '',
  weightGrams: '',
  tryOnScale: 1,
  tryOnOffsetY: 0,
};

function toForm(product) {
  const spec = {};
  for (const [key, fallback] of Object.entries(EMPTY_SPEC)) {
    const value = product?.spec?.[key];
    spec[key] = value === null || value === undefined ? fallback : value;
  }
  return {
    name: product?.name || '',
    description: product?.description || '',
    categoryId: product?.categoryId ? String(product.categoryId) : '',
    brandId: product?.brandId ? String(product.brandId) : '',
    price: product?.price != null ? String(product.price) : '',
    compareAtPrice: product?.compareAtPrice != null ? String(product.compareAtPrice) : '',
    stock: product?.stock != null ? String(product.stock) : '0',
    imageUrl: product?.imageUrl || '',
    active: product?.active ?? true,
    spec,
  };
}

function emptyToNull(value) {
  if (value === null || value === undefined) return null;
  const trimmed = String(value).trim();
  return trimmed === '' ? null : trimmed;
}

function numberOrNull(value) {
  if (value === null || value === undefined || String(value).trim() === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function intOrNull(value) {
  const parsed = numberOrNull(value);
  return parsed === null ? null : Math.round(parsed);
}

export function tryOnBadge(status) {
  const map = {
    approved: ['success', 'Ready'],
    pending_review: ['warn', 'In review'],
    rejected: ['danger', 'Rejected'],
    missing: ['', 'No cut-out'],
  };
  const [variant, label] = map[String(status || 'missing').toLowerCase()] || map.missing;
  return <span className={`pill ${variant}`}>{label}</span>;
}

export default function DealerProductEditor({ product, brands, categories, onClose, onSaved }) {
  const [form, setForm] = useState(() => toForm(product));
  const [detail, setDetail] = useState(product);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const isEdit = Boolean(detail?.pid);

  useEffect(() => {
    setForm(toForm(product));
    setDetail(product);
    setError('');
    setNotice('');
  }, [product]);

  const set = (key) => (event) => {
    const value = event.target.type === 'checkbox' ? event.target.checked : event.target.value;
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const setSpec = (key) => (event) => {
    setForm((prev) => ({ ...prev, spec: { ...prev.spec, [key]: event.target.value } }));
  };

  const buildPayload = () => ({
    name: form.name.trim(),
    description: emptyToNull(form.description),
    categoryId: form.categoryId ? Number(form.categoryId) : null,
    brandId: form.brandId ? Number(form.brandId) : null,
    price: numberOrNull(form.price) ?? 0,
    compareAtPrice: numberOrNull(form.compareAtPrice),
    stock: intOrNull(form.stock) ?? 0,
    imageUrl: emptyToNull(form.imageUrl),
    active: Boolean(form.active),
    spec: {
      frameShape: emptyToNull(form.spec.frameShape),
      frameMaterial: emptyToNull(form.spec.frameMaterial),
      frameColor: emptyToNull(form.spec.frameColor),
      lensType: emptyToNull(form.spec.lensType),
      gender: form.spec.gender || 'unisex',
      frameSize: emptyToNull(form.spec.frameSize),
      frameWidthMm: intOrNull(form.spec.frameWidthMm),
      lensWidthMm: intOrNull(form.spec.lensWidthMm),
      bridgeMm: intOrNull(form.spec.bridgeMm),
      templeMm: intOrNull(form.spec.templeMm),
      weightGrams: intOrNull(form.spec.weightGrams),
      tryOnOverlayUrl: detail?.spec?.tryOnOverlayUrl || null,
      tryOnScale: numberOrNull(form.spec.tryOnScale) ?? 1,
      tryOnOffsetY: numberOrNull(form.spec.tryOnOffsetY) ?? 0,
    },
  });

  const save = async (event) => {
    event.preventDefault();
    setError('');
    setNotice('');
    if (!form.name.trim()) {
      setError('Product name is required.');
      return;
    }
    const price = numberOrNull(form.price);
    const stock = intOrNull(form.stock);
    if (price === null || price <= 0) {
      setError('Enter a selling price greater than zero.');
      return;
    }
    if (stock === null || stock < 0) {
      setError('Enter a valid non-negative stock quantity.');
      return;
    }
    const compareAt = numberOrNull(form.compareAtPrice);
    if (compareAt !== null && compareAt > 0 && compareAt <= price) {
      setError('Compare-at price must be greater than the selling price.');
      return;
    }

    setSaving(true);
    try {
      const payload = buildPayload();
      const response = isEdit
        ? await api.put(`/api/dealer/products/${detail.pid}`, payload)
        : await api.post('/api/dealer/products', payload);
      setDetail(response.data);
      setForm(toForm(response.data));
      setNotice(isEdit ? 'Listing updated.' : 'Listing created. You can upload a try-on cut-out now.');
      onSaved?.(response.data);
    } catch (err) {
      setError(getErrorMessage(err, 'Could not save this listing.'));
    } finally {
      setSaving(false);
    }
  };

  const uploadCutout = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!detail?.pid) {
      setError('Save the listing before uploading a try-on cut-out.');
      return;
    }
    setError('');
    setNotice('');
    setUploading(true);
    try {
      const body = new FormData();
      body.append('file', file);
      const { data } = await api.post(`/api/dealer/products/${detail.pid}/tryon`, body);
      setDetail(data);
      setNotice('Cut-out uploaded. It is marked "In review" until a super admin approves it.');
      onSaved?.(data);
    } catch (err) {
      setError(getErrorMessage(err, 'Could not upload the try-on cut-out.'));
    } finally {
      setUploading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isEdit ? 'Edit listing' : 'Create listing'}
      style={{
        position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.55)', zIndex: 60,
        display: 'flex', justifyContent: 'center', padding: '1.5rem', overflowY: 'auto',
      }}
    >
      <div className="card" style={{ width: 'min(900px, 100%)', alignSelf: 'flex-start' }}>
        <div className="card-body">
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', alignItems: 'start' }}>
            <div>
              <h2 style={{ margin: 0 }}>{isEdit ? `Edit listing #${detail.pid}` : 'Add a new listing'}</h2>
              <p className="muted" style={{ margin: '.25rem 0 0' }}>
                Only frames you list here are sold and shipped by your shop.
              </p>
            </div>
            <button className="btn btn-secondary btn-sm" onClick={onClose} type="button">Close</button>
          </div>

          {error && <div className="alert error" style={{ marginTop: '1rem' }}>{error}</div>}
          {notice && <div className="alert success" style={{ marginTop: '1rem' }}>{notice}</div>}

          <form onSubmit={save} className="form-grid" style={{ marginTop: '1rem' }}>
            <div className="form-grid cols-2">
              <div className="field">
                <label>Product name *</label>
                <input className="input" value={form.name} onChange={set('name')} maxLength={100} />
              </div>
              <div className="field">
                <label>Brand</label>
                <select className="input" value={form.brandId} onChange={set('brandId')}>
                  <option value="">Select a brand</option>
                  {brands.map((brand) => (
                    <option key={brand.brandId} value={brand.brandId}>{brand.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-grid cols-2">
              <div className="field">
                <label>Category</label>
                <select className="input" value={form.categoryId} onChange={set('categoryId')}>
                  <option value="">Uncategorized</option>
                  {categories.map((category) => (
                    <option key={category.catId} value={category.catId}>{category.name}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Primary image URL</label>
                <input className="input" value={form.imageUrl} onChange={set('imageUrl')} placeholder="https://..." />
              </div>
            </div>

            <div className="field">
              <label>Description</label>
              <textarea value={form.description} onChange={set('description')} rows={3} />
            </div>

            <div className="form-grid cols-2">
              <div className="field">
                <label>Selling price (INR) *</label>
                <input className="input" type="number" min="0" step="0.01" value={form.price} onChange={set('price')} />
              </div>
              <div className="field">
                <label>Compare-at price (optional)</label>
                <input className="input" type="number" min="0" step="0.01" value={form.compareAtPrice} onChange={set('compareAtPrice')} />
                <span className="form-hint">Must be higher than the selling price.</span>
              </div>
            </div>

            <div className="form-grid cols-2">
              <div className="field">
                <label>Stock *</label>
                <input className="input" type="number" min="0" step="1" value={form.stock} onChange={set('stock')} />
              </div>
              <label style={{ display: 'flex', gap: '.5rem', alignItems: 'center', marginTop: '1.4rem' }}>
                <input type="checkbox" checked={Boolean(form.active)} onChange={set('active')} />
                Visible in the storefront
              </label>
            </div>

            <h3 style={{ margin: '.5rem 0 0' }}>Frame specifications</h3>
            <div className="form-grid cols-2">
              <div className="field"><label>Frame shape</label><input className="input" value={form.spec.frameShape} onChange={setSpec('frameShape')} placeholder="Rectangle, Round..." /></div>
              <div className="field"><label>Frame material</label><input className="input" value={form.spec.frameMaterial} onChange={setSpec('frameMaterial')} placeholder="Acetate, Metal..." /></div>
              <div className="field"><label>Frame colour</label><input className="input" value={form.spec.frameColor} onChange={setSpec('frameColor')} /></div>
              <div className="field"><label>Lens type</label><input className="input" value={form.spec.lensType} onChange={setSpec('lensType')} placeholder="Single vision, Blue light..." /></div>
              <div className="field">
                <label>Gender</label>
                <select className="input" value={form.spec.gender} onChange={setSpec('gender')}>
                  <option value="unisex">Unisex</option>
                  <option value="men">Men</option>
                  <option value="women">Women</option>
                  <option value="kids">Kids</option>
                </select>
              </div>
              <div className="field"><label>Frame size</label><input className="input" value={form.spec.frameSize} onChange={setSpec('frameSize')} placeholder="Medium, Large..." /></div>
              <div className="field"><label>Frame width (mm)</label><input className="input" type="number" min="1" value={form.spec.frameWidthMm} onChange={setSpec('frameWidthMm')} /></div>
              <div className="field"><label>Lens width (mm)</label><input className="input" type="number" min="1" value={form.spec.lensWidthMm} onChange={setSpec('lensWidthMm')} /></div>
              <div className="field"><label>Bridge (mm)</label><input className="input" type="number" min="1" value={form.spec.bridgeMm} onChange={setSpec('bridgeMm')} /></div>
              <div className="field"><label>Temple length (mm)</label><input className="input" type="number" min="1" value={form.spec.templeMm} onChange={setSpec('templeMm')} /></div>
              <div className="field"><label>Weight (g)</label><input className="input" type="number" min="1" value={form.spec.weightGrams} onChange={setSpec('weightGrams')} /></div>
              <div className="field">
                <label>Try-on scale</label>
                <input className="input" type="number" min="0.1" max="5" step="0.01" value={form.spec.tryOnScale} onChange={setSpec('tryOnScale')} />
              </div>
            </div>

            <div style={{ display: 'flex', gap: '.75rem', flexWrap: 'wrap' }}>
              <button className="btn btn-primary" type="submit" disabled={saving}>
                {saving ? 'Saving...' : isEdit ? 'Save changes' : 'Create listing'}
              </button>
              <button className="btn btn-secondary" type="button" onClick={onClose}>Done</button>
            </div>
          </form>

          <hr style={{ border: 0, borderTop: '1px solid var(--border)', margin: '1.5rem 0' }} />

          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
            <div>
              <h3 style={{ margin: 0 }}>Try-on cut-out {detail ? tryOnBadge(detail.tryOnStatus) : null}</h3>
              <p className="muted" style={{ margin: '.25rem 0 .75rem', fontSize: '.92rem' }}>
                Upload a front-facing transparent PNG. Customers see this overlay in virtual try-on.
              </p>
            </div>
            {detail?.tryOnAssetUrl && (
              <div style={{ background: '#fff', border: '1px solid var(--line)', borderRadius: 10, padding: '.4rem', width: 132, height: 92, display: 'grid', placeItems: 'center' }}>
                <img src={detail.tryOnAssetUrl} alt="Try-on cut-out" style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
              </div>
            )}
          </div>

          {!isEdit ? (
            <div className="alert info">Save the listing first, then upload a transparent PNG cut-out.</div>
          ) : (
            <label className="btn btn-secondary btn-sm" style={{ cursor: uploading ? 'wait' : 'pointer' }}>
              {uploading ? 'Uploading...' : detail?.tryOnAssetUrl ? 'Replace cut-out' : 'Upload cut-out'}
              <input type="file" accept="image/png,image/webp,image/jpeg" onChange={uploadCutout}
                disabled={uploading} style={{ display: 'none' }} />
            </label>
          )}

          {isEdit && (
            <p className="muted" style={{ fontSize: '.85rem', marginTop: '.6rem' }}>
              Current listing value: <strong>{formatCurrency(detail.price)}</strong> · stock {detail.stock}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
