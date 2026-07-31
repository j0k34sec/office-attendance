import { Router } from 'express';
import db from '../db.js';

const router = Router();

router.get('/', (req, res) => {
  const shifts = db.prepare('SELECT * FROM shifts ORDER BY id').all();
  res.json({ shifts });
});

router.post('/', (req, res) => {
  const { name, start_time, end_time } = req.body;
  if (!name || !start_time || !end_time) return res.status(400).json({ error: 'Name, start_time and end_time are required' });
  const result = db.prepare('INSERT INTO shifts (name, start_time, end_time) VALUES (?, ?, ?)').run(name, start_time, end_time);
  res.status(201).json({ id: result.lastInsertRowid, name, start_time, end_time });
});

router.put('/:id', (req, res) => {
  const { name, start_time, end_time } = req.body;
  if (name) db.prepare('UPDATE shifts SET name = ? WHERE id = ?').run(name, req.params.id);
  if (start_time) db.prepare('UPDATE shifts SET start_time = ? WHERE id = ?').run(start_time, req.params.id);
  if (end_time) db.prepare('UPDATE shifts SET end_time = ? WHERE id = ?').run(end_time, req.params.id);
  res.json({ message: 'Shift updated' });
});

router.get('/employee/:userId', (req, res) => {
  const es = db.prepare(`
    SELECT es.*, s.name as shift_name, s.start_time, s.end_time
    FROM employee_shifts es JOIN shifts s ON es.shift_id = s.id
    WHERE es.user_id = ? ORDER BY es.effective_from DESC
  `).all(req.params.userId);
  res.json({ shifts: es });
});

router.post('/assign', (req, res) => {
  const { user_id, shift_id } = req.body;
  if (!user_id || !shift_id) return res.status(400).json({ error: 'user_id and shift_id are required' });

  db.prepare("UPDATE employee_shifts SET effective_to = date('now') WHERE user_id = ? AND effective_to IS NULL").run(user_id);
  db.prepare("INSERT INTO employee_shifts (user_id, shift_id, effective_from) VALUES (?, ?, date('now'))").run(user_id, shift_id);

  const shift = db.prepare('SELECT name FROM shifts WHERE id = ?').get(shift_id);
  db.prepare('INSERT INTO notifications (user_id, title, message) VALUES (?, ?, ?)').run(
    user_id, 'Shift Updated', `You have been assigned to the ${shift.name} shift.`
  );

  res.json({ message: 'Shift assigned' });
});

export default router;
