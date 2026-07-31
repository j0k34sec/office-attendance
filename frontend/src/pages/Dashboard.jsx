import { useState, useEffect, useCallback } from 'react';
import { attendance, tasks } from '../api';

function formatTime(iso) {
  if (!iso) return '--:--';
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatDate(iso) {
  return new Date(iso).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
}

export default function Dashboard({ refreshUser }) {
  const [status, setStatus] = useState({ isPunchedIn: false, todayRecord: null, isHoliday: false });
  const [records, setRecords] = useState([]);
  const [task, setTask] = useState(null);
  const [taskDesc, setTaskDesc] = useState('');
  const [taskDate, setTaskDate] = useState(new Date().toISOString().split('T')[0]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [taskLoading, setTaskLoading] = useState(false);
  const [error, setError] = useState('');
  const [taskMsg, setTaskMsg] = useState('');
  const [punchType, setPunchType] = useState('full');

  const fetchData = useCallback(async () => {
    try {
      const [statusData, recordsData, taskData] = await Promise.all([
        attendance.status(),
        attendance.myRecords(),
        tasks.getMy(),
      ]);
      setStatus(statusData);
      setRecords(recordsData.records);
      setTask(taskData.task);
      setTaskDesc(taskData.task.description || '');
      setTaskDate(taskData.task.date);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handlePunchIn = async () => {
    setActionLoading(true);
    setError('');
    try { await attendance.punchIn({ punch_type: punchType }); await fetchData(); }
    catch (err) { setError(err.message); }
    finally { setActionLoading(false); }
  };

  const handlePunchOut = async () => {
    setActionLoading(true);
    setError('');
    try { await attendance.punchOut(); await fetchData(); }
    catch (err) { setError(err.message); }
    finally { setActionLoading(false); }
  };

  const handleSaveTask = async () => {
    setTaskLoading(true);
    setTaskMsg('');
    try { await tasks.saveMy({ description: taskDesc, date: taskDate }); setTaskMsg('Task saved'); }
    catch (err) { setError(err.message); }
    finally { setTaskLoading(false); }
  };

  const handleDateChange = async (date) => {
    setTaskDate(date);
    try { const data = await tasks.getMy(date); setTask(data.task); setTaskDesc(data.task.description || ''); }
    catch (err) { setError(err.message); }
  };

  if (loading) return <div className="container" style={{ textAlign: 'center', paddingTop: 80, color: '#6b7280' }}>Loading...</div>;

  return (
    <div className="dashboard">
      <h2>Attendance Dashboard</h2>

      {error && <div className="error-msg" style={{ marginBottom: 16 }}>{error}</div>}
      {status.isHoliday && <div className="info-msg" style={{ marginBottom: 16 }}>Today is a holiday!</div>}

      <div className="status-card">
        <h3>Today's Status</h3>
        <div className={`status-badge ${status.isPunchedIn ? 'status-in' : 'status-out'}`}>
          {status.isPunchedIn ? 'PUNCHED IN' : 'PUNCHED OUT'}
        </div>

        {status.todayRecord && (
          <div className="punch-time">
            <div>Punch In: {formatTime(status.todayRecord.punch_in)}</div>
            {status.todayRecord.punch_out && <div>Punch Out: {formatTime(status.todayRecord.punch_out)}</div>}
            {status.todayRecord.is_late ? <div style={{ color: '#e63946', fontWeight: 500 }}>Late arrival</div> : null}
            {status.todayRecord.left_early ? <div style={{ color: '#e63946', fontWeight: 500 }}>Early departure</div> : null}
            {status.todayRecord.shift_name && <div style={{ fontSize: 13, color: '#6b7280' }}>Shift: {status.todayRecord.shift_name}</div>}
          </div>
        )}

        <div style={{ marginBottom: 16 }}>
          <label style={{ fontSize: 14, fontWeight: 500, marginRight: 8 }}>Type:</label>
          <select value={punchType} onChange={(e) => setPunchType(e.target.value)} style={{ padding: '6px 12px', border: '2px solid #e5e7eb', borderRadius: 8, fontSize: 14 }}>
            <option value="full">Full Day</option>
            <option value="half">Half Day</option>
            <option value="wfh">Work From Home</option>
          </select>
        </div>

        <div className="punch-actions">
          <button className="btn btn-success" onClick={handlePunchIn} disabled={actionLoading || status.isPunchedIn || status.isHoliday}>
            Punch In
          </button>
          <button className="btn btn-danger" onClick={handlePunchOut} disabled={actionLoading || !status.isPunchedIn}>
            Punch Out
          </button>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 32 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h3 style={{ fontSize: 18, fontWeight: 600, margin: 0 }}>Daily Task</h3>
          <input type="date" value={taskDate} onChange={(e) => handleDateChange(e.target.value)} style={{ padding: '6px 10px', border: '2px solid #e5e7eb', borderRadius: 8, fontSize: 14 }} />
        </div>
        <div className="form-group">
          <textarea value={taskDesc} onChange={(e) => setTaskDesc(e.target.value)} placeholder="What did you work on today?" rows={4}
            style={{ width: '100%', padding: '10px 14px', border: '2px solid #e5e7eb', borderRadius: 8, fontSize: 15, outline: 'none', fontFamily: 'inherit', resize: 'vertical' }} />
        </div>
        {taskMsg && <div className="success-msg">{taskMsg}</div>}
        <button className="btn btn-primary" onClick={handleSaveTask} disabled={taskLoading}>{taskLoading ? 'Saving...' : 'Save Task'}</button>
      </div>

      <div className="section-title">Recent Records</div>
      {records.length === 0 ? (
        <div className="empty-state">No attendance records yet. Start by punching in!</div>
      ) : (
        <table className="records-table">
          <thead>
            <tr><th>Date</th><th>Type</th><th>Shift</th><th>Punch In</th><th>Punch Out</th><th>Duration</th><th>Status</th></tr>
          </thead>
          <tbody>
            {records.map((r) => {
              const duration = r.punch_out ? Math.round((new Date(r.punch_out) - new Date(r.punch_in)) / 3600000 * 10) / 10 + 'h' : 'Active';
              return (
                <tr key={r.id}>
                  <td>{formatDate(r.punch_in)}</td>
                  <td style={{ textTransform: 'capitalize' }}>{r.punch_type}</td>
                  <td>{r.shift_name || '--'}</td>
                  <td>{formatTime(r.punch_in)}</td>
                  <td>{formatTime(r.punch_out)}</td>
                  <td>{duration}</td>
                  <td>{r.is_late ? <span style={{ color: '#e63946' }}>Late</span> : r.left_early ? <span style={{ color: '#f59e0b' }}>Early</span> : 'On Time'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}
