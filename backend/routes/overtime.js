import { Router } from 'express';
import db from '../db.js';

const router = Router();

router.post('/', (req, res) => {
  const { date, hours, reason } = req.body;
  if (!date || !hours) return res.status(400).json({ error: 'Date and hours are required' });

  const result = db.prepare(`
    INSERT INTO overtime (user_id, date, hours, reason) VALUES (?, ?, ?, ?)
  `).run(req.userId, date, hours, reason || '');

  db.prepare('INSERT INTO notifications (user_id, title, message) VALUES (?, ?, ?)').run(
    req.userId, 'Overtime Request Submitted', `${hours}h overtime on ${date} is pending approval.`
  );

  res.status(201).json({ id: result.lastInsertRowid, message: 'Overtime request submitted' });
});

router.get('/my', (req, res) => {
  const records = db.prepare(`
    SELECT * FROM overtime WHERE user_id = ? ORDER BY date DESC LIMIT 30
  `).all(req.userId);
  res.json({ records });
});

router.get('/pending', (req, res) => {
  const records = db.prepare(`
    SELECT o.*, u.name as user_name, u.email as user_email
    FROM overtime o JOIN users u ON o.user_id = u.id
    WHERE o.status = 'pending' ORDER BY o.created_at DESC
  `).all();
  res.json({ records });
});

router.get('/all', (req, res) => {
  const records = db.prepare(`
    SELECT o.*, u.name as user_name, u.email as user_email
    FROM overtime o JOIN users u ON o.user_id = u.id
    ORDER BY o.date DESC LIMIT 50
  `).all();
  res.json({ records });
});

router.put('/:id/approve', (req, res) => {
  db.prepare("UPDATE overtime SET status = 'approved', reviewed_by = ?, reviewed_at = datetime('now') WHERE id = ?").run(req.userId, req.params.id);
  const ot = db.prepare('SELECT * FROM overtime WHERE id = ?').get(req.params.id);
  if (ot) {
    db.prepare('INSERT INTO notifications (user_id, title, message) VALUES (?, ?, ?)').run(
      ot.user_id, 'Overtime Approved', `Your ${ot.hours}h overtime on ${ot.date} has been approved.`
    );
  }
  res.json({ message: 'Overtime approved' });
});

router.put('/:id/reject', (req, res) => {
  db.prepare("UPDATE overtime SET status = 'rejected', reviewed_by = ?, reviewed_at = datetime('now') WHERE id = ?").run(req.userId, req.params.id);
  const ot = db.prepare('SELECT * FROM overtime WHERE id = ?').get(req.params.id);
  if (ot) {
    db.prepare('INSERT INTO notifications (user_id, title, message) VALUES (?, ?, ?)').run(
      ot.user_id, 'Overtime Rejected', `Your overtime request for ${ot.date} was rejected.`
    );
  }
  res.json({ message: 'Overtime rejected' });
});

export default router;
