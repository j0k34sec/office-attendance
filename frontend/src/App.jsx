import { useState, useEffect, useCallback } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { auth } from './api';
import Navbar from './components/Navbar';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import AdminLogin from './pages/AdminLogin';
import AdminDashboard from './pages/AdminDashboard';
import ChangePassword from './pages/ChangePassword';
import Profile from './pages/Profile';
import Leaves from './pages/Leaves';
import Overtime from './pages/Overtime';
import ForgotPassword from './pages/ForgotPassword';

function useDarkMode() {
  const [dark, setDark] = useState(() => localStorage.getItem('darkMode') === 'true');
  useEffect(() => {
    document.body.className = dark ? 'dark' : '';
    localStorage.setItem('darkMode', dark);
  }, [dark]);
  return [dark, () => setDark(!dark)];
}

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [dark, toggleDark] = useDarkMode();

  const refreshUser = useCallback(async () => {
    try {
      const data = await auth.me();
      if (data.user.role === 'admin' && !data.user.passwordChanged) {
        setUser({ ...data.user, requirePasswordChange: true });
      } else {
        setUser(data.user);
      }
    } catch {
      localStorage.removeItem('token');
      setUser(null);
    }
  }, []);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) { setLoading(false); return; }
    refreshUser().finally(() => setLoading(false));
  }, [refreshUser]);

  if (loading) return null;

  if (!user) {
    return (
      <Routes>
        <Route path="/login" element={<Login onLogin={setUser} />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/admin-dashboard" element={<AdminLogin onLogin={setUser} />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  if (user.requirePasswordChange) {
    return <ChangePassword onComplete={(u) => setUser(u)} />;
  }

  if (user.role === 'admin') {
    return (
      <>
        <Navbar user={user} dark={dark} toggleDark={toggleDark} onLogout={() => setUser(null)} />
        <Routes>
          <Route path="/admin-dashboard" element={<AdminDashboard user={user} refreshUser={refreshUser} />} />
          <Route path="/profile" element={<Profile user={user} onUpdate={refreshUser} dark={dark} toggleDark={toggleDark} />} />
          <Route path="*" element={<Navigate to="/admin-dashboard" replace />} />
        </Routes>
      </>
    );
  }

  return (
    <>
      <Navbar user={user} dark={dark} toggleDark={toggleDark} onLogout={() => setUser(null)} />
      <Routes>
        <Route path="/" element={<Dashboard refreshUser={refreshUser} />} />
        <Route path="/profile" element={<Profile user={user} onUpdate={refreshUser} dark={dark} toggleDark={toggleDark} />} />
        <Route path="/leaves" element={<Leaves />} />
        <Route path="/overtime" element={<Overtime />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
