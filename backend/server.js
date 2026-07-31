import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import authRoutes from './routes/auth.js';
import attendanceRoutes from './routes/attendance.js';
import adminRoutes from './routes/admin.js';
import taskRoutes from './routes/tasks.js';
import leaveRoutes from './routes/leaves.js';
import overtimeRoutes from './routes/overtime.js';
import shiftRoutes from './routes/shifts.js';
import holidayRoutes from './routes/holidays.js';
import departmentRoutes from './routes/departments.js';
import notificationRoutes from './routes/notifications.js';
import reportRoutes from './routes/reports.js';
import { authenticate, authenticateAdmin } from './auth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/attendance', authenticate, attendanceRoutes);
app.use('/api/admin', authenticateAdmin, adminRoutes);
app.use('/api/tasks', authenticate, taskRoutes);
app.use('/api/leaves', authenticate, leaveRoutes);
app.use('/api/overtime', authenticate, overtimeRoutes);
app.use('/api/shifts', authenticate, shiftRoutes);
app.use('/api/holidays', authenticate, holidayRoutes);
app.use('/api/departments', authenticate, departmentRoutes);
app.use('/api/notifications', authenticate, notificationRoutes);
app.use('/api/reports', authenticate, reportRoutes);

const distPath = path.join(__dirname, '..', 'frontend', 'dist');
app.use(express.static(distPath));
app.get('*', (req, res) => {
  if (!req.path.startsWith('/api')) {
    res.sendFile(path.join(distPath, 'index.html'));
  }
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
