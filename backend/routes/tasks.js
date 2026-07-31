import { Router } from 'express';
import db from '../db.js';

const router = Router();
const today = () => new Date().toISOString().split('T')[0];

router.get('/my', (req, res) => {
  const date = req.query.date || today();
  let task = db.prepare('SELECT * FROM tasks WHERE user_id = ? AND date = ?').get(req.userId, date);

  if (!task) {
    db.prepare('INSERT OR IGNORE INTO tasks (user_id, date, description) VALUES (?, ?, ?)').run(req.userId, date, '');
    task = db.prepare('SELECT * FROM tasks WHERE user_id = ? AND date = ?').get(req.userId, date);
  }

  res.json({ task });
});

router.put('/my', (req, res) => {
  const { description, date } = req.body;
  const taskDate = date || today();
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO tasks (user_id, date, description, updated_at) VALUES (?, ?, ?, ?)
    ON CONFLICT(user_id, date) DO UPDATE SET description = ?, updated_at = ?
  `).run(req.userId, taskDate, description || '', now, description || '', now);

  const task = db.prepare('SELECT * FROM tasks WHERE user_id = ? AND date = ?').get(req.userId, taskDate);
  res.json({ task, message: 'Task saved' });
});

router.get('/user/:userId', (req, res) => {
  const date = req.query.date || today();
  let task = db.prepare('SELECT * FROM tasks WHERE user_id = ? AND date = ?').get(req.params.userId, date);

  if (!task) {
    db.prepare('INSERT OR IGNORE INTO tasks (user_id, date, description) VALUES (?, ?, ?)').run(req.params.userId, date, '');
    task = db.prepare('SELECT * FROM tasks WHERE user_id = ? AND date = ?').get(req.params.userId, date);
  }

  res.json({ task });
});

router.put('/user/:userId', (req, res) => {
  const { description, date } = req.body;
  const taskDate = date || today();
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO tasks (user_id, date, description, updated_by, updated_at) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(user_id, date) DO UPDATE SET description = ?, updated_by = ?, updated_at = ?
  `).run(req.params.userId, taskDate, description || '', req.userId, now, description || '', req.userId, now);

  const task = db.prepare('SELECT * FROM tasks WHERE user_id = ? AND date = ?').get(req.params.userId, taskDate);
  res.json({ task, message: 'Task updated by admin' });
});

export default router;
