import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api, { getErrorMessage } from '../api/client';
import AdminProductEditor from '../components/AdminProductEditor';
import {
  fetchAdminContacts,
  fetchAdminLeads,
  updateAdminContact,
  updateAdminLead,
} from '../api/support';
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
  const [dealers, setDealers] = useState([]);
  const [emails, setEmails] = useState([]);
  const [emailPreview, setEmailPreview] = useState(null);
  const [contacts, setContacts] = useState([]);
  const [leads, setLeads] = useState([]);
  const [supportView, setSupportView] = useState('contacts');
  const [contactFilter, setContactFilter] = useState('all');
  const [leadFilter, setLeadFilter] = useState('all');
  const [activeContact, setActiveContact] = useState(null);
  const [contactDraft, setContactDraft] = useState({ status: 'open', adminNote: '' });
  const [savingContact, setSavingContact] = useState(false);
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
  const loadDealers = async () => {
    const { data } = await api.get('/api/admin/dealers?size=50');
    setDealers(data?.content || []);
  };
  const loadEmails = async () => {
    const { data } = await api.get('/api/admin/emails?size=50');
    setEmails(data?.content || []);
  };
  const loadContacts = async (status = contactFilter) => {
    const { data } = await fetchAdminContacts({
      status: status === 'all' ? undefined : status,
      size: 50,
    });
    setContacts(data?.content || []);
  };
  const loadLeads = async (status = leadFilter) => {
    const { data } = await fetchAdminLeads({
      status: status === 'all' ? undefined : status,
      size: 50,
    });
    setLeads(data?.content || []);
  };

  useEffect(() => {
    let mounted = true;
    async function load() {
      setLoading(true); setError('');
      try {
        await Promise.all([loadOverview(), loadOrders(), loadUsers(), loadProducts(), loadCategories(), loadBrands(), loadDealers(), loadEmails(), loadContacts('all'), loadLeads('all')]);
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

  const updateDealer = async (dealer, status) => {
    setMsg(''); setError('');
    let reason = '';
    if (status === 'rejected' || status === 'suspended') {
      const label = status === 'rejected' ? 'rejecting' : 'suspending';
      reason = window.prompt(`Reason for ${label} ${dealer.shopName}:`, '') || '';
      if (!reason.trim()) { setError('A reason is required.'); return; }
    }
    try {
      await api.patch(`/api/admin/dealers/${dealer.dealerId}/approval`, { status, reason });
      setMsg(`${dealer.shopName} is now ${status}.`);
      await Promise.all([loadDealers(), loadOverview()]);
    } catch (e) { setError(getErrorMessage(e)); }
  };

  const openEmail = async (email) => {
    setError('');
    try {
      const { data } = await api.get(`/api/admin/emails/${email.notificationId}`);
      setEmailPreview(data);
    } catch (e) { setError(getErrorMessage(e, 'Could not load the email.')); }
  };

  const openContact = (contact) => {
    setError('');
    setActiveContact(contact);
    setContactDraft({ status: contact.status, adminNote: contact.adminNote || '' });
  };

  const saveContact = async () => {
    if (!activeContact) return;
    setMsg(''); setError('');
    setSavingContact(true);
    try {
      await updateAdminContact(activeContact.contactId, contactDraft);
      setMsg(`Contact ${activeContact.reference} updated.`);
      setActiveContact(null);
      await loadContacts();
    } catch (e) { setError(getErrorMessage(e, 'Could not update the contact message.')); }
    finally { setSavingContact(false); }
  };

  const updateLeadStatus = async (lead, status) => {
    setMsg(''); setError('');
    try {
      await updateAdminLead(lead.leadId, { status });
      setMsg(`Lead ${lead.reference} is now ${status}.`);
      await loadLeads();
    } catch (e) { setError(getErrorMessage(e, 'Could not update the lead.')); }
  };

  const changeContactFilter = async (status) => {
    setContactFilter(status);
    setError('');
    try { await loadContacts(status); }
    catch (e) { setError(getErrorMessage(e, 'Could not filter contact messages.')); }
  };

  const changeLeadFilter = async (status) => {
    setLeadFilter(status);
    setError('');
    try { await loadLeads(status); }
    catch (e) { setError(getErrorMessage(e, 'Could not filter leads.')); }
  };

  if (loading) return <div className="spinner" />;

  const tabs = [['overview','Overview'],['orders','Orders'],['products','Products'],['dealers','Dealers'],['support','Support'],['emails','Email outbox'],['users','Users']];

  const dealerStatusClass = (status) => {
    const v = String(status || '').toLowerCase();
    if (v === 'approved') return 'pill success';
    if (v === 'rejected' || v === 'suspended') return 'pill danger';
    return 'pill warn';
  };

  const contactStatusClass = (status) => {
    const v = String(status || '').toLowerCase();
    if (v === 'resolved') return 'pill success';
    if (v === 'in_progress') return 'pill accent';
    return 'pill warn';
  };

  const leadStatusClass = (status) => {
    const v = String(status || '').toLowerCase();
    if (v === 'qualified') return 'pill success';
    if (v === 'closed') return 'pill danger';
    if (v === 'contacted') return 'pill accent';
    return 'pill warn';
  };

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
        <>
          <h3 style={{ marginTop: 0 }}>Marketplace</h3>
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', marginBottom: '1.25rem' }}>
            {[
              ['Dealers', stats.totalDealers], ['Approved shops', stats.approvedDealers],
              ['Pending approval', stats.pendingDealers], ['Suspended', stats.suspendedDealers],
              ['Marketplace GMV', formatCurrency(stats.marketplaceGmv)],
              ['Commission earned', formatCurrency(stats.commissionEarned)],
              ['Try-ons in review', stats.pendingTryOns],
            ].map(([label, value]) => (
              <div key={label} className="card"><div className="card-body">
                <div className="muted" style={{ fontSize: '.9rem' }}>{label}</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '.2rem' }}>{value ?? 0}</div>
              </div></div>
            ))}
          </div>

          <h3>Top dealers</h3>
          <div className="card" style={{ marginBottom: '1.5rem' }}><div className="table-wrap"><table>
            <thead><tr><th>Shop</th><th>City</th><th>Shipments</th><th>Gross sales</th><th>Commission</th></tr></thead>
            <tbody>
              {(stats.topDealers || []).map((d) => (
                <tr key={d.dealerId}>
                  <td><strong>{d.shopName}</strong></td>
                  <td>{d.city || '—'}</td>
                  <td>{d.subOrders}</td>
                  <td>{formatCurrency(d.grossSales)}</td>
                  <td>{formatCurrency(d.commission)}</td>
                </tr>
              ))}
              {!(stats.topDealers || []).length && <tr><td colSpan="5" className="empty">No dealer sales yet.</td></tr>}
            </tbody>
          </table></div></div>

          <h3>Orders</h3>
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
        </>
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

      {tab === 'dealers' && (
        <div className="card">
          <div className="card-body" style={{ paddingBottom: 0 }}>
            <h3 style={{ margin: 0 }}>Dealer approvals</h3>
            <p className="muted" style={{ margin: '.25rem 0 0', fontSize: '.9rem' }}>
              Approve shops to make their listings live. Rejecting or suspending a shop hides its products from the storefront and blocks fulfilment.
            </p>
          </div>
          <div className="table-wrap"><table>
            <thead><tr><th>Shop</th><th>City</th><th>Contact</th><th>GSTIN</th><th>Commission</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              {dealers.map((d) => (
                <tr key={d.dealerId}>
                  <td>
                    <strong>{d.shopName}</strong>
                    <div className="muted" style={{ fontSize: '.78rem' }}>{d.slug}</div>
                  </td>
                  <td>{d.city}<div className="muted" style={{ fontSize: '.78rem' }}>{d.state}</div></td>
                  <td>
                    {d.contactEmail}
                    <div className="muted" style={{ fontSize: '.78rem' }}>{d.phone}</div>
                  </td>
                  <td className="muted">{d.gstNumber || '—'}</td>
                  <td>{Number(d.commissionRate || 0).toFixed(0)}%</td>
                  <td>
                    <span className={dealerStatusClass(d.approvalStatus)}>{titleCase(d.approvalStatus)}</span>
                    {d.rejectionReason && <div className="muted" style={{ fontSize: '.75rem', marginTop: '.25rem' }}>{d.rejectionReason}</div>}
                  </td>
                  <td style={{ display: 'flex', gap: '.4rem', flexWrap: 'wrap' }}>
                    {d.approvalStatus !== 'approved' && (
                      <button className="btn btn-primary btn-sm" onClick={() => updateDealer(d, 'approved')}>Approve</button>
                    )}
                    {d.approvalStatus === 'pending' && (
                      <button className="btn btn-outline btn-sm" onClick={() => updateDealer(d, 'rejected')}>Reject</button>
                    )}
                    {d.approvalStatus === 'approved' && (
                      <button className="btn btn-outline btn-sm" onClick={() => updateDealer(d, 'suspended')}>Suspend</button>
                    )}
                  </td>
                </tr>
              ))}
              {!dealers.length && <tr><td colSpan="7" className="empty">No dealers yet.</td></tr>}
            </tbody>
          </table></div>
        </div>
      )}

      {tab === 'support' && (
        <div>
          <div className="toolbar" style={{ marginBottom: '1rem' }}>
            <button className={`btn btn-sm ${supportView === 'contacts' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setSupportView('contacts')}>
              Contact messages ({contacts.length})
            </button>
            <button className={`btn btn-sm ${supportView === 'leads' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setSupportView('leads')}>
              WhatsApp leads ({leads.length})
            </button>
          </div>

          {supportView === 'contacts' && (
            <div className="card">
              <div className="card-body" style={{ paddingBottom: 0, display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
                <div>
                  <h3 style={{ margin: 0 }}>Contact messages</h3>
                  <p className="muted" style={{ margin: '.25rem 0 0', fontSize: '.9rem' }}>
                    Messages sent from the About / Contact Us page. References are customer-facing.
                  </p>
                </div>
                <select className="input" style={{ maxWidth: 190 }} value={contactFilter} onChange={(e) => changeContactFilter(e.target.value)} aria-label="Filter contact messages by status">
                  <option value="all">All statuses</option>
                  <option value="open">Open</option>
                  <option value="in_progress">In progress</option>
                  <option value="resolved">Resolved</option>
                </select>
              </div>
              <div className="table-wrap"><table>
                <thead><tr><th>Reference</th><th>From</th><th>Subject</th><th>Message</th><th>Status</th><th>Received</th><th>Action</th></tr></thead>
                <tbody>
                  {contacts.map((c) => (
                    <tr key={c.contactId}>
                      <td><strong>{c.reference}</strong></td>
                      <td>
                        {c.fullName}
                        <div className="muted" style={{ fontSize: '.78rem' }}>{c.email}</div>
                      </td>
                      <td>{c.category}</td>
                      <td style={{ maxWidth: 300 }} className="muted">{c.message.slice(0, 90)}{c.message.length > 90 ? '…' : ''}</td>
                      <td><span className={contactStatusClass(c.status)}>{titleCase(c.status)}</span></td>
                      <td>{formatDate(c.createdAt)}</td>
                      <td><button className="btn btn-secondary btn-sm" onClick={() => openContact(c)}>View</button></td>
                    </tr>
                  ))}
                  {!contacts.length && <tr><td colSpan="7" className="empty">No contact messages yet.</td></tr>}
                </tbody>
              </table></div>
            </div>
          )}

          {supportView === 'leads' && (
            <div className="card">
              <div className="card-body" style={{ paddingBottom: 0, display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
                <div>
                  <h3 style={{ margin: 0 }}>WhatsApp leads</h3>
                  <p className="muted" style={{ margin: '.25rem 0 0', fontSize: '.9rem' }}>
                    Captured by the three-question style finder. Update the status as the team follows up.
                  </p>
                </div>
                <select className="input" style={{ maxWidth: 190 }} value={leadFilter} onChange={(e) => changeLeadFilter(e.target.value)} aria-label="Filter leads by status">
                  <option value="all">All statuses</option>
                  <option value="new">New</option>
                  <option value="contacted">Contacted</option>
                  <option value="qualified">Qualified</option>
                  <option value="closed">Closed</option>
                </select>
              </div>
              <div className="table-wrap"><table>
                <thead><tr><th>Reference</th><th>Looking for</th><th>Purpose</th><th>WhatsApp</th><th>Status</th><th>Captured</th><th>Update</th></tr></thead>
                <tbody>
                  {leads.map((l) => (
                    <tr key={l.leadId}>
                      <td><strong>{l.reference}</strong></td>
                      <td>{l.interest}</td>
                      <td>{l.purpose}</td>
                      <td>{l.countryCode} {l.whatsappNumber}</td>
                      <td><span className={leadStatusClass(l.status)}>{titleCase(l.status)}</span></td>
                      <td>{formatDate(l.createdAt)}</td>
                      <td>
                        <select
                          className="input"
                          style={{ padding: '.35rem .5rem', minWidth: 130 }}
                          value={l.status}
                          onChange={(e) => updateLeadStatus(l, e.target.value)}
                          aria-label={`Update status for lead ${l.reference}`}
                        >
                          {['new', 'contacted', 'qualified', 'closed'].map((s) => (
                            <option key={s} value={s}>{titleCase(s)}</option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                  {!leads.length && <tr><td colSpan="7" className="empty">No leads captured yet.</td></tr>}
                </tbody>
              </table></div>
            </div>
          )}
        </div>
      )}

      {activeContact && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem', zIndex: 60 }}
          onClick={() => setActiveContact(null)}
        >
          <div className="card" style={{ maxWidth: 620, width: '100%', maxHeight: '90vh', overflowY: 'auto' }} onClick={(e) => e.stopPropagation()}>
            <div className="card-body">
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', alignItems: 'flex-start' }}>
                <div>
                  <h3 style={{ margin: 0 }}>{activeContact.reference}</h3>
                  <p className="muted" style={{ margin: '.25rem 0 0', fontSize: '.85rem' }}>
                    {activeContact.category} · {formatDate(activeContact.createdAt)}
                  </p>
                </div>
                <button className="btn btn-secondary btn-sm" onClick={() => setActiveContact(null)}>Close</button>
              </div>

              <div style={{ margin: '1.1rem 0', display: 'grid', gap: '.35rem', fontSize: '.9rem' }}>
                <div><strong>{activeContact.fullName}</strong></div>
                <div className="muted">
                  <a href={`mailto:${activeContact.email}`}>{activeContact.email}</a>
                  {activeContact.phone ? ` · ${activeContact.phone}` : ''}
                </div>
                {activeContact.userUid && <div className="muted">Customer UID {activeContact.userUid}</div>}
              </div>

              <div style={{ background: 'var(--surface-2)', border: '1px solid var(--line)', borderRadius: 12, padding: '1rem', whiteSpace: 'pre-wrap', fontSize: '.93rem' }}>
                {activeContact.message}
              </div>

              <div className="form-grid" style={{ marginTop: '1.1rem' }}>
                <div className="field">
                  <label htmlFor="support-status">Status</label>
                  <select
                    id="support-status"
                    value={contactDraft.status}
                    onChange={(e) => setContactDraft((prev) => ({ ...prev, status: e.target.value }))}
                  >
                    <option value="open">Open</option>
                    <option value="in_progress">In progress</option>
                    <option value="resolved">Resolved</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="support-note">Internal note</label>
                  <textarea
                    id="support-note"
                    value={contactDraft.adminNote}
                    onChange={(e) => setContactDraft((prev) => ({ ...prev, adminNote: e.target.value }))}
                    maxLength={500}
                    rows={3}
                    placeholder="Visible only to staff"
                  />
                </div>
              </div>

              <div className="toolbar" style={{ marginTop: '1rem', marginBottom: 0 }}>
                <button className="btn btn-primary" onClick={saveContact} disabled={savingContact}>
                  {savingContact ? 'Saving…' : 'Save changes'}
                </button>
                <button className="btn btn-secondary" onClick={() => setActiveContact(null)}>Cancel</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'emails' && (
        <div className="card">
          <div className="card-body" style={{ paddingBottom: 0 }}>
            <h3 style={{ margin: 0 }}>Email outbox</h3>
            <p className="muted" style={{ margin: '.25rem 0 0', fontSize: '.9rem' }}>
              Every transactional email is rendered and stored here. Preview rows are kept when SMTP is disabled, so the demo never depends on a mail server.
            </p>
          </div>
          <div className="table-wrap"><table>
            <thead><tr><th>#</th><th>Type</th><th>Recipient</th><th>Subject</th><th>Status</th><th>Created</th><th>Action</th></tr></thead>
            <tbody>
              {emails.map((e) => (
                <tr key={e.notificationId}>
                  <td>{e.notificationId}</td>
                  <td>{titleCase(e.type || e.notificationType)}</td>
                  <td>{e.recipient}</td>
                  <td style={{ maxWidth: 320 }}>{e.subject || '—'}</td>
                  <td>
                    <span className={e.status === 'sent' ? 'pill success' : e.status === 'failed' ? 'pill danger' : 'pill warn'}>
                      {titleCase(e.status)}
                    </span>
                    {e.lastError && <div className="muted" style={{ fontSize: '.72rem', marginTop: '.25rem' }}>{e.lastError}</div>}
                  </td>
                  <td>{formatDate(e.createdAt)}</td>
                  <td><button className="btn btn-secondary btn-sm" onClick={() => openEmail(e)}>Preview</button></td>
                </tr>
              ))}
              {!emails.length && <tr><td colSpan="7" className="empty">No emails stored yet.</td></tr>}
            </tbody>
          </table></div>
        </div>
      )}

      {emailPreview && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem', zIndex: 60 }}
          onClick={() => setEmailPreview(null)}
        >
          <div className="card" style={{ maxWidth: 760, width: '100%', maxHeight: '90vh', display: 'flex', flexDirection: 'column' }} onClick={(e) => e.stopPropagation()}>
            <div className="card-body" style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', alignItems: 'flex-start' }}>
              <div>
                <h3 style={{ margin: 0 }}>{emailPreview.subject || 'Email preview'}</h3>
                <p className="muted" style={{ margin: '.25rem 0 0', fontSize: '.85rem' }}>
                  To {emailPreview.recipient} · {titleCase(emailPreview.type)} · {titleCase(emailPreview.status)}
                </p>
              </div>
              <button className="btn btn-secondary btn-sm" onClick={() => setEmailPreview(null)}>Close</button>
            </div>
            <div style={{ padding: '0 1rem 1rem', flex: 1, minHeight: 0 }}>
              <iframe
                title="Email preview"
                srcDoc={emailPreview.bodyHtml || '<p style="font-family:sans-serif;padding:16px">No stored body for this email.</p>'}
                sandbox=""
                style={{ width: '100%', height: '60vh', border: '1px solid var(--border)', borderRadius: 8, background: '#fff' }}
              />
            </div>
          </div>
        </div>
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
