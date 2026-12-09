import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import api, { getErrorMessage } from '../api/client';
import { formatCurrency, formatDate, titleCase } from '../utils/format';

export default function Orders() {
  const location = useLocation();
  const [orders, setOrders] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState(location.state?.message || '');

  useEffect(() => {
    let mounted = true;
    async function load() {
      try {
        const { data } = await api.get('/api/orders');
        if (!mounted) return;
        const list = Array.isArray(data) ? data : data?.content || [];
        setOrders(list);
      } catch (e) {
        if (mounted) setError(getErrorMessage(e, 'Failed to load orders.'));
      } finally {
        if (mounted) setLoading(false);
      }
    }
    load();
    return () => { mounted = false; };
  }, []);

  const openDetail = async (orderId) => {
    try {
      const { data } = await api.get(`/api/orders/${orderId}`);
      setSelected(data);
    } catch (e) {
      setError(getErrorMessage(e, 'Failed to load order details.'));
    }
  };

  const cancel = async (orderId) => {
    if (!window.confirm('Cancel this order?')) return;
    try {
      const { data } = await api.post(`/api/orders/${orderId}/cancel`, { reason: 'Cancelled by customer' });
      setOrders((prev) => prev.map((o) => (o.orderId === orderId ? { ...o, status: data.status, paymentStatus: data.paymentStatus } : o)));
      if (selected?.orderId === orderId) setSelected(data);
      setNotice('Order cancelled.');
    } catch (e) {
      setError(getErrorMessage(e, 'Could not cancel order.'));
    }
  };

  const statusPill = (s) => {
    const v = (s || '').toLowerCase();
    if (['delivered', 'paid'].includes(v)) return 'pill success';
    if (['cancelled', 'failed', 'refunded'].includes(v)) return 'pill danger';
    if (['shipped', 'out_for_delivery'].includes(v)) return 'pill accent';
    if (['processing'].includes(v)) return 'pill';
    return 'pill warn';
  };

  if (loading) return <div className="spinner" />;

  return (
    <div>
      <div className="page-header"><h1>My orders</h1></div>
      {notice && <div className="alert success" style={{ marginBottom: '1rem' }}>{notice}</div>}
      {error && <div className="alert error" style={{ marginBottom: '1rem' }}>{error}</div>}

      {selected ? (
        <div className="card"><div className="card-body">
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
            <div>
              <button className="btn btn-secondary btn-sm" onClick={() => setSelected(null)} style={{ marginBottom: '.75rem' }}>← Back to orders</button>
              <h2 style={{ margin: '0 0 .25rem' }}>Order #{selected.orderId}</h2>
              <div className="muted">Placed {formatDate(selected.orderDate || selected.createdAt)}</div>
            </div>
            <div style={{ display: 'flex', gap: '.4rem', flexWrap: 'wrap', alignItems: 'start' }}>
              <span className={statusPill(selected.status)}>{titleCase(selected.status)}</span>
              <span className={statusPill(selected.paymentStatus)}>{titleCase(selected.paymentStatus)}</span>
            </div>
          </div>
          {selected.subOrders?.length > 0 && (
            <div className="section" style={{ marginTop: '1.25rem' }}>
              <h3 style={{ marginBottom: '.25rem' }}>Shipments by shop</h3>
              <p className="muted" style={{ margin: '0 0 .75rem', fontSize: '.9rem' }}>
                Each shop fulfils and ships its own frames, so your order can arrive in several parcels.
              </p>
              <div style={{ display: 'grid', gap: '.9rem' }}>
                {selected.subOrders.map((leg) => {
                  const legQty = (leg.items || []).reduce((sum, item) => sum + Number(item.quantity || 0), 0);
                  return (
                    <div key={leg.subOrderId} style={{ border: '1px solid var(--border)', borderRadius: 12, padding: '1rem', background: 'var(--surface, #fff)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
                        <div>
                          <strong>{leg.dealerName || `Shop #${leg.dealerId}`}</strong>
                          <div className="muted" style={{ fontSize: '.85rem' }}>
                            {legQty} item{legQty === 1 ? '' : 's'} · {formatCurrency(leg.subtotal)}
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: '.4rem', flexWrap: 'wrap', alignItems: 'center' }}>
                          <span className={statusPill(leg.status)}>{titleCase(leg.status)}</span>
                          {leg.estimatedDelivery && <span className="pill">ETA {leg.estimatedDelivery}</span>}
                        </div>
                      </div>

                      {(leg.courierPartner || leg.trackingNumber) && (
                        <div className="alert info" style={{ marginTop: '.75rem', marginBottom: 0 }}>
                          <strong>{leg.courierPartner || 'Courier'}</strong>
                          {leg.trackingNumber && <> · AWB {leg.trackingNumber}</>}
                          {leg.trackingUrl && (
                            <> · <a href={leg.trackingUrl} target="_blank" rel="noreferrer">Track shipment</a></>
                          )}
                        </div>
                      )}

                      {leg.cancellationReason && (
                        <div className="alert error" style={{ marginTop: '.75rem', marginBottom: 0 }}>
                          Cancelled: {leg.cancellationReason}
                        </div>
                      )}

                      {(leg.items || []).length > 0 && (
                        <div className="table-wrap" style={{ marginTop: '.75rem' }}>
                          <table>
                            <thead><tr><th>Product</th><th>Size</th><th>Qty</th><th>Total</th></tr></thead>
                            <tbody>
                              {leg.items.map((it) => (
                                <tr key={it.itemId || `${leg.subOrderId}-${it.productPid}`}>
                                  <td>
                                    <div style={{ display: 'flex', gap: '.6rem', alignItems: 'center' }}>
                                      {it.imageUrl && <img src={it.imageUrl} alt="" style={{ width: 40, height: 40, objectFit: 'contain', border: '1px solid var(--border)', borderRadius: 6, background: '#fff' }} />}
                                      <span>{it.productName}</span>
                                    </div>
                                  </td>
                                  <td><span className="muted">{it.selectedSize || '—'}</span></td>
                                  <td>{it.quantity}</td>
                                  <td>{formatCurrency(it.totalPrice)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}

                      {(leg.events || []).length > 0 && (
                        <div style={{ marginTop: '.8rem' }}>
                          <div className="muted" style={{ fontSize: '.78rem', textTransform: 'uppercase', letterSpacing: '.08em', marginBottom: '.35rem' }}>
                            Tracking timeline
                          </div>
                          <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: '.3rem' }}>
                            {leg.events.map((event, index) => (
                              <li key={`${event.status}-${index}`} style={{ display: 'flex', gap: '.5rem', alignItems: 'baseline', fontSize: '.88rem' }}>
                                <span style={{ width: 7, height: 7, borderRadius: 999, background: 'var(--primary)', display: 'inline-block', flex: '0 0 auto', transform: 'translateY(-1px)' }} />
                                <span>
                                  <strong>{titleCase(event.status)}</strong>
                                  {event.note ? ` · ${event.note}` : ''}
                                  <span className="muted"> · {formatDate(event.createdAt)}</span>
                                </span>
                              </li>
                            ))}
                          </ol>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {!(selected.subOrders?.length > 0) && (
            <div className="section" style={{ marginTop: '1rem' }}>
              <h3 style={{ marginBottom: '.5rem' }}>Items</h3>
              <div className="table-wrap"><table>
                <thead><tr><th>Product</th><th>Size</th><th>Qty</th><th>Price</th><th>Total</th></tr></thead>
                <tbody>
                  {(selected.items || []).map((it) => (
                    <tr key={it.itemId || it.productId}>
                      <td>
                        <div style={{ display: 'flex', gap: '.75rem', alignItems: 'center' }}>
                          {it.imageUrl && <img src={it.imageUrl} alt="" style={{ width: 56, height: 56, objectFit: 'contain', border: '1px solid var(--border)', borderRadius: 8, background: '#fff' }} />}
                          <span>{it.productName}</span>
                        </div>
                      </td>
                      <td><span className="muted">{it.selectedSize || '—'}</span></td>
                      <td>{it.quantity}</td>
                      <td>{formatCurrency(it.pricePerUnit)}</td>
                      <td>{formatCurrency(it.totalPrice)}</td>
                    </tr>
                  ))}
                </tbody>
              </table></div>
            </div>
          )}
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', marginTop: '1rem' }}>
            <div><h3 style={{ marginBottom: '.4rem' }}>Shipping</h3><div style={{ whiteSpace: 'pre-wrap' }} className="muted">{selected.shippingAddress}</div></div>
            <div>
              <h3 style={{ marginBottom: '.4rem' }}>Lens prescription</h3>
              {selected.prescriptionSnapshot ? (
                <div style={{ whiteSpace: 'pre-wrap', fontSize: '.9rem' }} className="muted">{selected.prescriptionSnapshot}</div>
              ) : (
                <div className="muted">No prescription (plano)</div>
              )}
            </div>
            <div>
              <h3 style={{ marginBottom: '.4rem' }}>Payment</h3>
              <div className="muted">Method: {titleCase(selected.paymentMethod)}</div>
              <div className="muted">Status: {titleCase(selected.paymentStatus)}</div>
              {selected.trackingNumber && <div className="muted">Tracking: {selected.trackingNumber}{selected.carrier ? ` (${selected.carrier})` : ''}</div>}
              <div className="summary-row total" style={{ marginTop: '.75rem' }}><span>Total</span><span>{formatCurrency(selected.totalAmount)}</span></div>
            </div>
          </div>
          {['pending', 'processing'].includes((selected.status || '').toLowerCase()) && (
            <div style={{ marginTop: '1rem' }}>
              <button className="btn btn-danger btn-sm" onClick={() => cancel(selected.orderId)}>Cancel order</button>
            </div>
          )}
        </div></div>
      ) : !orders.length ? (
        <div className="card"><div className="card-body empty">You have not placed any orders yet.</div></div>
      ) : (
        <div className="card"><div className="table-wrap"><table>
          <thead><tr><th>Order</th><th>Date</th><th>Items</th><th>Total</th><th>Status</th><th>Payment</th><th></th></tr></thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o.orderId}>
                <td>#{o.orderId}</td>
                <td>{formatDate(o.orderDate)}</td>
                <td>{o.itemCount ?? '-'}</td>
                <td>{formatCurrency(o.totalAmount)}</td>
                <td><span className={statusPill(o.status)}>{titleCase(o.status)}</span></td>
                <td><span className={statusPill(o.paymentStatus)}>{titleCase(o.paymentStatus)}</span></td>
                <td style={{ display: 'flex', gap: '.4rem' }}>
                  <button className="btn btn-secondary btn-sm" onClick={() => openDetail(o.orderId)}>View</button>
                  {['pending', 'processing'].includes((o.status || '').toLowerCase()) && <button className="btn btn-danger btn-sm" onClick={() => cancel(o.orderId)}>Cancel</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table></div></div>
      )}
    </div>
  );
}
