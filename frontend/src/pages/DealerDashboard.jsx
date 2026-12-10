import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api, { getErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import DealerInventory from '../components/DealerInventory';
import DealerOrders from '../components/DealerOrders';
import { formatCurrency, formatDate, titleCase } from '../utils/format';

function approvalPill(status) {
  const value = String(status || '').toLowerCase();
  if (value === 'approved') return 'pill success';
  if (value === 'rejected' || value === 'suspended') return 'pill danger';
  return 'pill warn';
}

function statusPill(status) {
  const value = String(status || '').toLowerCase();
  if (value === 'delivered') return 'pill success';
  if (value === 'cancelled') return 'pill danger';
  if (value === 'shipped' || value === 'out_for_delivery') return 'pill accent';
  if (value === 'pending') return 'pill warn';
  return 'pill';
}

export default function DealerDashboard() {
  const { logout, user } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState('overview');
  const [profile, setProfile] = useState(null);
  const [stats, setStats] = useState(null);
  const [brands, setBrands] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadStats = async () => {
    const { data } = await api.get('/api/dealer/stats');
    setStats(data);
  };

  useEffect(() => {
    let mounted = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const [meRes, statsRes, brandRes, catRes] = await Promise.all([
          api.get('/api/dealer/me'),
          api.get('/api/dealer/stats'),
          api.get('/api/brands'),
          api.get('/api/categories'),
        ]);
        if (!mounted) return;
        setProfile(meRes.data);
        setStats(statsRes.data);
        setBrands(Array.isArray(brandRes.data) ? brandRes.data : []);
        setCategories(Array.isArray(catRes.data) ? catRes.data : []);
      } catch (err) {
        if (mounted) setError(getErrorMessage(err, 'Could not load your shop dashboard.'));
      } finally {
        if (mounted) setLoading(false);
      }
    }
    load();
    return () => { mounted = false; };
  }, []);

  const signOut = async () => {
    await logout();
    navigate('/dealer/login', { replace: true });
  };

  if (loading) return <div className="spinner" />;

  const tabs = [['overview', 'Overview'], ['inventory', 'Inventory'], ['orders', 'Shipments']];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 style={{ marginBottom: '.25rem' }}>{profile?.shopName || 'Dealer dashboard'}</h1>
          <p className="muted" style={{ margin: 0 }}>
            {profile ? `${profile.city}, ${profile.state}` : 'Your shop'}
            {profile?.commissionRate != null && <> · platform commission {Number(profile.commissionRate)}%</>}
            {user?.email && <> · {user.email}</>}
          </p>
        </div>
        <div className="toolbar" style={{ marginBottom: 0 }}>
          {profile && <span className={approvalPill(profile.approvalStatus)}>{titleCase(profile.approvalStatus)}</span>}
          <Link to="/" className="btn btn-secondary btn-sm">View store</Link>
          <button className="btn btn-secondary btn-sm" type="button" onClick={signOut}>Sign out</button>
        </div>
      </div>

      {error && <div className="alert error" style={{ marginBottom: '1rem' }}>{error}</div>}

      {profile && profile.approvalStatus !== 'approved' && (
        <div className="alert info" style={{ marginBottom: '1rem' }}>
          Your shop is <strong>{titleCase(profile.approvalStatus)}</strong>. Listings stay hidden in the store
          and you cannot ship orders until a super admin approves the shop.
          {profile.rejectionReason && <> Reason: <strong>{profile.rejectionReason}</strong></>}
        </div>
      )}

      <div className="toolbar" style={{ marginBottom: '1.25rem' }}>
        {tabs.map(([key, label]) => (
          <button key={key} type="button"
            className={`btn btn-sm ${tab === key ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setTab(key)}>
            {label}
            {key === 'orders' && stats?.pendingShipments > 0 && ` (${stats.pendingShipments})`}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <>
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', marginBottom: '1.25rem' }}>
            {[
              ['Active listings', `${stats?.activeProducts ?? 0} / ${stats?.totalProducts ?? 0}`],
              ['Awaiting action', stats?.pendingShipments ?? 0],
              ['In transit', stats?.shippedShipments ?? 0],
              ['Delivered', stats?.deliveredShipments ?? 0],
              ['Gross sales', formatCurrency(stats?.grossSales ?? 0)],
              ['Your earnings', formatCurrency(stats?.netEarnings ?? 0)],
              ['Commission paid', formatCurrency(stats?.commissionPaid ?? 0)],
              ['Low stock (3 or fewer)', stats?.lowStockProducts ?? 0],
            ].map(([label, value]) => (
              <div key={label} className="card"><div className="card-body">
                <div className="muted" style={{ fontSize: '.85rem' }}>{label}</div>
                <div style={{ fontSize: '1.4rem', fontWeight: 700, marginTop: '.2rem' }}>{value}</div>
              </div></div>
            ))}
          </div>

          <div className="card">
            <div className="card-body" style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
              <div>
                <h3 style={{ margin: 0 }}>Recent shipments</h3>
                <p className="muted" style={{ margin: '.25rem 0 0', fontSize: '.9rem' }}>
                  Only orders that contain your frames appear here.
                </p>
              </div>
              <button className="btn btn-secondary btn-sm" type="button" onClick={() => setTab('orders')}>Open shipments</button>
            </div>
            <div className="table-wrap"><table>
              <thead><tr><th>Shipment</th><th>Placed</th><th>Customer</th><th>Earning</th><th>Status</th></tr></thead>
              <tbody>
                {(stats?.recentShipments || []).map((shipment) => (
                  <tr key={shipment.subOrderId}>
                    <td>#{shipment.subOrderId} <span className="muted">/ order #{shipment.orderId}</span></td>
                    <td>{formatDate(shipment.orderDate)}</td>
                    <td>{shipment.customerName || '-'}</td>
                    <td>{formatCurrency(shipment.dealerEarning)}</td>
                    <td><span className={statusPill(shipment.status)}>{titleCase(shipment.status)}</span></td>
                  </tr>
                ))}
                {!(stats?.recentShipments || []).length && (
                  <tr><td colSpan="5" className="empty">No shipments yet. Orders will appear here as customers buy your frames.</td></tr>
                )}
              </tbody>
            </table></div>
          </div>

          {profile && (
            <div className="card" style={{ marginTop: '1.25rem' }}>
              <div className="card-body">
                <h3 style={{ marginTop: 0 }}>Shop profile</h3>
                <div className="form-grid cols-2">
                  <div className="muted"><strong>Contact</strong><div>{profile.contactEmail}</div><div>{profile.phone}</div></div>
                  <div className="muted"><strong>GSTIN</strong><div>{profile.gstNumber || 'Not provided'}</div></div>
                  <div className="muted"><strong>City</strong><div>{profile.city}, {profile.state}</div></div>
                  <div className="muted"><strong>Commission</strong><div>{Number(profile.commissionRate)}% of each delivered leg</div></div>
                </div>
                <p className="muted" style={{ fontSize: '.85rem', marginBottom: 0, marginTop: '.75rem' }}>
                  Demo shop · payouts are not integrated. Earnings shown here are the snapshot stored on each
                  delivered shipment after commission.
                </p>
              </div>
            </div>
          )}
        </>
      )}

      {tab === 'inventory' && (
        <DealerInventory brands={brands} categories={categories} onChanged={loadStats} />
      )}

      {tab === 'orders' && (
        <DealerOrders onChanged={loadStats} />
      )}
    </div>
  );
}
