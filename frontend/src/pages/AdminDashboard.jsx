import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api, { getErrorMessage } from '../api/client';
import AdminProductEditor from '../components/AdminProductEditor';
import { useAuth } from '../context/AuthContext';
import { formatCurrency, formatDate, titleCase } from '../utils/format';

const isAdminRole = (role) => ['admin', 'super_admin'].includes(String(role || '').toLowerCase());

export default function AdminDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState('overview');
  const [stats, setStats] = useState(null);
  const [orders, setOrders] = useState([]);
  const [users, setUsers] = useState([]);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);
  const [editorProduct, setEditorProduct] = useState(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(true);

  const loadOverview = async () => {
    const { data } = await api.get('/api/admin/dashboard');
    setStats(data);
  };
  const loadOrders = async () => {
    const { data } = await api.get('/api/admin/orders?size=20');
    setOrders(data?.content || []);
  };
  const loadUsers = async () => {
    const { data } = await api.get('/api/admin/users?size=50');
    setUsers(data?.content || []);
  };
  const loadProducts = async () => {
    const { data } = await api.get('/api/admin/products?size=50');
    setProducts(data?.content || []);
  };
  const loadCategories = async () => {
    const { data } = await api.get('/api/admin/categories');
    setCategories(Array.isArray(data) ? data : []);
  };
  const loadBrands = async () => {
    const { data } = await api.get('/api/brands');
    setBrands(Array.isArray(data) ? data : []);
  };

  useEffect(() => {
    let mounted = true;
    async function load() {
      setLoading(true); setError('');
      try {
        await Promise.all([loadOverview(), loadOrders(), loadUsers(), loadProducts(), loadCategories(), loadBrands()]);
      } catch (e) { if (mounted) setError(getErrorMessage(e, 'Failed to load admin data.')); }
      finally { if (mounted) setLoading(false); }
    }
    load();
    return () => { mounted = false; };
  }, []);

  const updateOrderStatus = async (orderId, status) => {
    setMsg(''); setError('');
    try {
      await api.patch(`/api/admin/orders/${orderId}/status`, { status });
      setMsg(`Order #${orderId} updated to ${status}.`);
      await Promise.all([loadOrders(), loadOverview()]);
    } catch (e) { setError(getErrorMessage(e)); }
  };

  const updatePaymentStatus = async (orderId, paymentStatus) => {
    setMsg(''); setError('');
    try {
      await api.patch(`/api/admin/orders/${orderId}/payment-status`, { paymentStatus });
      setMsg(`Order #${orderId} payment marked ${paymentStatus}.`);
      await Promise.all([loadOrders(), loadOverview()]);
    } catch (e) { setError(getErrorMessage(e)); }
  };

  const openEditor = async (p) => {
    setError('');
    if (!p) {
      setEditorProduct(null);
      setEditorOpen(true);
      return;
    }
    try {
      const { data } = await api.get(`/api/admin/products/${p.pid}`);
      setEditorProduct(data);
      setEditorOpen(true);
    } catch (e) {
      setError(getErrorMessage(e, 'Could not load product for editing.'));
    }
  };

  const closeEditor = () => {
    setEditorOpen(false);
    setEditorProduct(null);
  };

  const onProductSaved = async () => {
    await Promise.all([loadProducts(), loadOverview()]);
  };

  const toggleActive = async (p) => {
    setMsg(''); setError('');
    try {
      await api.patch(`/api/admin/products/${p.pid}/status`, { active: !p.active });
      setMsg(`Product ${p.active ? 'deactivated' : 'activated'}.`);
      await Promise.all([loadProducts(), loadOverview()]);
    } catch (e) { setError(getErrorMessage(e)); }
  };

  const toggleUser = async (u) => {
    if (isAdminRole(u.role)) { setError('Admin status cannot be changed here.'); return; }
    setMsg(''); setError('');
    try {
      await api.patch(`/api/admin/users/${u.uid}/status`, { active: !u.active });
      setMsg(`User ${u.active ? 'deactivated' : 'activated'}.`);
      await loadUsers();
    } catch (e) { setError(getErrorMessage(e)); }
  };

  if (loading) return <div className="spinner" />;

  const tabs = [['overview','Overview'],['orders','Orders'],['products','Products'],['users','Users']];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 style={{ marginBottom: '.25rem' }}>Admin dashboard</h1>
          <p className="muted" style={{ margin: 0 }}>
            Signed in as {user?.email || user?.name || 'administrator'}
          </p>
        </div>
        <div className="toolbar" style={{ marginBottom: 0 }}>
          <Link to="/" className="btn btn-secondary btn-sm">View store</Link>
          <button
            className="btn btn-secondary btn-sm"
            onClick={async () => {
              await logout();
              navigate('/admin/login', { replace: true });
            }}
          >
            Sign out
          </button>
        </div>
      </div>
      {msg && <div className="alert success" style={{ marginBottom: '1rem' }}>{msg}</div>}
      {error && <div className="alert error" style={{ marginBottom: '1rem' }}>{error}</div>}

      <div className="toolbar" style={{ marginBottom: '1rem' }}>
        {tabs.map(([k, label]) => (
          <button key={k} className={`btn btn-sm ${tab === k ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setTab(k)}>{label}</button>
        ))}
      </div>

      {tab === 'overview' && stats && (
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))' }}>
          {[
            ['Total products', stats.totalProducts], ['Active products', stats.activeProducts],
            ['Total users', stats.totalUsers], ['Total orders', stats.totalOrders],
            ['Pending', stats.pendingOrders], ['Processing', stats.processingOrders],
            ['Shipped', stats.shippedOrders], ['Delivered', stats.deliveredOrders],
            ['Cancelled', stats.cancelledOrders], ['Paid revenue', formatCurrency(stats.paidRevenue)],
          ].map(([label, value]) => (
            <div key={label} className="card"><div className="card-body">
              <div className="muted" style={{ fontSize: '.9rem' }}>{label}</div>
              <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '.2rem' }}>{value ?? 0}</div>
            </div></div>
          ))}
        </div>
      )}

      {tab === 'orders' && (
        <div className="card"><div className="table-wrap"><table>
          <thead><tr><th>ID</th><th>Date</th><th>Total</th><th>Status</th><th>Payment</th><th>Actions</th></tr></thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o.orderId}>
                <td>#{o.orderId}</td>
                <td>{formatDate(o.orderDate)}</td>
                <td>{formatCurrency(o.totalAmount)}</td>
                <td>{titleCase(o.status)}</td>
                <td>
                  <div>{titleCase(o.paymentStatus)} ({titleCase(o.paymentMethod)})</div>
                  <select defaultValue={o.paymentStatus} onChange={(e) => updatePaymentStatus(o.orderId, e.target.value)} className="input" style={{ padding: '.25rem .4rem', marginTop: '.3rem', minWidth: 130, fontSize: '.82rem' }}>
                    {['unpaid','paid','failed','refunded'].map(s => <option key={s} value={s}>{titleCase(s)}</option>)}
                  </select>
                </td>
                <td>
                  <select defaultValue={o.status} onChange={(e) => updateOrderStatus(o.orderId, e.target.value)} className="input" style={{ padding: '.35rem .5rem', minWidth: 150 }}>
                    {['pending','processing','shipped','delivered','cancelled'].map(s => <option key={s} value={s}>{titleCase(s)}</option>)}
                  </select>
                </td>
              </tr>
            ))}
            {!orders.length && <tr><td colSpan="6" className="empty">No orders yet.</td></tr>}
          </tbody>
        </table></div></div>
      )}

      {tab === 'products' && (
        <div className="card">
          <div className="card-body" style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap', paddingBottom: 0 }}>
            <div>
              <h3 style={{ margin: 0 }}>Catalog</h3>
              <p className="muted" style={{ margin: '.25rem 0 0', fontSize: '.9rem' }}>Edit prices, stock, descriptions, specs, imagery and merchandising flags.</p>
            </div>
            <button className="btn btn-primary btn-sm" onClick={() => openEditor(null)}>Add product</button>
          </div>
          <div className="table-wrap"><table>
            <thead><tr><th>ID</th><th>Name</th><th>Brand</th><th>Category</th><th>Price</th><th>Stock</th><th>Active</th><th>Actions</th></tr></thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.pid}>
                  <td>{p.pid}</td>
                  <td style={{ maxWidth: 280 }}>{p.name}</td>
                  <td>{p.brandName || '-'}</td>
                  <td>{p.categoryName || '-'}</td>
                  <td>{formatCurrency(p.price)}</td>
                  <td>{p.stock}</td>
                  <td>{p.active ? 'Yes' : 'No'}</td>
                  <td style={{ display: 'flex', gap: '.4rem', flexWrap: 'wrap' }}>
                    <button className="btn btn-secondary btn-sm" onClick={() => openEditor(p)}>Edit</button>
                    <button className="btn btn-outline btn-sm" onClick={() => toggleActive(p)}>{p.active ? 'Deactivate' : 'Activate'}</button>
                  </td>
                </tr>
              ))}
              {!products.length && <tr><td colSpan="8" className="empty">No products.</td></tr>}
            </tbody>
          </table></div>
        </div>
      )}

      {editorOpen && (
        <AdminProductEditor
          product={editorProduct}
          categories={categories}
          brands={brands}
          onClose={closeEditor}
          onSaved={onProductSaved}
        />
      )}

      {tab === 'users' && (
        <div className="card"><div className="table-wrap"><table>
          <thead><tr><th>UID</th><th>Name</th><th>Email</th><th>Phone</th><th>Role</th><th>Active</th><th>Action</th></tr></thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.uid}>
                <td>{u.uid}</td><td>{u.name}</td><td>{u.email}</td><td>{u.phoneNumber}</td>
                <td>{u.role}</td><td>{u.active ? 'Yes' : 'No'}</td>
                <td>{!isAdminRole(u.role) && <button className="btn btn-secondary btn-sm" onClick={() => toggleUser(u)}>{u.active ? 'Deactivate' : 'Activate'}</button>}</td>
              </tr>
            ))}
            {!users.length && <tr><td colSpan="7" className="empty">No users.</td></tr>}
          </tbody>
        </table></div></div>
      )}
    </div>
  );
}
