import { Router } from 'express';
import bcrypt from 'bcryptjs';
import db from '../db.js';
import { generateToken, authenticate } from '../auth.js';

const router = Router();

function randomPassword() {
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$';
  let pw = '';
  for (let i = 0; i < 10; i++) pw += chars[Math.floor(Math.random() * chars.length)];
  return pw;
}

router.post('/register', (req, res) => {
  return res.status(403).json({ error: 'Self-registration is disabled. Contact your admin to create an account.' });
});

router.post('/login', (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email and password are required' });

  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!user || !bcrypt.compareSync(password, user.password)) return res.status(401).json({ error: 'Invalid email or password' });

  const token = generateToken(user.id);
  res.json({
    token,
    requirePasswordChange: !user.password_changed,
    user: { id: user.id, name: user.name, email: user.email, role: user.role, avatar: user.avatar || '', phone: user.phone || '' }
  });
});

router.post('/admin-login', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ error: 'Username and password are required' });

  const user = db.prepare("SELECT * FROM users WHERE email = 'admin@system'").get();
  if (!user || !bcrypt.compareSync(password, user.password)) return res.status(401).json({ error: 'Invalid credentials' });

  const token = generateToken(user.id);
  res.json({
    token,
    requirePasswordChange: !user.password_changed,
    user: { id: user.id, name: user.name, email: user.email, role: user.role }
  });
});

router.post('/change-password', authenticate, (req, res) => {
  const { newPassword } = req.body;
  if (!newPassword || newPassword.length < 6) return res.status(400).json({ error: 'New password must be at least 6 characters' });

  const hashedPassword = bcrypt.hashSync(newPassword, 10);
  db.prepare('UPDATE users SET password = ?, password_changed = 1 WHERE id = ?').run(hashedPassword, req.userId);
  const user = db.prepare('SELECT id, name, email, role FROM users WHERE id = ?').get(req.userId);
  res.json({ message: 'Password changed successfully', user });
});

router.post('/forgot-password', (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ error: 'Email is required' });

  const user = db.prepare('SELECT id, name, email FROM users WHERE email = ? AND role = ?').get(email, 'employee');
  if (!user) return res.status(404).json({ error: 'Email not found' });

  const adminUser = db.prepare("SELECT id FROM users WHERE email = 'admin@system'").get();
  if (adminUser) {
    db.prepare('INSERT INTO notifications (user_id, title, message) VALUES (?, ?, ?)').run(
      adminUser.id,
      'Password Reset Request',
      `Employee ${user.name} (${user.email}) has requested a password reset.`
    );
  }

  res.json({ message: 'Password reset request sent to admin. The admin will reset your password.' });
});

router.get('/me', authenticate, (req, res) => {
  const user = db.prepare('SELECT id, name, email, role, password_changed, avatar, phone, department_id, created_at FROM users WHERE id = ?').get(req.userId);
  if (!user) return res.status(404).json({ error: 'User not found' });

  let department = null;
  if (user.department_id) {
    department = db.prepare('SELECT id, name FROM departments WHERE id = ?').get(user.department_id);
  }

  let shift = null;
  const es = db.prepare("SELECT s.* FROM employee_shifts es JOIN shifts s ON es.shift_id = s.id WHERE es.user_id = ? AND (es.effective_to IS NULL OR es.effective_to >= date('now')) ORDER BY es.effective_from DESC LIMIT 1").get(user.id);
  if (es) shift = es;

  res.json({
    user: {
      id: user.id, name: user.name, email: user.email, role: user.role,
      passwordChanged: !!user.password_changed, avatar: user.avatar || '',
      phone: user.phone || '', department, shift, createdAt: user.created_at
    }
  });
});

router.put('/profile', authenticate, (req, res) => {
  const { name, phone, avatar } = req.body;
  if (name) db.prepare('UPDATE users SET name = ? WHERE id = ?').run(name, req.userId);
  if (phone !== undefined) db.prepare('UPDATE users SET phone = ? WHERE id = ?').run(phone, req.userId);
  if (avatar !== undefined) db.prepare('UPDATE users SET avatar = ? WHERE id = ?').run(avatar, req.userId);
  const user = db.prepare('SELECT id, name, email, role, avatar, phone, created_at FROM users WHERE id = ?').get(req.userId);
  res.json({ user, message: 'Profile updated' });
});

router.post('/assign', (req, res) => {
  const { name, email, department_id } = req.body;
  if (!name || !email) return res.status(400).json({ error: 'Name and email are required' });
  if (db.prepare('SELECT id FROM users WHERE email = ?').get(email)) return res.status(409).json({ error: 'Email already registered' });

  const tempPassword = randomPassword();
  const hashedPassword = bcrypt.hashSync(tempPassword, 10);
  const result = db.prepare('INSERT INTO users (name, email, password, role, password_changed, department_id) VALUES (?, ?, ?, ?, ?, ?)').run(
    name, email, hashedPassword, 'employee', 0, department_id || null
  );

  res.status(201).json({ id: result.lastInsertRowid, name, email, tempPassword, message: 'User created' });
});

router.post('/assign/bulk', (req, res) => {
  const { employees } = req.body;
  if (!employees || !Array.isArray(employees) || employees.length === 0) {
    return res.status(400).json({ error: 'Employees array is required' });
  }

  const results = [];
  for (const emp of employees) {
    if (!emp.name || !emp.email) continue;
    if (db.prepare('SELECT id FROM users WHERE email = ?').get(emp.email)) {
      results.push({ email: emp.email, status: 'skipped', error: 'Email already exists' });
      continue;
    }
    const tempPassword = randomPassword();
    const hashedPassword = bcrypt.hashSync(tempPassword, 10);
    db.prepare('INSERT INTO users (name, email, password, role, password_changed, department_id) VALUES (?, ?, ?, ?, ?, ?)').run(
      emp.name, emp.email, hashedPassword, 'employee', 0, emp.department_id || null
    );
    results.push({ email: emp.email, status: 'created', tempPassword });
  }

  res.json({ results, message: `Created ${results.filter(r => r.status === 'created').length} users` });
});

export default router;
