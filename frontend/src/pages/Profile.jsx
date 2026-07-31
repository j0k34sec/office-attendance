import { useState, useEffect } from 'react';
import { auth, shifts } from '../api';

export default function Profile({ user, onUpdate, dark, toggleDark }) {
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [avatar, setAvatar] = useState(user?.avatar || '');
  const [myShift, setMyShift] = useState(null);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user?.role === 'employee') {
      shifts.getEmployee(user.id).then(d => setMyShift(d.shifts?.[0])).catch(() => {});
    }
  }, [user]);

  const handleSave = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMsg('');
    setError('');
    try {
      await auth.updateProfile({ name, phone, avatar });
      setMsg('Profile updated');
      onUpdate();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="dashboard">
      <h2>Profile Settings</h2>
      {msg && <div className="success-msg">{msg}</div>}
      {error && <div className="error-msg">{error}</div>}

      <div className="card" style={{ marginBottom: 24 }}>
        <form onSubmit={handleSave}>
          <div className="form-group">
            <label>Name</label>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div className="form-group">
            <label>Email</label>
            <input type="email" value={user?.email || ''} disabled style={{ background: '#f3f4f6' }} />
          </div>
          <div className="form-group">
            <label>Phone</label>
            <input type="text" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+1 234 567 8900" />
          </div>
          <div className="form-group">
            <label>Avatar URL</label>
            <input type="text" value={avatar} onChange={(e) => setAvatar(e.target.value)} placeholder="https://..." />
          </div>
          {avatar && (
            <div style={{ marginBottom: 16 }}>
              <img src={avatar} alt="avatar" style={{ width: 80, height: 80, borderRadius: '50%', objectFit: 'cover', border: '3px solid #4361ee' }} onError={(e) => e.target.style.display = 'none'} />
            </div>
          )}
          <button type="submit" className="btn btn-primary" disabled={loading}>{loading ? 'Saving...' : 'Save Changes'}</button>
        </form>
      </div>

      <div className="card" style={{ marginBottom: 24 }}>
        <h3>Appearance</h3>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 8 }}>
          <span style={{ fontSize: 14 }}>{dark ? 'Dark Mode' : 'Light Mode'}</span>
          <button className="btn btn-outline" onClick={toggleDark}>Toggle</button>
        </div>
      </div>

      {user?.role === 'employee' && (
        <div className="card">
          <h3>My Information</h3>
          <div style={{ marginTop: 8, fontSize: 14, color: '#6b7280' }}>
            <p>Department: {user?.department?.name || 'Not assigned'}</p>
            <p>Shift: {myShift ? `${myShift.shift_name} (${myShift.start_time} - ${myShift.end_time})` : 'Not assigned'}</p>
          </div>
        </div>
      )}
    </div>
  );
}
