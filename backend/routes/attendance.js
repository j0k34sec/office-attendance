import { Router } from 'express';
import db from '../db.js';

const router = Router();
const today = () => new Date().toISOString().split('T')[0];
const now = () => new Date().toISOString();

function getShift(userId) {
  return db.prepare(`
    SELECT s.* FROM employee_shifts es
    JOIN shifts s ON es.shift_id = s.id
    WHERE es.user_id = ? AND (es.effective_to IS NULL OR es.effective_to >= date('now'))
    ORDER BY es.effective_from DESC LIMIT 1
  `).get(userId);
}

function isLate(punchTime, shiftStart) {
  if (!shiftStart) return false;
  const [sh, sm] = shiftStart.split(':').map(Number);
  const pt = new Date(punchTime);
  const expected = new Date(pt);
  expected.setHours(sh, sm, 0, 0);
  return pt > new Date(expected.getTime() + 15 * 60000);
}

function isEarly(punchTime, shiftEnd) {
  if (!shiftEnd) return false;
  const [eh, em] = shiftEnd.split(':').map(Number);
  if (!punchTime) return false;
  const pt = new Date(punchTime);
  const expected = new Date(pt);
  expected.setHours(eh, em, 0, 0);
  return pt < expected;
}

function isHoliday(date) {
  return !!db.prepare('SELECT id FROM holidays WHERE date = ?').get(date);
}

router.post('/punch-in', (req, res) => {
  const day = today();
  const { punch_type } = req.body;

  const existing = db.prepare(`
    SELECT id FROM attendance WHERE user_id = ? AND date(punch_in) = ? AND punch_out IS NULL
  `).get(req.userId, day);
  if (existing) return res.status(400).json({ error: 'Already punched in today. Punch out first.' });

  if (isHoliday(day)) return res.status(400).json({ error: 'Today is a holiday' });

  const shift = getShift(req.userId);
  const t = now();
  const late = shift ? isLate(t, shift.start_time) : false;
  const type = punch_type || 'full';

  const result = db.prepare(`
    INSERT INTO attendance (user_id, punch_in, punch_type, is_late, shift_id)
    VALUES (?, ?, ?, ?, ?)
  `).run(req.userId, t, type, late ? 1 : 0, shift ? shift.id : null);

  res.status(201).json({ id: result.lastInsertRowid, punch_in: t, isLate: late, message: 'Punched in successfully' });
});

router.post('/punch-out', (req, res) => {
  const day = today();
  const record = db.prepare(`
    SELECT id, punch_in, shift_id FROM attendance WHERE user_id = ? AND date(punch_in) = ? AND punch_out IS NULL
  `).get(req.userId, day);
  if (!record) return res.status(400).json({ error: 'No active punch-in found for today' });

  const t = now();
  let leftEarly = false;
  if (record.shift_id) {
    const shift = db.prepare('SELECT * FROM shifts WHERE id = ?').get(record.shift_id);
    if (shift) leftEarly = isEarly(t, shift.end_time);
  }

  db.prepare('UPDATE attendance SET punch_out = ?, left_early = ? WHERE id = ?').run(t, leftEarly ? 1 : 0, record.id);
  res.json({ id: record.id, punch_out: t, leftEarly, message: 'Punched out successfully' });
});

router.get('/status', (req, res) => {
  const day = today();
  const record = db.prepare(`
    SELECT a.*, s.name as shift_name, s.start_time, s.end_time
    FROM attendance a LEFT JOIN shifts s ON a.shift_id = s.id
    WHERE a.user_id = ? AND date(a.punch_in) = ? ORDER BY a.id DESC LIMIT 1
  `).get(req.userId, day);

  res.json({
    isPunchedIn: record ? record.punch_out === null : false,
    isHoliday: isHoliday(day),
    todayRecord: record || null
  });
});

router.get('/records', (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 20;
  const offset = (page - 1) * limit;

  const records = db.prepare(`
    SELECT a.*, u.name as user_name, u.email as user_email
    FROM attendance a JOIN users u ON a.user_id = u.id
    ORDER BY a.punch_in DESC LIMIT ? OFFSET ?
  `).all(limit, offset);
  const total = db.prepare('SELECT COUNT(*) as count FROM attendance').get();
  res.json({ records, total: total.count, page, limit });
});

router.get('/my-records', (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 20;
  const offset = (page - 1) * limit;

  const records = db.prepare(`
    SELECT a.*, s.name as shift_name FROM attendance a
    LEFT JOIN shifts s ON a.shift_id = s.id
    WHERE a.user_id = ? ORDER BY a.punch_in DESC LIMIT ? OFFSET ?
  `).all(req.userId, limit, offset);
  const total = db.prepare('SELECT COUNT(*) as count FROM attendance WHERE user_id = ?').get(req.userId);
  res.json({ records, total: total.count, page, limit });
});

router.get('/user/:userId', (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 20;
  const offset = (page - 1) * limit;

  const records = db.prepare(`
    SELECT a.*, u.name as user_name, u.email as user_email, s.name as shift_name
    FROM attendance a JOIN users u ON a.user_id = u.id
    LEFT JOIN shifts s ON a.shift_id = s.id
    WHERE a.user_id = ? ORDER BY a.punch_in DESC LIMIT ? OFFSET ?
  `).all(req.params.userId, limit, offset);
  const total = db.prepare('SELECT COUNT(*) as count FROM attendance WHERE user_id = ?').get(req.params.userId);
  res.json({ records, total: total.count, page, limit });
});

router.put('/user/:userId/edit/:id', (req, res) => {
  const { punch_in, punch_out, punch_type } = req.body;
  if (punch_in) db.prepare('UPDATE attendance SET punch_in = ? WHERE id = ? AND user_id = ?').run(punch_in, req.params.id, req.params.userId);
  if (punch_out !== undefined) db.prepare('UPDATE attendance SET punch_out = ? WHERE id = ? AND user_id = ?').run(punch_out || null, req.params.id, req.params.userId);
  if (punch_type) db.prepare('UPDATE attendance SET punch_type = ? WHERE id = ? AND user_id = ?').run(punch_type, req.params.id, req.params.userId);
  res.json({ message: 'Attendance record updated' });
});

export default router;
