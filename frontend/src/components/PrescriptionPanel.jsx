import { useEffect, useState } from 'react';
import api, { getErrorMessage } from '../api/client';
import PrescriptionForm from './PrescriptionForm';
import {
  EMPTY_PRESCRIPTION,
  eyeSummary,
  formatPower,
  prescriptionPayload,
} from '../utils/prescription';

const formFromSaved = (rx) => ({
  label: rx.label || '',
  rightSph: rx.rightSph ?? '',
  rightCyl: rx.rightCyl ?? '',
  rightAxis: rx.rightAxis ?? '',
  rightAdd: rx.rightAdd ?? '',
  leftSph: rx.leftSph ?? '',
  leftCyl: rx.leftCyl ?? '',
  leftAxis: rx.leftAxis ?? '',
  leftAdd: rx.leftAdd ?? '',
  pd: rx.pd ?? '',
  notes: rx.notes || '',
});

export default function PrescriptionPanel() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_PRESCRIPTION);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const load = async () => {
    try {
      const { data } = await api.get('/api/prescriptions');
      setItems(Array.isArray(data) ? data : []);
      setError('');
    } catch (err) {
      setError(getErrorMessage(err, 'Could not load your saved prescriptions.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openNew = () => {
    setEditingId(null);
    setForm(EMPTY_PRESCRIPTION);
    setFormOpen(true);
    setNotice('');
    setError('');
  };

  const openEdit = (rx) => {
    setEditingId(rx.prescriptionId);
    setForm(formFromSaved(rx));
    setFormOpen(true);
    setNotice('');
    setError('');
  };

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const payload = prescriptionPayload(form);
      if (editingId === null) {
        await api.post('/api/prescriptions', payload);
        setNotice('Prescription saved to your account.');
      } else {
        await api.put(`/api/prescriptions/${editingId}`, payload);
        setNotice('Prescription updated.');
      }
      setFormOpen(false);
      setEditingId(null);
      setForm(EMPTY_PRESCRIPTION);
      await load();
    } catch (err) {
      setError(getErrorMessage(err, 'Could not save the prescription.'));
    } finally {
      setSaving(false);
    }
  };

  const makeDefault = async (id) => {
    setBusyId(id);
    setError('');
    setNotice('');
    try {
      await api.post(`/api/prescriptions/${id}/default`);
      setNotice('Default prescription updated.');
      await load();
    } catch (err) {
      setError(getErrorMessage(err, 'Could not set the default prescription.'));
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (rx) => {
    if (!window.confirm(`Delete the prescription "${rx.label}"?`)) return;
    setBusyId(rx.prescriptionId);
    setError('');
    setNotice('');
    try {
      await api.delete(`/api/prescriptions/${rx.prescriptionId}`);
      setNotice('Prescription deleted.');
      if (editingId === rx.prescriptionId) {
        setEditingId(null);
        setFormOpen(false);
      }
      await load();
    } catch (err) {
      setError(getErrorMessage(err, 'Could not delete the prescription.'));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="card">
      <div className="card-body">
        <div style={{ display: 'grid', gap: '.6rem .9rem', alignItems: 'start', gridTemplateColumns: '1fr auto' }}>
          <div>
            <h3 style={{ marginTop: 0, marginBottom: '.25rem' }}>Lens prescription (power)</h3>
            <p className="muted" style={{ margin: 0, fontSize: '.9rem' }}>
              Save your optical power once, then reuse it at checkout.
            </p>
          </div>
          {!formOpen && (
            <button className="btn btn-primary btn-sm" type="button" onClick={openNew}>
              Add prescription
            </button>
          )}
        </div>

        {notice && <div className="alert success" style={{ marginTop: '.75rem' }}>{notice}</div>}
        {error && <div className="alert error" style={{ marginTop: '.75rem' }}>{error}</div>}

        {loading ? (
          <div className="spinner" style={{ marginTop: '1rem' }} />
        ) : items.length === 0 && !formOpen ? (
          <div className="muted" style={{ marginTop: '.75rem' }}>
            No saved prescription yet. Add one now, or enter a new power at checkout.
          </div>
        ) : (
          <div style={{ display: 'grid', gap: '.6rem', marginTop: '.75rem' }}>
            {items.map((rx) => (
              <div
                key={rx.prescriptionId}
                className="card"
                style={{ padding: '.75rem', boxShadow: 'none', display: 'grid', gap: '.4rem' }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '.5rem', flexWrap: 'wrap' }}>
                  <div style={{ fontWeight: 650 }}>
                    {rx.label}{' '}
                    {rx.isDefault && <span className="pill success" style={{ marginLeft: '.35rem' }}>Default</span>}
                  </div>
                  <div style={{ display: 'flex', gap: '.4rem', flexWrap: 'wrap' }}>
                    {!rx.isDefault && (
                      <button
                        className="btn btn-secondary btn-sm"
                        type="button"
                        disabled={busyId !== null}
                        onClick={() => makeDefault(rx.prescriptionId)}
                      >
                        {busyId === rx.prescriptionId ? 'Saving…' : 'Set default'}
                      </button>
                    )}
                    <button className="btn btn-outline btn-sm" type="button" onClick={() => openEdit(rx)}>
                      Edit
                    </button>
                    <button
                      className="btn btn-danger btn-sm"
                      type="button"
                      disabled={busyId !== null}
                      onClick={() => remove(rx)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
                <div className="muted" style={{ fontSize: '.9rem' }}>R (OD): {eyeSummary(rx, 'right')}</div>
                <div className="muted" style={{ fontSize: '.9rem' }}>L (OS): {eyeSummary(rx, 'left')}</div>
                <div className="muted" style={{ fontSize: '.9rem' }}>
                  PD: {formatPower(rx.pd)} mm
                  {rx.notes ? ` · ${rx.notes}` : ''}
                </div>
              </div>
            ))}
          </div>
        )}

        {formOpen && (
          <form onSubmit={save} style={{ marginTop: '1rem', display: 'grid', gap: '.75rem' }}>
            <h4 style={{ margin: 0 }}>{editingId === null ? 'New prescription' : 'Edit prescription'}</h4>
            <PrescriptionForm value={form} onChange={setForm} idPrefix="profile-rx" />
            <div style={{ display: 'flex', gap: '.5rem', flexWrap: 'wrap' }}>
              <button className="btn btn-primary" type="submit" disabled={saving}>
                {saving ? 'Saving…' : 'Save prescription'}
              </button>
              <button
                className="btn btn-secondary"
                type="button"
                disabled={saving}
                onClick={() => {
                  setFormOpen(false);
                  setEditingId(null);
                  setForm(EMPTY_PRESCRIPTION);
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
