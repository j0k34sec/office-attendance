import { Router } from 'express';
import db from '../db.js';

const router = Router();

router.get('/', (req, res) => {
  const holidays = db.prepare('SELECT * FROM holidays ORDER BY date').all();
  res.json({ holidays });
});

router.post('/', (req, res) => {
  const { name, date } = req.body;
  if (!name || !date) return res.status(400).json({ error: 'Name and date are required' });
  const existing = db.prepare('SELECT id FROM holidays WHERE date = ?').get(date);
  if (existing) return res.status(409).json({ error: 'Holiday already exists for this date' });
  const result = db.prepare('INSERT INTO holidays (name, date) VALUES (?, ?)').run(name, date);
  res.status(201).json({ id: result.lastInsertRowid, name, date });
});

router.delete('/:id', (req, res) => {
  db.prepare('DELETE FROM holidays WHERE id = ?').run(req.params.id);
  res.json({ message: 'Holiday removed' });
});

router.get('/check/:date', (req, res) => {
  const holiday = db.prepare('SELECT * FROM holidays WHERE date = ?').get(req.params.date);
  res.json({ isHoliday: !!holiday, holiday });
});

export default router;
