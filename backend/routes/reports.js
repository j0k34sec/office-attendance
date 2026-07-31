import { Router } from 'express';
import db from '../db.js';

const router = Router();

router.get('/analytics', (req, res) => {
  const today = new Date().toISOString().split('T')[0];

  const totalEmployees = db.prepare("SELECT COUNT(*) as count FROM users WHERE role = 'employee'").get();
  const presentToday = db.prepare(`
    SELECT COUNT(DISTINCT user_id) as count FROM attendance
    WHERE date(punch_in) = ? AND punch_out IS NULL
  `).get(today);

  const onLeaveToday = db.prepare(`
    SELECT COUNT(DISTINCT user_id) as count FROM leaves
    WHERE status = 'approved' AND ? BETWEEN start_date AND end_date
  `).get(today);

  const avgHoursWeek = db.prepare(`
    SELECT AVG((julianday(punch_out) - julianday(punch_in)) * 24) as avg_hours
    FROM attendance
    WHERE punch_out IS NOT NULL AND punch_in >= date('now', '-7 days')
  `).get();

  const lateToday = db.prepare(`
    SELECT COUNT(*) as count FROM attendance
    WHERE date(punch_in) = ? AND is_late = 1
  `).get(today);

  const pendingLeaves = db.prepare("SELECT COUNT(*) as count FROM leaves WHERE status = 'pending'").get();
  const pendingOvertime = db.prepare("SELECT COUNT(*) as count FROM overtime WHERE status = 'pending'").get();

  const weeklyAttendance = db.prepare(`
    SELECT date(punch_in) as day, COUNT(DISTINCT user_id) as count
    FROM attendance
    WHERE punch_in >= date('now', '-7 days')
    GROUP BY day ORDER BY day
  `).all();

  const deptAttendance = db.prepare(`
    SELECT d.name, COUNT(DISTINCT a.user_id) as present
    FROM departments d
    LEFT JOIN users u ON u.department_id = d.id
    LEFT JOIN attendance a ON a.user_id = u.id AND date(a.punch_in) = ? AND a.punch_out IS NULL
    GROUP BY d.id ORDER BY present DESC
  `).all(today);

  res.json({
    totalEmployees: totalEmployees.count,
    presentToday: presentToday.count,
    onLeaveToday: onLeaveToday.count,
    avgHoursWeek: Math.round((avgHoursWeek.avg_hours || 0) * 10) / 10,
    lateToday: lateToday.count,
    pendingLeaves: pendingLeaves.count,
    pendingOvertime: pendingOvertime.count,
    weeklyAttendance,
    deptAttendance
  });
});

router.get('/timesheet/:userId', (req, res) => {
  const { month } = req.query;
  const ym = month || new Date().toISOString().substring(0, 7);

  const records = db.prepare(`
    SELECT a.*, s.name as shift_name, s.start_time, s.end_time
    FROM attendance a LEFT JOIN shifts s ON a.shift_id = s.id
    WHERE a.user_id = ? AND strftime('%Y-%m', a.punch_in) = ?
    ORDER BY a.punch_in
  `).all(req.params.userId, ym);

  let totalHours = 0;
  let totalDays = 0;
  let lateDays = 0;
  let earlyDays = 0;
  let fullDays = 0;
  let halfDays = 0;
  let wfhDays = 0;

  records.forEach(r => {
    if (r.punch_out) {
      totalHours += (new Date(r.punch_out) - new Date(r.punch_in)) / 3600000;
      totalDays++;
    }
    if (r.is_late) lateDays++;
    if (r.left_early) earlyDays++;
    if (r.punch_type === 'full') fullDays++;
    if (r.punch_type === 'half') halfDays++;
    if (r.punch_type === 'wfh') wfhDays++;
  });

  res.json({
    records,
    summary: {
      totalHours: Math.round(totalHours * 10) / 10,
      totalDays,
      lateDays,
      earlyDays,
      fullDays,
      halfDays,
      wfhDays,
      month: ym
    }
  });
});

router.get('/export', (req, res) => {
  const { userId, from, to } = req.query;
  let records;
  if (userId) {
    records = db.prepare(`
      SELECT a.id, u.name, u.email, a.punch_in, a.punch_out, a.punch_type,
      a.is_late, a.left_early, s.name as shift
      FROM attendance a
      JOIN users u ON a.user_id = u.id
      LEFT JOIN shifts s ON a.shift_id = s.id
      WHERE a.user_id = ? AND a.punch_in >= ? AND a.punch_in <= ?
      ORDER BY a.punch_in
    `).all(userId, from || '2000-01-01', to || '2099-12-31');
  } else {
    records = db.prepare(`
      SELECT a.id, u.name, u.email, a.punch_in, a.punch_out, a.punch_type,
      a.is_late, a.left_early, s.name as shift
      FROM attendance a
      JOIN users u ON a.user_id = u.id
      LEFT JOIN shifts s ON a.shift_id = s.id
      WHERE a.punch_in >= ? AND a.punch_in <= ?
      ORDER BY a.punch_in
    `).all(from || '2000-01-01', to || '2099-12-31');
  }

  const csvHeaders = 'ID,Name,Email,Shift,Punch In,Punch Out,Type,Late,Left Early,Duration(h)\n';
  const csvRows = records.map(r => {
    const duration = r.punch_out ? Math.round((new Date(r.punch_out) - new Date(r.punch_in)) / 3600000 * 10) / 10 : '';
    return `${r.id},"${r.name}","${r.email}","${r.shift || ''}","${r.punch_in}","${r.punch_out || ''}","${r.punch_type}",${r.is_late ? 'Yes' : 'No'},${r.left_early ? 'Yes' : 'No'},${duration}`;
  }).join('\n');

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename=attendance_export.csv');
  res.send(csvHeaders + csvRows);
});

export default router;
