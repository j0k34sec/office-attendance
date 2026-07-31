import { useState, useEffect, useCallback } from 'react';
import { overtime } from '../api';

export default function Overtime() {
  const [tab, setTab] = useState('request');
  const [records, setRecords] = useState([]);
  const [form, setForm] = useState({ date: '', hours: '', reason: '' });
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);

  const fetchData = useCallback(async () => {
    try { const data = await overtime.getMy(); setRecords(data.records); }
    catch (err) { setError(err.message); }
    finally { setFetching(false); }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setMsg('');
    try {
      await overtime.request(form);
      setMsg('Overtime request submitted');
      setForm({ date: '', hours: '', reason: '' });
      fetchData();
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  };

  if (fetching) return <div className="dashboard" style={{ textAlign: 'center', paddingTop: 80, color: '#6b7280' }}>Loading...</div>;

  return (
    <div className="dashboard">
      <h2>Overtime Management</h2>

      {error && <div className="error-msg">{error}</div>}
      {msg && <div className="success-msg">{msg}</div>}

      <div style={{ display: 'flex', gap: 16, marginBottom: 24 }}>
        <button className={`btn ${tab === 'request' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setTab('request')}>Request Overtime</button>
        <button className={`btn ${tab === 'my' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setTab('my')}>My Overtime</button>
      </div>

      {tab === 'request' && (
        <div className="card">
          <h3>New Overtime Request</h3>
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label>Date</label>
              <input type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Hours</label>
              <input type="number" required step="0.5" min="0.5" max="12" value={form.hours} onChange={(e) => setForm({ ...form, hours: e.target.value })} placeholder="e.g. 2.5" />
            </div>
            <div className="form-group">
              <label>Reason</label>
              <textarea rows={3} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="Reason for overtime..." style={{ width: '100%', padding: '10px 14px', border: '2px solid #e5e7eb', borderRadius: 8, fontSize: 15, outline: 'none', fontFamily: 'inherit', resize: 'vertical' }} />
            </div>
            <button type="submit" className="btn btn-primary" disabled={loading}>{loading ? 'Submitting...' : 'Submit Request'}</button>
          </form>
        </div>
      )}

      {tab === 'my' && (
        <div className="card">
          <h3>Overtime History</h3>
          {records.length === 0 ? (
            <div className="empty-state">No overtime requests yet.</div>
          ) : (
            <table className="records-table">
              <thead>
                <tr><th>Date</th><th>Hours</th><th>Reason</th><th>Status</th></tr>
              </thead>
              <tbody>
                {records.map(r => (
                  <tr key={r.id}>
                    <td>{r.date}</td>
                    <td>{r.hours}h</td>
                    <td>{r.reason}</td>
                    <td><span className={`tag tag-${r.status}`}>{r.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
