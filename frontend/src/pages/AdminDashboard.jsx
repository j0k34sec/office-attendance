import { useState, useEffect, useCallback } from 'react';
import { auth, admin, attendance, tasks, leaves, overtime, shifts, holidays, departments, reports } from '../api';

function formatTime(iso) { if (!iso) return '--:--'; return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); }
function formatDate(iso) { return new Date(iso).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' }); }
function toLocalDatetime(iso) {
  if (!iso) return ''; const d = new Date(iso); const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const TABS = ['analytics', 'employees', 'leaves', 'overtime', 'shifts', 'holidays', 'departments', 'reports', 'resets'];

export default function AdminDashboard({ user, refreshUser }) {
  const [tab, setTab] = useState('analytics');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  return (
    <div className="admin-dashboard">
      <div className="admin-tabs" style={{ flexWrap: 'wrap', gap: 2 }}>
        {TABS.map(t => (
          <button key={t} className={`tab-btn ${tab === t ? 'active' : ''}`} onClick={() => { setTab(t); setError(''); setSuccess(''); }}
            style={{ textTransform: 'capitalize' }}>{t}</button>
        ))}
      </div>

      {error && <div className="error-msg">{error}</div>}
      {success && <div className="success-msg">{success}</div>}

      {tab === 'analytics' && <AnalyticsTab user={user} setError={setError} />}
      {tab === 'employees' && <EmployeesTab setError={setError} setSuccess={setSuccess} />}
      {tab === 'leaves' && <LeavesTab setError={setError} setSuccess={setSuccess} />}
      {tab === 'overtime' && <OvertimeTab setError={setError} setSuccess={setSuccess} />}
      {tab === 'shifts' && <ShiftsTab setError={setError} setSuccess={setSuccess} />}
      {tab === 'holidays' && <HolidaysTab setError={setError} setSuccess={setSuccess} />}
      {tab === 'departments' && <DepartmentsTab setError={setError} setSuccess={setSuccess} />}
      {tab === 'reports' && <ReportsTab setError={setError} />}
      {tab === 'resets' && <PasswordResetsTab setError={setError} setSuccess={setSuccess} />}
    </div>
  );
}

function AnalyticsTab({ setError }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => { reports.analytics().then(setData).catch(e => setError(e.message)).finally(() => setLoading(false)); }, []);

  if (loading) return <div className="empty-state">Loading analytics...</div>;
  if (!data) return null;

  return (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 24 }}>
        <div className="stat-box stat-blue"><div className="stat-num">{data.totalEmployees}</div><div>Total Employees</div></div>
        <div className="stat-box stat-green"><div className="stat-num">{data.presentToday}</div><div>Present Today</div></div>
        <div className="stat-box stat-yellow"><div className="stat-num">{data.onLeaveToday}</div><div>On Leave Today</div></div>
        <div className="stat-box stat-red"><div className="stat-num">{data.lateToday}</div><div>Late Today</div></div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 24 }}>
        <div className="stat-box"><div className="stat-num">{data.avgHoursWeek}h</div><div>Avg Hours (7d)</div></div>
        <div className="stat-box stat-yellow"><div className="stat-num">{data.pendingLeaves}</div><div>Pending Leaves</div></div>
        <div className="stat-box stat-yellow"><div className="stat-num">{data.pendingOvertime}</div><div>Pending Overtime</div></div>
        <div className="stat-box"><div className="stat-num">{data.totalEmployees - data.presentToday - data.onLeaveToday}</div><div>Absent</div></div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <h3>Weekly Attendance Trend</h3>
        <div style={{ display: 'flex', gap: 8, marginTop: 12, alignItems: 'flex-end', height: 120 }}>
          {data.weeklyAttendance.map(d => {
            const pct = data.totalEmployees > 0 ? (d.count / data.totalEmployees) * 100 : 0;
            return (
              <div key={d.day} style={{ flex: 1, textAlign: 'center' }}>
                <div style={{ fontSize: 11, color: '#6b7280', marginBottom: 4 }}>{new Date(d.day).toLocaleDateString([], { weekday: 'short' })}</div>
                <div style={{ background: '#4361ee', height: Math.max(pct * 1.2, 4), borderRadius: '4px 4px 0 0', transition: 'height 0.3s' }}></div>
                <div style={{ fontSize: 11, fontWeight: 600, marginTop: 4 }}>{d.count}</div>
              </div>
            );
          })}
        </div>
      </div>

      {data.deptAttendance && data.deptAttendance.length > 0 && (
        <div className="card">
          <h3>Department-wise Present Today</h3>
          <table className="records-table" style={{ marginTop: 8 }}>
            <thead><tr><th>Department</th><th>Present</th></tr></thead>
            <tbody>
              {data.deptAttendance.map(d => (
                <tr key={d.name}><td>{d.name || 'Unassigned'}</td><td>{d.present}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function EmployeesTab({ setError, setSuccess }) {
  const [users, setUsers] = useState([]);
  const [assignForm, setAssignForm] = useState({ name: '', email: '', department_id: '' });
  const [assigned, setAssigned] = useState(null);
  const [aLoading, setALoading] = useState(false);
  const [aError, setAError] = useState('');
  const [selectedUser, setSelectedUser] = useState(null);
  const [records, setRecords] = useState([]);
  const [userTask, setUserTask] = useState(null);
  const [taskDesc, setTaskDesc] = useState('');
  const [taskDate, setTaskDate] = useState(new Date().toISOString().split('T')[0]);
  const [editingRecord, setEditingRecord] = useState(null);
  const [editInTime, setEditInTime] = useState('');
  const [editOutTime, setEditOutTime] = useState('');
  const [taskLoading, setTaskLoading] = useState(false);
  const [editError, setEditError] = useState('');
  const [deptList, setDeptList] = useState([]);
  const [bulkText, setBulkText] = useState('');
  const [bmMsg, setBmMsg] = useState('');

  const fetchUsers = useCallback(async () => {
    try { const d = await admin.users(); setUsers(d.users); } catch (e) { setError(e.message); }
  }, []);

  useEffect(() => { fetchUsers(); departments.getAll().then(d => setDeptList(d.departments)).catch(() => {}); }, [fetchUsers]);

  const handleAssign = async (e) => {
    e.preventDefault(); setAError(''); setALoading(true); setAssigned(null);
    try { const d = await auth.assignUser(assignForm); setAssigned(d); setAssignForm({ name: '', email: '', department_id: '' }); fetchUsers(); }
    catch (err) { setAError(err.message); }
    finally { setALoading(false); }
  };

  const handleBulkImport = async () => {
    const lines = bulkText.trim().split('\n').filter(l => l.trim());
    const employees = lines.map(line => {
      const parts = line.split(',');
      return { name: (parts[0] || '').trim(), email: (parts[1] || '').trim(), department_id: deptList.find(d => d.name === (parts[2] || '').trim())?.id || null };
    }).filter(e => e.name && e.email);
    if (employees.length === 0) return setBmMsg('No valid rows found. Format: Name, Email, Department');
    try {
      const data = await auth.bulkAssign({ employees });
      setBmMsg(`Created ${data.results.filter(r => r.status === 'created').length}, skipped ${data.results.filter(r => r.status === 'skipped').length}`);
      setBulkText(''); fetchUsers();
    } catch (e) { setBmMsg(e.message); }
  };

  const selectUser = async (u) => {
    setSelectedUser(u); setEditingRecord(null); setEditError('');
    try {
      const [rd, td] = await Promise.all([attendance.userRecords(u.id), tasks.getUser(u.id)]);
      setRecords(rd.records); setUserTask(td.task); setTaskDesc(td.task.description || ''); setTaskDate(td.task.date);
    } catch (e) { setEditError(e.message); }
  };

  const handleSaveTask = async () => {
    setTaskLoading(true); setEditError('');
    try { const d = await tasks.saveUser(selectedUser.id, { description: taskDesc, date: taskDate }); setUserTask(d.task); setSuccess('Task saved'); }
    catch (e) { setEditError(e.message); }
    finally { setTaskLoading(false); }
  };

  const startEdit = (r) => { setEditingRecord(r.id); setEditInTime(toLocalDatetime(r.punch_in)); setEditOutTime(r.punch_out ? toLocalDatetime(r.punch_out) : ''); };
  const cancelEdit = () => { setEditingRecord(null); setEditInTime(''); setEditOutTime(''); };

  const saveEdit = async (r) => {
    setTaskLoading(true); setEditError('');
    try {
      await attendance.editRecord(selectedUser.id, r.id, { punch_in: editInTime ? new Date(editInTime).toISOString() : undefined, punch_out: editOutTime ? new Date(editOutTime).toISOString() : null });
      setEditingRecord(null); selectUser(selectedUser); setSuccess('Record updated');
    } catch (e) { setEditError(e.message); }
    finally { setTaskLoading(false); }
  };

  const handleRemove = async (uid) => {
    if (!confirm('Delete this employee?')) return;
    try { await admin.removeUser(uid); setSelectedUser(null); fetchUsers(); }
    catch (e) { setEditError(e.message); }
  };

  if (selectedUser) {
    return (
      <div>
        <button className="btn btn-outline" onClick={() => setSelectedUser(null)} style={{ marginBottom: 16 }}>Back to Employees</button>
        <div className="card" style={{ marginBottom: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div><h3>{selectedUser.name}</h3><p style={{ color: '#6b7280', fontSize: 14 }}>{selectedUser.email} | {selectedUser.department?.name || 'No dept'} | {selectedUser.phone || 'No phone'}</p></div>
            <button className="btn btn-danger" style={{ padding: '6px 16px', fontSize: 13 }} onClick={() => handleRemove(selectedUser.id)}>Remove</button>
          </div>
        </div>
        {editError && <div className="error-msg">{editError}</div>}
        <div className="card" style={{ marginBottom: 16 }}>
          <h3>Task</h3>
          <div className="form-group"><label>Date</label><input type="date" value={taskDate} onChange={e => setTaskDate(e.target.value)} /></div>
          <div className="form-group"><label>Description</label>
            <textarea value={taskDesc} onChange={e => setTaskDesc(e.target.value)} rows={4}
              style={{ width: '100%', padding: '10px 14px', border: '2px solid #e5e7eb', borderRadius: 8, fontSize: 15, outline: 'none', fontFamily: 'inherit', resize: 'vertical' }} />
          </div>
          <button className="btn btn-primary" onClick={handleSaveTask} disabled={taskLoading}>Save Task</button>
        </div>
        <div className="card">
          <h3>Attendance</h3>
          {records.length === 0 ? <div className="empty-state">No records.</div> : (
            <table className="records-table">
              <thead><tr><th>Date</th><th>Punch In</th><th>Punch Out</th><th>Duration</th><th></th></tr></thead>
              <tbody>{records.map(r => {
                const isEditing = editingRecord === r.id;
                return (
                  <tr key={r.id}>
                    <td>{formatDate(r.punch_in)}</td>
                    <td>{isEditing ? <input type="datetime-local" value={editInTime} onChange={e => setEditInTime(e.target.value)} style={{ padding: '4px 8px', border: '1px solid #e5e7eb', borderRadius: 4, fontSize: 13 }} /> : formatTime(r.punch_in)}</td>
                    <td>{isEditing ? <input type="datetime-local" value={editOutTime} onChange={e => setEditOutTime(e.target.value)} style={{ padding: '4px 8px', border: '1px solid #e5e7eb', borderRadius: 4, fontSize: 13 }} /> : formatTime(r.punch_out)}</td>
                    <td>{r.punch_out ? Math.round((new Date(r.punch_out) - new Date(r.punch_in)) / 3600000 * 10) / 10 + 'h' : 'Active'}</td>
                    <td>{isEditing ? (
                      <div style={{ display: 'flex', gap: 4 }}>
                        <button className="btn btn-success" style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => saveEdit(r)}>Save</button>
                        <button className="btn btn-outline" style={{ padding: '4px 10px', fontSize: 12 }} onClick={cancelEdit}>Cancel</button>
                      </div>
                    ) : <button className="btn btn-outline" style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => startEdit(r)}>Edit</button>}</td>
                  </tr>
                );
              })}</tbody>
            </table>
          )}
        </div>
    </div>
  );
}

function PasswordResetsTab({ setError, setSuccess }) {
  const [requests, setRequests] = useState([]);
  const [users, setUsers] = useState([]);
  const [resetResult, setResetResult] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      admin.passwordResetRequests(),
      admin.users(),
    ]).then(([r, u]) => {
      setRequests(r.requests);
      setUsers(u.users);
    }).catch(e => setError(e.message))
    .finally(() => setLoading(false));
  }, []);

  const handleReset = async (userId) => {
    try {
      const data = await admin.resetUserPassword(userId);
      setResetResult(data);
      setSuccess(`Password reset for ${data.name}. Temp password: ${data.tempPassword}`);
      const r = await admin.passwordResetRequests();
      setRequests(r.requests);
    } catch (e) {
      setError(e.message);
    }
  };

  if (loading) return <div className="empty-state">Loading...</div>;

  return (
    <div>
      {resetResult && (
        <div className="temp-password-box" style={{ marginBottom: 16 }}>
          <strong>Password Reset!</strong>
          <p>Employee: {resetResult.name} ({resetResult.email})</p>
          <p>New Temp Password: <code>{resetResult.tempPassword}</code></p>
          <p className="hint">Share this password with the employee. They will be forced to change it on login.</p>
        </div>
      )}

      <div className="card">
        <h3>Password Reset Requests</h3>
        {requests.length === 0 ? (
          <div className="empty-state">No pending password reset requests.</div>
        ) : (
          <table className="records-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Message</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {requests.map(r => (
                <tr key={r.id}>
                  <td>{formatDate(r.created_at)}</td>
                  <td>{r.message}</td>
                  <td>{r.read ? <span className="tag tag-approved">Read</span> : <span className="tag tag-pending">New</span>}</td>
                  <td>
                    <button className="btn btn-primary" style={{ padding: '6px 14px', fontSize: 13 }} onClick={() => handleReset(r.user_id)}>
                      Reset Password
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <h3>All Employees</h3>
        <p style={{ fontSize: 13, color: '#6b7280', marginBottom: 12 }}>You can also reset any employee's password directly:</p>
        <table className="records-table">
          <thead><tr><th>Name</th><th>Email</th><th></th></tr></thead>
          <tbody>
            {users.map(u => (
              <tr key={u.id}>
                <td>{u.name}</td>
                <td>{u.email}</td>
                <td>
                  <button className="btn btn-outline" style={{ padding: '4px 12px', fontSize: 12 }} onClick={() => handleReset(u.id)}>
                    Reset
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

  return (
    <div>
      <div className="card" style={{ marginBottom: 16 }}>
        <h3>Assign Employee</h3>
        <form onSubmit={handleAssign} style={{ display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <div className="form-group" style={{ flex: 1, minWidth: 150 }}>
            <label>Name</label><input type="text" required value={assignForm.name} onChange={e => setAssignForm({ ...assignForm, name: e.target.value })} placeholder="Name" />
          </div>
          <div className="form-group" style={{ flex: 1, minWidth: 150 }}>
            <label>Email</label><input type="email" required value={assignForm.email} onChange={e => setAssignForm({ ...assignForm, email: e.target.value })} placeholder="Email" />
          </div>
          <div className="form-group" style={{ flex: 1, minWidth: 150 }}>
            <label>Department</label>
            <select value={assignForm.department_id} onChange={e => setAssignForm({ ...assignForm, department_id: e.target.value })}
              style={{ width: '100%', padding: '10px 14px', border: '2px solid #e5e7eb', borderRadius: 8, fontSize: 15 }}>
              <option value="">None</option>
              {deptList.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>
          <button type="submit" className="btn btn-primary" disabled={aLoading}>{aLoading ? 'Creating...' : 'Create'}</button>
        </form>
        {assigned && <div className="temp-password-box"><strong>Account created!</strong><p>Email: {assigned.email}</p><p>Password: <code>{assigned.tempPassword}</code></p></div>}
        {aError && <div className="error-msg">{aError}</div>}
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <h3>Bulk Import (CSV)</h3>
        <p style={{ fontSize: 13, color: '#6b7280', marginBottom: 8 }}>Format: Name,Email,Department (one per line)</p>
        <textarea value={bulkText} onChange={e => setBulkText(e.target.value)} rows={5} placeholder="John Doe,john@co.com,Engineering&#10;Jane Smith,jane@co.com,Marketing"
          style={{ width: '100%', padding: '10px 14px', border: '2px solid #e5e7eb', borderRadius: 8, fontSize: 14, outline: 'none', fontFamily: 'inherit', resize: 'vertical' }} />
        <button className="btn btn-primary" onClick={handleBulkImport} style={{ marginTop: 8 }}>Import Employees</button>
        {bmMsg && <div className="success-msg" style={{ marginTop: 8 }}>{bmMsg}</div>}
      </div>

      <div className="card">
        <h3>All Employees</h3>
        {users.length === 0 ? <div className="empty-state">No employees.</div> : (
          <div style={{ overflowX: 'auto' }}>
            <table className="records-table">
              <thead><tr><th>Name</th><th>Email</th><th>Dept</th><th>Password Set</th><th>Joined</th><th></th></tr></thead>
              <tbody>{users.map(u => (
                <tr key={u.id} style={{ cursor: 'pointer' }} onClick={() => selectUser(u)}>
                  <td>{u.name}</td><td>{u.email}</td><td>{u.department?.name || '--'}</td>
                  <td>{u.passwordChanged ? 'Yes' : 'No'}</td><td>{formatDate(u.createdAt)}</td>
                  <td><button className="btn btn-outline" style={{ padding: '4px 12px', fontSize: 12 }}>View</button></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function LeavesTab({ setError, setSuccess }) {
  const [pending, setPending] = useState([]);
  const [all, setAll] = useState([]);
  const [tab, setTab] = useState('pending');
  const [rejectRemark, setRejectRemark] = useState('');
  const [rejectId, setRejectId] = useState(null);

  const fetchData = useCallback(async () => {
    try { const [p, a] = await Promise.all([leaves.getPending(), leaves.getAll()]); setPending(p.leaves); setAll(a.leaves); }
    catch (e) { setError(e.message); }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const approve = async (id) => { try { await leaves.approve(id); fetchData(); setSuccess('Leave approved'); } catch (e) { setError(e.message); } };
  const reject = async () => { try { await leaves.reject(rejectId, rejectRemark); setRejectId(null); setRejectRemark(''); fetchData(); setSuccess('Leave rejected'); } catch (e) { setError(e.message); } };

  const list = tab === 'pending' ? pending : all;

  return (
    <div>
      <div style={{ display: 'flex', gap: 16, marginBottom: 16 }}>
        <button className={`btn ${tab === 'pending' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setTab('pending')}>Pending ({pending.length})</button>
        <button className={`btn ${tab === 'all' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setTab('all')}>All</button>
      </div>

      <div className="card">
        <h3>Leave Requests</h3>
        {list.length === 0 ? <div className="empty-state">No leave requests.</div> : (
          <table className="records-table">
            <thead><tr><th>Employee</th><th>Type</th><th>From</th><th>To</th><th>Reason</th><th>Status</th><th></th></tr></thead>
            <tbody>{list.map(l => (
              <tr key={l.id}>
                <td>{l.user_name}</td><td style={{ textTransform: 'capitalize' }}>{l.leave_type}</td>
                <td>{formatDate(l.start_date)}</td><td>{formatDate(l.end_date)}</td>
                <td>{l.reason}</td>
                <td><span className={`tag tag-${l.status}`}>{l.status}</span></td>
                <td>
                  {l.status === 'pending' && (
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button className="btn btn-success" style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => approve(l.id)}>Approve</button>
                      <button className="btn btn-danger" style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => setRejectId(l.id)}>Reject</button>
                    </div>
                  )}
                </td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </div>

      {rejectId && (
        <div className="modal-overlay" onClick={() => setRejectId(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h3>Reject Leave</h3>
            <div className="form-group"><label>Reason (optional)</label>
              <input type="text" value={rejectRemark} onChange={e => setRejectRemark(e.target.value)} placeholder="Reason for rejection" />
            </div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button className="btn btn-outline" onClick={() => setRejectId(null)}>Cancel</button>
              <button className="btn btn-danger" onClick={reject}>Reject</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function OvertimeTab({ setError, setSuccess }) {
  const [pending, setPending] = useState([]);
  const [all, setAll] = useState([]);
  const [tab, setTab] = useState('pending');

  const fetchData = useCallback(async () => {
    try { const [p, a] = await Promise.all([overtime.getPending(), overtime.getAll()]); setPending(p.records); setAll(a.records); }
    catch (e) { setError(e.message); }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const approve = async (id) => { try { await overtime.approve(id); fetchData(); setSuccess('Overtime approved'); } catch (e) { setError(e.message); } };
  const reject = async (id) => { try { await overtime.reject(id); fetchData(); setSuccess('Overtime rejected'); } catch (e) { setError(e.message); } };

  const list = tab === 'pending' ? pending : all;

  return (
    <div>
      <div style={{ display: 'flex', gap: 16, marginBottom: 16 }}>
        <button className={`btn ${tab === 'pending' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setTab('pending')}>Pending ({pending.length})</button>
        <button className={`btn ${tab === 'all' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setTab('all')}>All</button>
      </div>

      <div className="card">
        <h3>Overtime Requests</h3>
        {list.length === 0 ? <div className="empty-state">No requests.</div> : (
          <table className="records-table">
            <thead><tr><th>Employee</th><th>Date</th><th>Hours</th><th>Reason</th><th>Status</th><th></th></tr></thead>
            <tbody>{list.map(o => (
              <tr key={o.id}>
                <td>{o.user_name}</td><td>{o.date}</td><td>{o.hours}h</td><td>{o.reason}</td>
                <td><span className={`tag tag-${o.status}`}>{o.status}</span></td>
                <td>{o.status === 'pending' && (
                  <div style={{ display: 'flex', gap: 4 }}>
                    <button className="btn btn-success" style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => approve(o.id)}>Approve</button>
                    <button className="btn btn-danger" style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => reject(o.id)}>Reject</button>
                  </div>
                )}</td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function ShiftsTab({ setError, setSuccess }) {
  const [shiftList, setShiftList] = useState([]);
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState({ name: '', start_time: '', end_time: '' });
  const [assignForm, setAssignForm] = useState({ user_id: '', shift_id: '' });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    shifts.getAll().then(d => setShiftList(d.shifts)).catch(e => setError(e.message));
    admin.users().then(d => setUsers(d.users)).catch(() => {});
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault(); setLoading(true);
    try { await shifts.create(form); const d = await shifts.getAll(); setShiftList(d.shifts); setForm({ name: '', start_time: '', end_time: '' }); setSuccess('Shift created'); }
    catch (e) { setError(e.message); }
    finally { setLoading(false); }
  };

  const handleAssign = async (e) => {
    e.preventDefault(); setLoading(true);
    try { await shifts.assign(assignForm); setSuccess('Shift assigned'); }
    catch (e) { setError(e.message); }
    finally { setLoading(false); }
  };

  return (
    <div>
      <div className="card" style={{ marginBottom: 16 }}>
        <h3>Create Shift</h3>
        <form onSubmit={handleCreate} style={{ display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <div className="form-group" style={{ flex: 1, minWidth: 130 }}>
            <label>Name</label><input type="text" required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Morning" />
          </div>
          <div className="form-group" style={{ flex: 1, minWidth: 130 }}>
            <label>Start</label><input type="time" required value={form.start_time} onChange={e => setForm({ ...form, start_time: e.target.value })} />
          </div>
          <div className="form-group" style={{ flex: 1, minWidth: 130 }}>
            <label>End</label><input type="time" required value={form.end_time} onChange={e => setForm({ ...form, end_time: e.target.value })} />
          </div>
          <button type="submit" className="btn btn-primary" disabled={loading}>Create</button>
        </form>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <h3>Assign Shift to Employee</h3>
        <form onSubmit={handleAssign} style={{ display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <div className="form-group" style={{ flex: 1, minWidth: 150 }}>
            <label>Employee</label>
            <select required value={assignForm.user_id} onChange={e => setAssignForm({ ...assignForm, user_id: e.target.value })}
              style={{ width: '100%', padding: '10px 14px', border: '2px solid #e5e7eb', borderRadius: 8, fontSize: 15 }}>
              <option value="">Select</option>
              {users.map(u => <option key={u.id} value={u.id}>{u.name} ({u.email})</option>)}
            </select>
          </div>
          <div className="form-group" style={{ flex: 1, minWidth: 150 }}>
            <label>Shift</label>
            <select required value={assignForm.shift_id} onChange={e => setAssignForm({ ...assignForm, shift_id: e.target.value })}
              style={{ width: '100%', padding: '10px 14px', border: '2px solid #e5e7eb', borderRadius: 8, fontSize: 15 }}>
              <option value="">Select</option>
              {shiftList.map(s => <option key={s.id} value={s.id}>{s.name} ({s.start_time}-{s.end_time})</option>)}
            </select>
          </div>
          <button type="submit" className="btn btn-primary" disabled={loading}>Assign</button>
        </form>
      </div>

      <div className="card">
        <h3>All Shifts</h3>
        <table className="records-table">
          <thead><tr><th>Name</th><th>Start</th><th>End</th></tr></thead>
          <tbody>{shiftList.map(s => (
            <tr key={s.id}><td>{s.name}</td><td>{s.start_time}</td><td>{s.end_time}</td></tr>
          ))}</tbody>
        </table>
      </div>
    </div>
  );
}

function HolidaysTab({ setError, setSuccess }) {
  const [holidayList, setHolidayList] = useState([]);
  const [form, setForm] = useState({ name: '', date: '' });
  const [loading, setLoading] = useState(false);

  useEffect(() => { holidays.getAll().then(d => setHolidayList(d.holidays)).catch(e => setError(e.message)); }, []);

  const handleAdd = async (e) => {
    e.preventDefault(); setLoading(true);
    try { await holidays.create(form); const d = await holidays.getAll(); setHolidayList(d.holidays); setForm({ name: '', date: '' }); setSuccess('Holiday added'); }
    catch (e) { setError(e.message); }
    finally { setLoading(false); }
  };

  const handleRemove = async (id) => {
    try { await holidays.remove(id); setHolidayList(holidayList.filter(h => h.id !== id)); setSuccess('Holiday removed'); }
    catch (e) { setError(e.message); }
  };

  return (
    <div>
      <div className="card" style={{ marginBottom: 16 }}>
        <h3>Add Holiday</h3>
        <form onSubmit={handleAdd} style={{ display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <div className="form-group" style={{ flex: 1, minWidth: 150 }}>
            <label>Name</label><input type="text" required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="New Year" />
          </div>
          <div className="form-group" style={{ flex: 1, minWidth: 150 }}>
            <label>Date</label><input type="date" required value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} />
          </div>
          <button type="submit" className="btn btn-primary" disabled={loading}>Add</button>
        </form>
      </div>

      <div className="card">
        <h3>Holidays</h3>
        {holidayList.length === 0 ? <div className="empty-state">No holidays defined.</div> : (
          <table className="records-table">
            <thead><tr><th>Name</th><th>Date</th><th></th></tr></thead>
            <tbody>{holidayList.map(h => (
              <tr key={h.id}><td>{h.name}</td><td>{h.date}</td>
                <td><button className="btn btn-danger" style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => handleRemove(h.id)}>Remove</button></td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function DepartmentsTab({ setError, setSuccess }) {
  const [deptList, setDeptList] = useState([]);
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => { departments.getAll().then(d => setDeptList(d.departments)).catch(e => setError(e.message)); }, []);

  const handleAdd = async (e) => {
    e.preventDefault(); setLoading(true);
    try { await departments.create({ name }); const d = await departments.getAll(); setDeptList(d.departments); setName(''); setSuccess('Department added'); }
    catch (e) { setError(e.message); }
    finally { setLoading(false); }
  };

  const handleRemove = async (id) => {
    try { await departments.remove(id); setDeptList(deptList.filter(d => d.id !== id)); setSuccess('Department removed'); }
    catch (e) { setError(e.message); }
  };

  return (
    <div>
      <div className="card" style={{ marginBottom: 16 }}>
        <h3>Add Department</h3>
        <form onSubmit={handleAdd} style={{ display: 'flex', gap: 12, alignItems: 'flex-end' }}>
          <div className="form-group" style={{ flex: 1 }}>
            <label>Name</label><input type="text" required value={name} onChange={e => setName(e.target.value)} placeholder="Engineering" />
          </div>
          <button type="submit" className="btn btn-primary" disabled={loading}>Add</button>
        </form>
      </div>

      <div className="card">
        <h3>Departments</h3>
        {deptList.length === 0 ? <div className="empty-state">No departments.</div> : (
          <table className="records-table">
            <thead><tr><th>Name</th><th>Employees</th><th></th></tr></thead>
            <tbody>{deptList.map(d => (
              <tr key={d.id}><td>{d.name}</td><td>{d.employee_count}</td>
                <td><button className="btn btn-danger" style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => handleRemove(d.id)}>Remove</button></td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function ReportsTab({ setError }) {
  const [users, setUsers] = useState([]);
  const [selectedUser, setSelectedUser] = useState('');
  const [month, setMonth] = useState(new Date().toISOString().substring(0, 7));
  const [timesheet, setTimesheet] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => { admin.users().then(d => setUsers(d.users)).catch(() => {}); }, []);

  const handleView = async () => {
    if (!selectedUser) return;
    setLoading(true);
    try { const d = await reports.timesheet(selectedUser, month); setTimesheet(d); }
    catch (e) { setError(e.message); }
    finally { setLoading(false); }
  };

  const handleExport = () => {
    let url = '/api/reports/export';
    if (selectedUser) url += `?userId=${selectedUser}`;
    const token = localStorage.getItem('token');
    fetch(url, { headers: { 'Authorization': `Bearer ${token}` } })
      .then(res => res.blob())
      .then(blob => {
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'attendance_export.csv'; a.click();
      })
      .catch(e => setError(e.message));
  };

  return (
    <div>
      <div className="card" style={{ marginBottom: 16 }}>
        <h3>Export / Timesheet</h3>
        <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <div className="form-group" style={{ flex: 1, minWidth: 150 }}>
            <label>Employee</label>
            <select value={selectedUser} onChange={e => setSelectedUser(e.target.value)}
              style={{ width: '100%', padding: '10px 14px', border: '2px solid #e5e7eb', borderRadius: 8, fontSize: 15 }}>
              <option value="">All</option>
              {users.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
          </div>
          <div className="form-group" style={{ flex: 0.5, minWidth: 130 }}>
            <label>Month</label>
            <input type="month" value={month} onChange={e => setMonth(e.target.value)} style={{ width: '100%', padding: '10px 14px', border: '2px solid #e5e7eb', borderRadius: 8, fontSize: 15 }} />
          </div>
          <button className="btn btn-primary" onClick={handleView} disabled={!selectedUser || loading}>View Timesheet</button>
          <button className="btn btn-outline" onClick={handleExport}>Export CSV</button>
        </div>
      </div>

      {timesheet && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 12, marginBottom: 24 }}>
            <div className="stat-box"><div className="stat-num">{timesheet.summary.totalHours}h</div><div>Total Hours</div></div>
            <div className="stat-box"><div className="stat-num">{timesheet.summary.totalDays}</div><div>Total Days</div></div>
            <div className="stat-box stat-green"><div className="stat-num">{timesheet.summary.fullDays}</div><div>Full Days</div></div>
            <div className="stat-box stat-yellow"><div className="stat-num">{timesheet.summary.halfDays}</div><div>Half Days</div></div>
            <div className="stat-box stat-red"><div className="stat-num">{timesheet.summary.lateDays}</div><div>Late Days</div></div>
            <div className="stat-box"><div className="stat-num">{timesheet.summary.wfhDays}</div><div>WFH Days</div></div>
          </div>
          <div className="card">
            <h3>Records - {timesheet.summary.month}</h3>
            {timesheet.records.length === 0 ? <div className="empty-state">No records.</div> : (
              <table className="records-table">
                <thead><tr><th>Date</th><th>Type</th><th>Shift</th><th>Punch In</th><th>Punch Out</th><th>Duration</th><th>Late</th><th>Early</th></tr></thead>
                <tbody>{timesheet.records.map(r => {
                  const dur = r.punch_out ? Math.round((new Date(r.punch_out) - new Date(r.punch_in)) / 3600000 * 10) / 10 + 'h' : 'Active';
                  return (
                    <tr key={r.id}>
                      <td>{formatDate(r.punch_in)}</td>
                      <td style={{ textTransform: 'capitalize' }}>{r.punch_type}</td>
                      <td>{r.shift_name || '--'}</td>
                      <td>{formatTime(r.punch_in)}</td>
                      <td>{formatTime(r.punch_out)}</td>
                      <td>{dur}</td>
                      <td>{r.is_late ? <span style={{ color: '#e63946' }}>Yes</span> : 'No'}</td>
                      <td>{r.left_early ? <span style={{ color: '#f59e0b' }}>Yes</span> : 'No'}</td>
                    </tr>
                  );
                })}</tbody>
              </table>
            )}
          </div>
        </>
      )}
    </div>
  );
}
