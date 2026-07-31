import { useState, useEffect, useCallback } from 'react';
import { leaves } from '../api';

function formatDate(iso) { return new Date(iso).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' }); }

export default function Leaves() {
  const [tab, setTab] = useState('request');
  const [myLeaves, setMyLeaves] = useState([]);
  const [summary, setSummary] = useState(null);
  const [form, setForm] = useState({ leave_type: 'full', start_date: '', end_date: '', reason: '' });
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);

  const fetchData = useCallback(async () => {
    try {
      const data = await leaves.getMy();
      setMyLeaves(data.leaves);
      setSummary(data.summary);
    } catch (err) { setError(err.message); }
    finally { setFetching(false); }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setMsg('');
    try {
      await leaves.request(form);
      setMsg('Leave request submitted');
      setForm({ leave_type: 'full', start_date: '', end_date: '', reason: '' });
      fetchData();
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  };

  if (fetching) return <div className="dashboard" style={{ textAlign: 'center', paddingTop: 80, color: '#6b7280' }}>Loading...</div>;

  return (
    <div className="dashboard">
      <h2>Leave Management</h2>

      {error && <div className="error-msg">{error}</div>}
      {msg && <div className="success-msg">{msg}</div>}

      <div style={{ display: 'flex', gap: 16, marginBottom: 24 }}>
        <button className={`btn ${tab === 'request' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setTab('request')}>Request Leave</button>
        <button className={`btn ${tab === 'my' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setTab('my')}>My Leaves</button>
      </div>

      {tab === 'request' && (
        <div className="card">
          <h3>New Leave Request</h3>
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label>Leave Type</label>
              <select value={form.leave_type} onChange={(e) => setForm({ ...form, leave_type: e.target.value })} style={{ width: '100%', padding: '10px 14px', border: '2px solid #e5e7eb', borderRadius: 8, fontSize: 15 }}>
                <option value="full">Full Day</option>
                <option value="half">Half Day</option>
                <option value="wfh">Work From Home</option>
              </select>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div className="form-group">
                <label>Start Date</label>
                <input type="date" required value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} />
              </div>
              <div className="form-group">
                <label>End Date</label>
                <input type="date" required value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} />
              </div>
            </div>
            <div className="form-group">
              <label>Reason</label>
              <textarea rows={3} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="Reason for leave..." style={{ width: '100%', padding: '10px 14px', border: '2px solid #e5e7eb', borderRadius: 8, fontSize: 15, outline: 'none', fontFamily: 'inherit', resize: 'vertical' }} />
            </div>
            <button type="submit" className="btn btn-primary" disabled={loading}>{loading ? 'Submitting...' : 'Submit Request'}</button>
          </form>
        </div>
      )}

      {tab === 'my' && (
        <>
          {summary && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 24 }}>
              <div className="stat-box"><div className="stat-num">{summary.total_requests}</div><div>Total</div></div>
              <div className="stat-box stat-green"><div className="stat-num">{summary.approved}</div><div>Approved</div></div>
              <div className="stat-box stat-red"><div className="stat-num">{summary.rejected}</div><div>Rejected</div></div>
              <div className="stat-box stat-yellow"><div className="stat-num">{summary.pending}</div><div>Pending</div></div>
            </div>
          )}

          <div className="card">
            <h3>Leave History</h3>
            {myLeaves.length === 0 ? (
              <div className="empty-state">No leave requests yet.</div>
            ) : (
              <table className="records-table">
                <thead>
                  <tr><th>Type</th><th>From</th><th>To</th><th>Reason</th><th>Status</th><th>Remark</th></tr>
                </thead>
                <tbody>
                  {myLeaves.map(l => (
                    <tr key={l.id}>
                      <td style={{ textTransform: 'capitalize' }}>{l.leave_type}</td>
                      <td>{formatDate(l.start_date)}</td>
                      <td>{formatDate(l.end_date)}</td>
                      <td>{l.reason}</td>
                      <td>
                        <span className={`tag tag-${l.status}`}>{l.status}</span>
                      </td>
                      <td>{l.admin_remark || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </div>
  );
}
