import { useEffect, useState } from 'react';
import api, { getErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import PrescriptionPanel from '../components/PrescriptionPanel';

export default function Profile() {
  const { user, refreshMe, setUser } = useAuth();
  const [profile, setProfile] = useState({ name: '', phoneNumber: '', email: '' });
  const [pwd, setPwd] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [saving, setSaving] = useState(false);
  const [changing, setChanging] = useState(false);

  useEffect(() => {
    if (user) setProfile({ name: user.name || '', phoneNumber: user.phoneNumber || '', email: user.email || '' });
  }, [user]);

  const saveProfile = async (e) => {
    e.preventDefault(); setErr(''); setMsg('');
    setSaving(true);
    try {
      const { data } = await api.put('/api/users/me', profile);
      setUser(data); localStorage.setItem('eyvora_user', JSON.stringify(data));
      setMsg('Profile updated successfully.');
    } catch (e2) { setErr(getErrorMessage(e2)); } finally { setSaving(false); }
  };

  const changePassword = async (e) => {
    e.preventDefault(); setErr(''); setMsg('');
    if (pwd.newPassword !== pwd.confirmPassword) { setErr('New password and confirmation do not match.'); return; }
    setChanging(true);
    try {
      await api.put('/api/users/me/password', pwd);
      setPwd({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setMsg('Password changed successfully.');
    } catch (e2) { setErr(getErrorMessage(e2)); } finally { setChanging(false); }
  };

  return (
    <div style={{ maxWidth: 800, margin: '0 auto', display: 'grid', gap: '1rem' }}>
      <div className="page-header"><h1>My profile</h1></div>
      {msg && <div className="alert success">{msg}</div>}
      {err && <div className="alert error">{err}</div>}

      <div className="card"><div className="card-body">
        <h3 style={{ marginTop: 0 }}>Account details</h3>
        <form onSubmit={saveProfile} className="form-grid">
          <div className="form-grid cols-2">
            <div className="field"><label>Full name</label><input className="input" value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} /></div>
            <div className="field"><label>Phone number</label><input className="input" value={profile.phoneNumber} onChange={(e) => setProfile({ ...profile, phoneNumber: e.target.value })} /></div>
          </div>
          <div className="field"><label>Email</label><input type="email" className="input" value={profile.email} onChange={(e) => setProfile({ ...profile, email: e.target.value })} /></div>
          <div className="muted" style={{ fontSize: '.9rem' }}>Role: <strong>{user?.role || 'user'}</strong></div>
          <div><button className="btn btn-primary" type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save changes'}</button></div>
        </form>
      </div></div>

      <div className="card"><div className="card-body">
        <h3 style={{ marginTop: 0 }}>Change password</h3>
        <form onSubmit={changePassword} className="form-grid">
          <div className="field"><label>Current password</label><input type="password" className="input" value={pwd.currentPassword} onChange={(e) => setPwd({ ...pwd, currentPassword: e.target.value })} autoComplete="current-password" /></div>
          <div className="form-grid cols-2">
            <div className="field"><label>New password</label><input type="password" className="input" value={pwd.newPassword} onChange={(e) => setPwd({ ...pwd, newPassword: e.target.value })} autoComplete="new-password" /><span className="form-hint">At least 8 characters with a letter and a number.</span></div>
            <div className="field"><label>Confirm new password</label><input type="password" className="input" value={pwd.confirmPassword} onChange={(e) => setPwd({ ...pwd, confirmPassword: e.target.value })} autoComplete="new-password" /></div>
          </div>
          <div><button className="btn btn-secondary" type="submit" disabled={changing}>{changing ? 'Updating...' : 'Update password'}</button></div>
        </form>
      </div></div>

      <PrescriptionPanel />
    </div>
  );
}
