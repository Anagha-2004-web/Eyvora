import { useEffect, useState } from 'react';
import api, { getErrorMessage } from '../api/client';
import { formatCurrency, formatDate, titleCase } from '../utils/format';

const NEXT_ACTIONS = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['packed', 'cancelled'],
  packed: ['shipped', 'cancelled'],
  shipped: ['out_for_delivery', 'delivered'],
  out_for_delivery: ['delivered'],
  delivered: [],
  cancelled: [],
};

const ACTION_LABELS = {
  confirmed: 'Confirm order',
  packed: 'Mark packed',
  shipped: 'Mark shipped',
  out_for_delivery: 'Out for delivery',
  delivered: 'Mark delivered',
  cancelled: 'Cancel shipment',
};

const STATUS_FILTERS = [
  ['', 'All'],
  ['pending', 'Pending'],
  ['confirmed', 'Confirmed'],
  ['packed', 'Packed'],
  ['shipped', 'Shipped'],
  ['out_for_delivery', 'Out for delivery'],
  ['delivered', 'Delivered'],
  ['cancelled', 'Cancelled'],
];

const COURIERS = ['Delhivery', 'Blue Dart', 'DTDC', 'Ekart', 'XpressBees', 'India Post'];

function statusPill(status) {
  const value = String(status || '').toLowerCase();
  if (value === 'delivered') return 'pill success';
  if (value === 'cancelled') return 'pill danger';
  if (value === 'shipped' || value === 'out_for_delivery') return 'pill accent';
  if (value === 'pending') return 'pill warn';
  return 'pill';
}

function isoDate(offsetDays = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  return date.toISOString().slice(0, 10);
}

export default function DealerOrders({ onChanged }) {
  const [status, setStatus] = useState('');
  const [shipments, setShipments] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [shipFor, setShipFor] = useState(null);
  const [cancelFor, setCancelFor] = useState(null);
  const [shipForm, setShipForm] = useState({ courierPartner: 'Delhivery', trackingNumber: '', estimatedDelivery: isoDate(5), note: '' });
  const [cancelReason, setCancelReason] = useState('');

  const load = async (nextStatus = status) => {
    setLoading(true);
    setError('');
    try {
      const query = nextStatus ? `?status=${encodeURIComponent(nextStatus)}&size=100` : '?size=100';
      const { data } = await api.get(`/api/dealer/orders${query}`);
      setShipments(data?.content || []);
    } catch (err) {
      setError(getErrorMessage(err, 'Could not load your shipments.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(status); }, [status]); // eslint-disable-line react-hooks/exhaustive-deps

  const openShipment = async (subOrderId) => {
    setError('');
    setNotice('');
    try {
      const { data } = await api.get(`/api/dealer/orders/${subOrderId}`);
      setSelected(data);
    } catch (err) {
      setError(getErrorMessage(err, 'Could not load this shipment.'));
    }
  };

  const patch = async (subOrderId, payload) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const { data } = await api.patch(`/api/dealer/orders/${subOrderId}/status`, payload);
      setSelected(data);
      setNotice(`Shipment #${subOrderId} is now ${titleCase(data.status)}.`);
      setShipFor(null);
      setCancelFor(null);
      await load(status);
      onChanged?.();
    } catch (err) {
      setError(getErrorMessage(err, 'Could not update the shipment.'));
    } finally {
      setBusy(false);
    }
  };

  const chooseAction = (target) => {
    if (!selected) return;
    if (target === 'shipped') {
      setShipForm({
        courierPartner: 'Delhivery',
        trackingNumber: '',
        estimatedDelivery: isoDate(5),
        note: '',
      });
      setShipFor(selected.subOrderId);
      return;
    }
    if (target === 'cancelled') {
      setCancelReason('');
      setCancelFor(selected.subOrderId);
      return;
    }
    patch(selected.subOrderId, { status: target });
  };

  const submitShip = async (event) => {
    event.preventDefault();
    if (!shipForm.courierPartner.trim() || !shipForm.trackingNumber.trim()) {
      setError('Choose a courier and enter the AWB/tracking number.');
      return;
    }
    await patch(shipFor, {
      status: 'shipped',
      courierPartner: shipForm.courierPartner.trim(),
      trackingNumber: shipForm.trackingNumber.trim(),
      estimatedDelivery: shipForm.estimatedDelivery || null,
      note: shipForm.note.trim() || null,
    });
  };

  const submitCancel = async (event) => {
    event.preventDefault();
    if (!cancelReason.trim()) {
      setError('Enter a reason for cancelling this shipment.');
      return;
    }
    await patch(cancelFor, { status: 'cancelled', cancellationReason: cancelReason.trim() });
  };

  if (selected) {
    const next = NEXT_ACTIONS[String(selected.status || '').toLowerCase()] || [];
    return (
      <div>
        {notice && <div className="alert success" style={{ marginBottom: '1rem' }}>{notice}</div>}
        {error && <div className="alert error" style={{ marginBottom: '1rem' }}>{error}</div>}

        <button className="btn btn-secondary btn-sm" onClick={() => { setSelected(null); setNotice(''); setError(''); }} style={{ marginBottom: '1rem' }}>
          &larr; Back to shipments
        </button>

        <div className="card"><div className="card-body">
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
            <div>
              <h2 style={{ margin: '0 0 .25rem' }}>Shipment #{selected.subOrderId}</h2>
              <div className="muted">Order #{selected.orderId} · placed {formatDate(selected.orderDate)}</div>
            </div>
            <div style={{ display: 'flex', gap: '.4rem', flexWrap: 'wrap', alignItems: 'start' }}>
              <span className={statusPill(selected.status)}>{titleCase(selected.status)}</span>
              <span className={statusPill(selected.paymentStatus)}>{titleCase(selected.paymentStatus)}</span>
            </div>
          </div>

          {next.length > 0 && (
            <div className="toolbar" style={{ marginTop: '1rem', marginBottom: 0 }}>
              {next.map((action) => (
                <button
                  key={action}
                  className={`btn btn-sm ${action === 'cancelled' ? 'btn-outline' : 'btn-primary'}`}
                  onClick={() => chooseAction(action)}
                  disabled={busy}
                >
                  {ACTION_LABELS[action]}
                </button>
              ))}
            </div>
          )}

          <div className="form-grid cols-2" style={{ marginTop: '1.25rem' }}>
            <div>
              <h3 style={{ marginBottom: '.4rem' }}>Deliver to</h3>
              <div className="muted" style={{ fontSize: '.92rem' }}>
                <div><strong>{selected.customerName || 'Customer'}</strong></div>
                {selected.customerPhone && <div>{selected.customerPhone}</div>}
                <div style={{ whiteSpace: 'pre-wrap', marginTop: '.35rem' }}>{selected.shippingAddress}</div>
              </div>
            </div>
            <div>
              <h3 style={{ marginBottom: '.4rem' }}>Payment &amp; payout</h3>
              <div className="muted" style={{ fontSize: '.92rem' }}>
                <div>{titleCase(selected.paymentMethod)} · {titleCase(selected.paymentStatus)}</div>
                <div>Leg subtotal: {formatCurrency(selected.subtotal)}</div>
                <div>Commission ({Number(selected.commissionRate)}%): {formatCurrency(selected.commissionAmount)}</div>
                <div><strong>Your earning: {formatCurrency(selected.dealerEarning)}</strong></div>
              </div>
            </div>
          </div>

          {(selected.courierPartner || selected.trackingNumber) && (
            <div className="alert info" style={{ marginTop: '1rem' }}>
              <strong>{selected.courierPartner || 'Courier'}</strong> · AWB {selected.trackingNumber || '-'}
              {selected.estimatedDelivery && <> · ETA {selected.estimatedDelivery}</>}
              {selected.trackingUrl && (
                <> · <a href={selected.trackingUrl} target="_blank" rel="noreferrer">Track</a></>
              )}
            </div>
          )}

          <h3 style={{ marginTop: '1.25rem' }}>Items in this shipment</h3>
          <div className="table-wrap"><table>
            <thead><tr><th>Product</th><th>Brand</th><th>Qty</th><th>Unit</th><th>Total</th></tr></thead>
            <tbody>
              {(selected.items || []).map((item) => (
                <tr key={item.itemId}>
                  <td style={{ maxWidth: 320 }}>
                    <div style={{ display: 'flex', gap: '.65rem', alignItems: 'center' }}>
                      {item.imageUrl && <img src={item.imageUrl} alt="" style={{ width: 44, height: 44, objectFit: 'contain', background: '#fff', borderRadius: 8 }} />}
                      <span>{item.productName}{item.selectedSize ? ` (${item.selectedSize})` : ''}</span>
                    </div>
                  </td>
                  <td>{item.brandName || '-'}</td>
                  <td>{item.quantity}</td>
                  <td>{formatCurrency(item.pricePerUnit)}</td>
                  <td>{formatCurrency(item.totalPrice)}</td>
                </tr>
              ))}
            </tbody>
          </table></div>

          <div className="form-grid cols-2" style={{ marginTop: '1.25rem' }}>
            <div>
              <h3 style={{ marginBottom: '.4rem' }}>Lens prescription</h3>
              {selected.prescriptionSnapshot ? (
                <div className="muted" style={{ whiteSpace: 'pre-wrap', fontSize: '.9rem' }}>{selected.prescriptionSnapshot}</div>
              ) : (
                <div className="muted">No prescription (plano)</div>
              )}
            </div>
            <div>
              <h3 style={{ marginBottom: '.4rem' }}>Shipment timeline</h3>
              {(selected.events || []).length === 0 ? (
                <div className="muted">No events yet.</div>
              ) : (
                <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: '.4rem' }}>
                  {selected.events.map((event, index) => (
                    <li key={`${event.status}-${index}`} className="muted" style={{ fontSize: '.9rem' }}>
                      <strong>{titleCase(event.status)}</strong>
                      {event.note ? ` · ${event.note}` : ''}
                      <div style={{ fontSize: '.8rem' }}>{formatDate(event.createdAt)}</div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {selected.cancellationReason && (
            <div className="alert error" style={{ marginTop: '1rem' }}>
              Cancelled: {selected.cancellationReason}
            </div>
          )}
        </div></div>

        {shipFor != null && (
          <div role="dialog" aria-modal="true" style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,.55)', zIndex: 70, display: 'grid', placeItems: 'center', padding: '1.5rem' }}>
            <div className="card" style={{ width: 'min(520px, 100%)' }}>
              <div className="card-body">
                <h2 style={{ marginTop: 0 }}>Ship this order</h2>
                <p className="muted">Simulated shipping for the demo: no courier API is called.</p>
                <form onSubmit={submitShip} className="form-grid">
                  <div className="form-grid cols-2">
                    <div className="field">
                      <label>Courier</label>
                      <select className="input" value={shipForm.courierPartner}
                        onChange={(e) => setShipForm({ ...shipForm, courierPartner: e.target.value })}>
                        {COURIERS.map((courier) => <option key={courier} value={courier}>{courier}</option>)}
                      </select>
                    </div>
                    <div className="field">
                      <label>AWB / tracking number *</label>
                      <input className="input" value={shipForm.trackingNumber}
                        onChange={(e) => setShipForm({ ...shipForm, trackingNumber: e.target.value })}
                        placeholder="e.g. DLV-7788123456" />
                    </div>
                  </div>
                  <div className="form-grid cols-2">
                    <div className="field">
                      <label>Estimated delivery</label>
                      <input className="input" type="date" value={shipForm.estimatedDelivery}
                        onChange={(e) => setShipForm({ ...shipForm, estimatedDelivery: e.target.value })} />
                    </div>
                    <div className="field">
                      <label>Note (optional)</label>
                      <input className="input" value={shipForm.note}
                        onChange={(e) => setShipForm({ ...shipForm, note: e.target.value })}
                        placeholder="Handed to courier" />
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '.6rem', flexWrap: 'wrap' }}>
                    <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? 'Saving...' : 'Confirm shipment'}</button>
                    <button className="btn btn-secondary" type="button" onClick={() => setShipFor(null)} disabled={busy}>Cancel</button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        )}

        {cancelFor != null && (
          <div role="dialog" aria-modal="true" style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,.55)', zIndex: 70, display: 'grid', placeItems: 'center', padding: '1.5rem' }}>
            <div className="card" style={{ width: 'min(480px, 100%)' }}>
              <div className="card-body">
                <h2 style={{ marginTop: 0 }}>Cancel this shipment</h2>
                <p className="muted">Only this shop's stock is released. The customer is not refunded automatically.</p>
                <form onSubmit={submitCancel} className="form-grid">
                  <div className="field">
                    <label>Reason *</label>
                    <textarea rows={3} value={cancelReason} onChange={(e) => setCancelReason(e.target.value)}
                      placeholder="Frame damaged, out of stock..." />
                  </div>
                  <div style={{ display: 'flex', gap: '.6rem', flexWrap: 'wrap' }}>
                    <button className="btn btn-danger" type="submit" disabled={busy}>{busy ? 'Saving...' : 'Cancel shipment'}</button>
                    <button className="btn btn-secondary" type="button" onClick={() => setCancelFor(null)} disabled={busy}>Keep it</button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div>
      {error && <div className="alert error" style={{ marginBottom: '1rem' }}>{error}</div>}
      <div className="toolbar">
        <div className="field" style={{ minWidth: 190 }}>
          <label>Status</label>
          <select className="input" value={status} onChange={(e) => setStatus(e.target.value)}>
            {STATUS_FILTERS.map(([value, label]) => <option key={value || 'all'} value={value}>{label}</option>)}
          </select>
        </div>
        <button className="btn btn-secondary btn-sm" type="button" onClick={() => load(status)} style={{ marginTop: '1.1rem' }}>Refresh</button>
      </div>

      {loading ? <div className="spinner" /> : (
        <div className="card"><div className="table-wrap"><table>
          <thead><tr><th>Shipment</th><th>Placed</th><th>Customer</th><th>Items</th><th>Earning</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>
            {shipments.map((shipment) => (
              <tr key={shipment.subOrderId}>
                <td>#{shipment.subOrderId}<div className="muted" style={{ fontSize: '.8rem' }}>Order #{shipment.orderId}</div></td>
                <td>{formatDate(shipment.orderDate)}</td>
                <td>{shipment.customerName || '-'}</td>
                <td>{(shipment.items || []).reduce((sum, item) => sum + Number(item.quantity || 0), 0)}</td>
                <td>{formatCurrency(shipment.dealerEarning)}</td>
                <td><span className={statusPill(shipment.status)}>{titleCase(shipment.status)}</span></td>
                <td>
                  <button className="btn btn-secondary btn-sm" onClick={() => openShipment(shipment.subOrderId)}>
                    Manage
                  </button>
                </td>
              </tr>
            ))}
            {!shipments.length && <tr><td colSpan="7" className="empty">No shipments in this filter yet.</td></tr>}
          </tbody>
        </table></div></div>
      )}
    </div>
  );
}
