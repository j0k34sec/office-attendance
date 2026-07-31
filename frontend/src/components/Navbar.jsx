import { useNavigate, Link } from 'react-router-dom';

export default function Navbar({ user, dark, toggleDark, onLogout }) {
  const navigate = useNavigate();

  const handleLogout = () => {
    localStorage.removeItem('token');
    onLogout();
    navigate('/login');
  };

  const navLinks = user?.role === 'admin'
    ? [{ to: '/admin-dashboard', label: 'Dashboard' }, { to: '/profile', label: 'Profile' }]
    : [{ to: '/', label: 'Attendance' }, { to: '/leaves', label: 'Leaves' }, { to: '/overtime', label: 'Overtime' }, { to: '/profile', label: 'Profile' }];

  return (
    <nav className="navbar">
      <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
        <div className="navbar-brand">Attendance Platform</div>
        <div style={{ display: 'flex', gap: 8 }}>
          {navLinks.map(link => (
            <Link key={link.to} to={link.to} className="nav-link">{link.label}</Link>
          ))}
        </div>
      </div>
      <div className="navbar-user">
        <button className="btn btn-outline" onClick={toggleDark} style={{ padding: '6px 12px', fontSize: 14, marginRight: 8 }}>
          {dark ? 'Light' : 'Dark'}
        </button>
        <span>{user?.name}</span>
        <button className="btn btn-outline" onClick={handleLogout}>Logout</button>
      </div>
    </nav>
  );
}
