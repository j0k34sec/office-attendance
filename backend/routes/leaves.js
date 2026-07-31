import { Router } from 'express';
import db from '../db.js';

const router = Router();

router.post('/', (req, res) => {
  const { leave_type, start_date, end_date, reason } = req.body;
  if (!start_date || !end_date) return res.status(400).json({ error: 'Start and end date are required' });

  const result = db.prepare(`
    INSERT INTO leaves (user_id, leave_type, start_date, end_date, reason)
    VALUES (?, ?, ?, ?, ?)
  `).run(req.userId, leave_type || 'full', start_date, end_date, reason || '');

  db.prepare('INSERT INTO notifications (user_id, title, message) VALUES (?, ?, ?)').run(
    req.userId, 'Leave Request Submitted', `Your ${leave_type || 'full'}-day leave from ${start_date} to ${end_date} is pending approval.`
  );

  res.status(201).json({ id: result.lastInsertRowid, message: 'Leave request submitted' });
});

router.get('/my', (req, res) => {
  const leaves = db.prepare(`
    SELECT * FROM leaves WHERE user_id = ? ORDER BY created_at DESC
  `).all(req.userId);

  const summary = db.prepare(`
    SELECT COUNT(*) as total_requests,
    SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) as approved,
    SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) as rejected,
    SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending
    FROM leaves WHERE user_id = ?
  `).get(req.userId);

  res.json({ leaves, summary });
});

router.get('/pending', (req, res) => {
  const leaves = db.prepare(`
    SELECT l.*, u.name as user_name, u.email as user_email
    FROM leaves l JOIN users u ON l.user_id = u.id
    WHERE l.status = 'pending' ORDER BY l.created_at DESC
  `).all();
  res.json({ leaves });
});

router.get('/all', (req, res) => {
  const leaves = db.prepare(`
    SELECT l.*, u.name as user_name, u.email as user_email
    FROM leaves l JOIN users u ON l.user_id = u.id
    ORDER BY l.created_at DESC LIMIT 50
  `).all();
  res.json({ leaves });
});

router.put('/:id/approve', (req, res) => {
  db.prepare("UPDATE leaves SET status = 'approved', reviewed_by = ?, reviewed_at = datetime('now') WHERE id = ?").run(req.userId, req.params.id);
  const leave = db.prepare('SELECT * FROM leaves WHERE id = ?').get(req.params.id);
  if (leave) {
    db.prepare('INSERT INTO notifications (user_id, title, message) VALUES (?, ?, ?)').run(
      leave.user_id, 'Leave Approved', `Your leave from ${leave.start_date} to ${leave.end_date} has been approved.`
    );
  }
  res.json({ message: 'Leave approved' });
});

router.put('/:id/reject', (req, res) => {
  const { remark } = req.body;
  db.prepare("UPDATE leaves SET status = 'rejected', reviewed_by = ?, reviewed_at = datetime('now'), admin_remark = ? WHERE id = ?").run(req.userId, remark || '', req.params.id);
  const leave = db.prepare('SELECT * FROM leaves WHERE id = ?').get(req.params.id);
  if (leave) {
    db.prepare('INSERT INTO notifications (user_id, title, message) VALUES (?, ?, ?)').run(
      leave.user_id, 'Leave Rejected', `Your leave from ${leave.start_date} to ${leave.end_date} was rejected.${remark ? ' Reason: ' + remark : ''}`
    );
  }
  res.json({ message: 'Leave rejected' });
});

export default router;
