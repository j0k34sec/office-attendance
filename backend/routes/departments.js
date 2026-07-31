import { Router } from 'express';
import db from '../db.js';

const router = Router();

router.get('/', (req, res) => {
  const departments = db.prepare('SELECT d.*, (SELECT COUNT(*) FROM users WHERE department_id = d.id) as employee_count FROM departments d ORDER BY d.name').all();
  res.json({ departments });
});

router.post('/', (req, res) => {
  const { name } = req.body;
  if (!name) return res.status(400).json({ error: 'Department name is required' });
  const existing = db.prepare('SELECT id FROM departments WHERE name = ?').get(name);
  if (existing) return res.status(409).json({ error: 'Department already exists' });
  const result = db.prepare('INSERT INTO departments (name) VALUES (?)').run(name);
  res.status(201).json({ id: result.lastInsertRowid, name });
});

router.put('/:id', (req, res) => {
  const { name } = req.body;
  if (name) db.prepare('UPDATE departments SET name = ? WHERE id = ?').run(name, req.params.id);
  res.json({ message: 'Department updated' });
});

router.delete('/:id', (req, res) => {
  db.prepare('UPDATE users SET department_id = NULL WHERE department_id = ?').run(req.params.id);
  db.prepare('DELETE FROM departments WHERE id = ?').run(req.params.id);
  res.json({ message: 'Department removed' });
});

export default router;
