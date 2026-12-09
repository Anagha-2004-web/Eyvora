import { useEffect, useMemo, useState } from 'react';
import api, { getErrorMessage } from '../api/client';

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
  tryOnOverlayUrl: '',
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
    price: product?.price != null ? String(product.price) : '0',
    compareAtPrice: product?.compareAtPrice != null ? String(product.compareAtPrice) : '',
    stock: product?.stock != null ? String(product.stock) : '0',
    imageUrl: product?.imageUrl || '',
    active: product?.active ?? true,
    featured: product?.featured ?? false,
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

export default function AdminProductEditor({ product, categories, brands = [], onClose, onSaved }) {
  const [form, setForm] = useState(() => toForm(product));
  const [detail, setDetail] = useState(product);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [imageAlt, setImageAlt] = useState('');
  const [imageBusy, setImageBusy] = useState(false);

  const isEdit = Boolean(detail?.pid);

  useEffect(() => {
    setForm(toForm(product));
    setDetail(product);
  }, [product]);

  const records = useMemo(() => detail?.imageRecords || [], [detail]);

  const set = (key) => (event) => {
    const value = event.target.type === 'checkbox' ? event.target.checked : event.target.value;
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const setSpec = (key) => (event) => {
    const value = event.target.value;
    setForm((prev) => ({ ...prev, spec: { ...prev.spec, [key]: value } }));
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
    featured: Boolean(form.featured),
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
      tryOnOverlayUrl: emptyToNull(form.spec.tryOnOverlayUrl),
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
    if (price === null || price < 0) {
      setError('Enter a valid non-negative price.');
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
        ? await api.put(`/api/admin/products/${detail.pid}`, payload)
        : await api.post('/api/admin/products', payload);
      setDetail(response.data);
      setForm(toForm(response.data));
      setNotice(isEdit ? 'Product updated.' : 'Product created. You can now add gallery images.');
      onSaved?.(response.data);
    } catch (err) {
      setError(getErrorMessage(err, 'Could not save product.'));
    } finally {
      setSaving(false);
    }
  };

  const addImage = async () => {
    if (!detail?.pid) {
      setError('Save the product before adding gallery images.');
      return;
    }
    if (!imageUrl.trim()) {
      setError('Enter an image URL.');
      return;
    }
    setError('');
    setNotice('');
    setImageBusy(true);
    try {
      const { data } = await api.post(`/api/admin/products/${detail.pid}/images`, {
        imageUrl: imageUrl.trim(),
        altText: emptyToNull(imageAlt),
      });
      setDetail(data);
      setImageUrl('');
      setImageAlt('');
      setNotice('Gallery image added.');
      onSaved?.(data);
    } catch (err) {
      setError(getErrorMessage(err, 'Could not add image.'));
    } finally {
      setImageBusy(false);
    }
  };

  const removeImage = async (imageId) => {
    if (!detail?.pid) return;
    if (!window.confirm('Remove this gallery image?')) return;
    setError('');
    setNotice('');
    setImageBusy(true);
    try {
      const { data } = await api.delete(`/api/admin/products/${detail.pid}/images/${imageId}`);
      setDetail(data);
      setNotice('Gallery image removed.');
      onSaved?.(data);
    } catch (err) {
      setError(getErrorMessage(err, 'Could not remove image.'));
    } finally {
      setImageBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isEdit ? 'Edit product' : 'Create product'}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 23, 42, 0.55)',
        zIndex: 60,
        display: 'flex',
        justifyContent: 'center',
        padding: '1.5rem',
        overflowY: 'auto',
      }}
    >
      <div className="card" style={{ width: 'min(940px, 100%)', alignSelf: 'flex-start' }}>
        <div className="card-body">
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', alignItems: 'start' }}>
            <div>
              <h2 style={{ margin: 0 }}>{isEdit ? `Edit product #${detail.pid}` : 'Create product'}</h2>
              <p className="muted" style={{ margin: '.25rem 0 0' }}>
                Prices, stock, descriptions, specs and images are stored exactly as entered — no placeholder data.
              </p>
            </div>
            <button className="btn btn-secondary btn-sm" onClick={onClose} type="button">Close</button>
          </div>

          {error && <div className="alert error" style={{ marginTop: '1rem' }}>{error}</div>}
          {notice && <div className="alert success" style={{ marginTop: '1rem' }}>{notice}</div>}

          <form onSubmit={save} className="form-grid" style={{ marginTop: '1rem' }}>
            <div className="form-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))' }}>
              <div className="field">
                <label>Name *</label>
                <input className="input" value={form.name} onChange={set('name')} maxLength={100} />
              </div>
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
                <label>Brand</label>
                <select className="input" value={form.brandId} onChange={set('brandId')}>
                  <option value="">No brand</option>
                  {brands.map((brand) => (
                    <option key={brand.brandId} value={brand.brandId}>{brand.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="field">
              <label>Description</label>
              <textarea value={form.description} onChange={set('description')} rows={3} />
            </div>

            <div className="form-grid cols-2">
              <div className="field">
                <label>Price (₹) *</label>
                <input className="input" type="number" min="0" step="0.01" value={form.price} onChange={set('price')} />
              </div>
              <div className="field">
                <label>Compare-at price (₹, optional)</label>
                <input className="input" type="number" min="0" step="0.01" value={form.compareAtPrice} onChange={set('compareAtPrice')} />
                <span className="form-hint">Must be higher than the selling price; leave blank for no offer.</span>
              </div>
            </div>

            <div className="form-grid cols-2">
              <div className="field">
                <label>Stock *</label>
                <input className="input" type="number" min="0" step="1" value={form.stock} onChange={set('stock')} />
              </div>
              <div className="field">
                <label>Primary image URL</label>
                <input className="input" value={form.imageUrl} onChange={set('imageUrl')} placeholder="https://..." />
                <span className="form-hint">This updates products.image_url. Existing images are never deleted automatically.</span>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '1.25rem', flexWrap: 'wrap' }}>
              <label style={{ display: 'flex', gap: '.5rem', alignItems: 'center' }}>
                <input type="checkbox" checked={Boolean(form.active)} onChange={set('active')} /> Active (visible in store)
              </label>
              <label style={{ display: 'flex', gap: '.5rem', alignItems: 'center' }}>
                <input type="checkbox" checked={Boolean(form.featured)} onChange={set('featured')} /> Featured on home
              </label>
            </div>

            <h3 style={{ margin: '.5rem 0 0' }}>Specifications</h3>
            <div className="form-grid cols-2">
              <div className="field"><label>Frame shape</label><input className="input" value={form.spec.frameShape} onChange={setSpec('frameShape')} placeholder="Rectangle, Round…" /></div>
              <div className="field"><label>Frame material</label><input className="input" value={form.spec.frameMaterial} onChange={setSpec('frameMaterial')} placeholder="Acetate, Metal…" /></div>
              <div className="field"><label>Frame color</label><input className="input" value={form.spec.frameColor} onChange={setSpec('frameColor')} /></div>
              <div className="field"><label>Lens type</label><input className="input" value={form.spec.lensType} onChange={setSpec('lensType')} placeholder="Single vision, Blue light…" /></div>
              <div className="field">
                <label>Gender</label>
                <select className="input" value={form.spec.gender} onChange={setSpec('gender')}>
                  <option value="unisex">Unisex</option>
                  <option value="men">Men</option>
                  <option value="women">Women</option>
                  <option value="kids">Kids</option>
                </select>
              </div>
              <div className="field"><label>Frame size</label><input className="input" value={form.spec.frameSize} onChange={setSpec('frameSize')} placeholder="Medium, Large…" /></div>
              <div className="field"><label>Frame width (mm)</label><input className="input" type="number" min="1" value={form.spec.frameWidthMm} onChange={setSpec('frameWidthMm')} /></div>
              <div className="field"><label>Lens width (mm)</label><input className="input" type="number" min="1" value={form.spec.lensWidthMm} onChange={setSpec('lensWidthMm')} /></div>
              <div className="field"><label>Bridge (mm)</label><input className="input" type="number" min="1" value={form.spec.bridgeMm} onChange={setSpec('bridgeMm')} /></div>
              <div className="field"><label>Temple length (mm)</label><input className="input" type="number" min="1" value={form.spec.templeMm} onChange={setSpec('templeMm')} /></div>
              <div className="field"><label>Weight (g)</label><input className="input" type="number" min="1" value={form.spec.weightGrams} onChange={setSpec('weightGrams')} /></div>
              <div className="field">
                <label>Try-On overlay URL (optional)</label>
                <input className="input" value={form.spec.tryOnOverlayUrl} onChange={setSpec('tryOnOverlayUrl')} placeholder="Transparent PNG recommended" />
                <span className="form-hint">When blank, the primary image is used with automatic white-background removal.</span>
              </div>
              <div className="field">
                <label>Try-On scale</label>
                <input className="input" type="number" min="0.1" max="5" step="0.01" value={form.spec.tryOnScale} onChange={setSpec('tryOnScale')} />
              </div>
              <div className="field">
                <label>Try-On vertical offset</label>
                <input className="input" type="number" min="-1" max="1" step="0.01" value={form.spec.tryOnOffsetY} onChange={setSpec('tryOnOffsetY')} />
              </div>
            </div>

            <div style={{ display: 'flex', gap: '.75rem', flexWrap: 'wrap' }}>
              <button className="btn btn-primary" type="submit" disabled={saving}>
                {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Create product'}
              </button>
              <button className="btn btn-secondary" type="button" onClick={onClose}>Done</button>
            </div>
          </form>

          <hr style={{ border: 0, borderTop: '1px solid var(--border)', margin: '1.5rem 0' }} />

          <h3 style={{ margin: 0 }}>Gallery images</h3>
          <p className="muted" style={{ margin: '.25rem 0 .75rem', fontSize: '.92rem' }}>
            Extra images are stored in the additive product_images table. The primary image above is always shown first.
          </p>

          {!isEdit ? (
            <div className="alert info">Save the product first to manage its gallery.</div>
          ) : (
            <>
              {records.length > 0 ? (
                <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))' }}>
                  {records.map((image) => (
                    <div key={image.imageId} className="card" style={{ padding: '.5rem' }}>
                      <div style={{ background: '#fff', borderRadius: 8, padding: '.25rem', height: 90, display: 'grid', placeItems: 'center' }}>
                        <img src={image.imageUrl} alt={image.altText || ''} style={{ maxHeight: 84, objectFit: 'contain' }} />
                      </div>
                      <div className="muted" style={{ fontSize: '.78rem', margin: '.35rem 0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={image.imageUrl}>
                        {image.altText || image.imageUrl}
                      </div>
                      <button className="btn btn-danger btn-sm" type="button" onClick={() => removeImage(image.imageId)} disabled={imageBusy}>Remove</button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="muted" style={{ fontSize: '.92rem' }}>No additional gallery images yet.</div>
              )}

              <div className="form-grid cols-2" style={{ marginTop: '.75rem' }}>
                <div className="field">
                  <label>Image URL</label>
                  <input className="input" value={imageUrl} onChange={(event) => setImageUrl(event.target.value)} placeholder="https://..." />
                </div>
                <div className="field">
                  <label>Alt text (optional)</label>
                  <input className="input" value={imageAlt} onChange={(event) => setImageAlt(event.target.value)} />
                </div>
              </div>
              <div style={{ marginTop: '.5rem' }}>
                <button className="btn btn-secondary btn-sm" type="button" onClick={addImage} disabled={imageBusy}>
                  {imageBusy ? 'Working…' : 'Add gallery image'}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
