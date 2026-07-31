const BASE = '/api';

async function request(path, options = {}) {
  const token = localStorage.getItem('token');
  const headers = { 'Content-Type': 'application/json', ...options.headers };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${BASE}${path}`, { ...options, headers });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Something went wrong');
  return data;
}

export const auth = {
  register: (body) => request('/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  login: (body) => request('/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  adminLogin: (body) => request('/auth/admin-login', { method: 'POST', body: JSON.stringify(body) }),
  me: () => request('/auth/me'),
  changePassword: (body) => request('/auth/change-password', { method: 'POST', body: JSON.stringify(body) }),
  forgotPassword: (body) => request('/auth/forgot-password', { method: 'POST', body: JSON.stringify(body) }),
  updateProfile: (body) => request('/auth/profile', { method: 'PUT', body: JSON.stringify(body) }),
  assignUser: (body) => request('/auth/assign', { method: 'POST', body: JSON.stringify(body) }),
  bulkAssign: (body) => request('/auth/assign/bulk', { method: 'POST', body: JSON.stringify(body) }),
};

export const attendance = {
  punchIn: (body) => request('/attendance/punch-in', { method: 'POST', body: JSON.stringify(body || {}) }),
  punchOut: () => request('/attendance/punch-out', { method: 'POST' }),
  status: () => request('/attendance/status'),
  myRecords: (page = 1) => request(`/attendance/my-records?page=${page}&limit=20`),
  userRecords: (userId, page = 1) => request(`/attendance/user/${userId}?page=${page}&limit=20`),
  editRecord: (userId, recordId, body) => request(`/attendance/user/${userId}/edit/${recordId}`, { method: 'PUT', body: JSON.stringify(body) }),
};

export const admin = {
  users: () => request('/admin/users'),
  userDetail: (userId) => request(`/admin/user/${userId}`),
  updateUser: (userId, body) => request(`/admin/user/${userId}`, { method: 'PUT', body: JSON.stringify(body) }),
  removeUser: (userId) => request(`/admin/user/${userId}`, { method: 'DELETE' }),
  passwordResetRequests: () => request('/admin/password-reset-requests'),
  resetUserPassword: (userId) => request(`/admin/reset-user-password/${userId}`, { method: 'POST' }),
};

export const tasks = {
  getMy: (date) => request(`/tasks/my?date=${date || new Date().toISOString().split('T')[0]}`),
  saveMy: (body) => request('/tasks/my', { method: 'PUT', body: JSON.stringify(body) }),
  getUser: (userId, date) => request(`/tasks/user/${userId}?date=${date || new Date().toISOString().split('T')[0]}`),
  saveUser: (userId, body) => request(`/tasks/user/${userId}`, { method: 'PUT', body: JSON.stringify(body) }),
};

export const leaves = {
  request: (body) => request('/leaves', { method: 'POST', body: JSON.stringify(body) }),
  getMy: () => request('/leaves/my'),
  getPending: () => request('/leaves/pending'),
  getAll: () => request('/leaves/all'),
  approve: (id) => request(`/leaves/${id}/approve`, { method: 'PUT' }),
  reject: (id, remark) => request(`/leaves/${id}/reject`, { method: 'PUT', body: JSON.stringify({ remark }) }),
};

export const overtime = {
  request: (body) => request('/overtime', { method: 'POST', body: JSON.stringify(body) }),
  getMy: () => request('/overtime/my'),
  getPending: () => request('/overtime/pending'),
  getAll: () => request('/overtime/all'),
  approve: (id) => request(`/overtime/${id}/approve`, { method: 'PUT' }),
  reject: (id) => request(`/overtime/${id}/reject`, { method: 'PUT' }),
};

export const shifts = {
  getAll: () => request('/shifts'),
  create: (body) => request('/shifts', { method: 'POST', body: JSON.stringify(body) }),
  update: (id, body) => request(`/shifts/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  getEmployee: (userId) => request(`/shifts/employee/${userId}`),
  assign: (body) => request('/shifts/assign', { method: 'POST', body: JSON.stringify(body) }),
};

export const holidays = {
  getAll: () => request('/holidays'),
  create: (body) => request('/holidays', { method: 'POST', body: JSON.stringify(body) }),
  remove: (id) => request(`/holidays/${id}`, { method: 'DELETE' }),
};

export const departments = {
  getAll: () => request('/departments'),
  create: (body) => request('/departments', { method: 'POST', body: JSON.stringify(body) }),
  update: (id, body) => request(`/departments/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  remove: (id) => request(`/departments/${id}`, { method: 'DELETE' }),
};

export const notifications = {
  getAll: () => request('/notifications'),
  readAll: () => request('/notifications/read-all', { method: 'PUT' }),
  read: (id) => request(`/notifications/${id}/read`, { method: 'PUT' }),
};

export const reports = {
  analytics: () => request('/reports/analytics'),
  timesheet: (userId, month) => request(`/reports/timesheet/${userId}?month=${month}`),
  exportCsv: (query = '') => request(`/reports/export${query}`),
};
