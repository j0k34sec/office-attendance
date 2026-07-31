import { Router } from 'express';
import bcrypt from 'bcryptjs';
import db from '../db.js';

const router = Router();

router.get('/users', (req, res) => {
  const users = db.prepare(`
    SELECT u.id, u.name, u.email, u.role, u.password_changed, u.avatar, u.phone,
           u.department_id, u.created_at, d.name as department_name
    FROM users u LEFT JOIN departments d ON u.department_id = d.id
    WHERE u.role = 'employee' ORDER BY u.created_at DESC
  `).all();

  const mapped = users.map(u => ({
    id: u.id, name: u.name, email: u.email, role: u.role,
    passwordChanged: !!u.password_changed, avatar: u.avatar, phone: u.phone,
    department: u.department_id ? { id: u.department_id, name: u.department_name } : null,
    createdAt: u.created_at
  }));

  res.json({ users: mapped });
});

router.get('/user/:userId', (req, res) => {
  const user = db.prepare(`
    SELECT u.*, d.name as department_name FROM users u
    LEFT JOIN departments d ON u.department_id = d.id
    WHERE u.id = ?
  `).get(req.params.userId);
  if (!user) return res.status(404).json({ error: 'User not found' });

  const attendanceCount = db.prepare('SELECT COUNT(*) as count FROM attendance WHERE user_id = ?').get(req.params.userId);
  const taskCount = db.prepare('SELECT COUNT(*) as count FROM tasks WHERE user_id = ?').get(req.params.userId);

  res.json({
    user: {
      id: user.id, name: user.name, email: user.email, role: user.role,
      passwordChanged: !!user.password_changed, avatar: user.avatar, phone: user.phone,
      department: user.department_id ? { id: user.department_id, name: user.department_name } : null,
      createdAt: user.created_at, attendanceCount: attendanceCount.count, taskCount: taskCount.count
    }
  });
});

router.put('/user/:userId', (req, res) => {
  const { name, email, phone, department_id } = req.body;
  if (name) db.prepare('UPDATE users SET name = ? WHERE id = ?').run(name, req.params.userId);
  if (email) db.prepare('UPDATE users SET email = ? WHERE id = ?').run(email, req.params.userId);
  if (phone !== undefined) db.prepare('UPDATE users SET phone = ? WHERE id = ?').run(phone, req.params.userId);
  if (department_id !== undefined) db.prepare('UPDATE users SET department_id = ? WHERE id = ?').run(department_id || null, req.params.userId);
  res.json({ message: 'User updated' });
});

router.delete('/user/:userId', (req, res) => {
  const user = db.prepare('SELECT id FROM users WHERE id = ? AND role = ?').get(req.params.userId, 'employee');
  if (!user) return res.status(404).json({ error: 'Employee not found' });
  db.prepare('DELETE FROM tasks WHERE user_id = ?').run(req.params.userId);
  db.prepare('DELETE FROM attendance WHERE user_id = ?').run(req.params.userId);
  db.prepare('DELETE FROM leaves WHERE user_id = ?').run(req.params.userId);
  db.prepare('DELETE FROM overtime WHERE user_id = ?').run(req.params.userId);
  db.prepare('DELETE FROM employee_shifts WHERE user_id = ?').run(req.params.userId);
  db.prepare('DELETE FROM notifications WHERE user_id = ?').run(req.params.userId);
  db.prepare('DELETE FROM password_resets WHERE user_id = ?').run(req.params.userId);
  db.prepare('DELETE FROM users WHERE id = ?').run(req.params.userId);
  res.json({ message: 'Employee removed' });
});

router.get('/password-reset-requests', (req, res) => {
  const requests = db.prepare(`
    SELECT n.id, n.user_id, n.title, n.message, n.read, n.created_at
    FROM notifications n
    WHERE n.title = 'Password Reset Request'
    ORDER BY n.created_at DESC
  `).all();
  res.json({ requests });
});

router.post('/reset-user-password/:userId', (req, res) => {
  const user = db.prepare('SELECT id, name, email FROM users WHERE id = ? AND role = ?').get(req.params.userId, 'employee');
  if (!user) return res.status(404).json({ error: 'Employee not found' });

  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$';
  let tempPassword = '';
  for (let i = 0; i < 10; i++) tempPassword += chars[Math.floor(Math.random() * chars.length)];

  const hashedPassword = bcrypt.hashSync(tempPassword, 10);
  db.prepare('UPDATE users SET password = ?, password_changed = 0 WHERE id = ?').run(hashedPassword, user.id);

  db.prepare('INSERT INTO notifications (user_id, title, message) VALUES (?, ?, ?)').run(
    user.id, 'Password Reset by Admin', `Your password has been reset by admin. Use this temporary password to login: ${tempPassword}`
  );

  res.json({
    userId: user.id,
    name: user.name,
    email: user.email,
    tempPassword,
    message: 'Password reset successfully'
  });
});

export default router;
