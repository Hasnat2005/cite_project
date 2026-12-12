import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';

const studentLinks = [
  { to: '/student/dashboard', label: 'Dashboard' },
  { to: '/student/fees', label: 'Fee & Challan' },
  { to: '/student/registration', label: 'Course Registration' },
  { to: '/student/courses', label: 'My Courses' },
  { to: '/student/datesheet', label: 'My Date Sheet' },
  { to: '/student/exam', label: 'Take Exam' },
  { to: '/student/results', label: 'My Results' },
];

const adminLinks = [
  { to: '/admin/dashboard', label: 'Dashboard' },
  { to: '/admin/courses', label: 'Manage Courses' },
  { to: '/admin/challans', label: 'Challans' },
  { to: '/admin/window', label: 'Registration Window' },
  { to: '/admin/exams', label: 'Exams & Date Sheet' },
  { to: '/admin/results', label: 'Publish Results' },
];

const teacherLinks = [
  { to: '/teacher/dashboard', label: 'Dashboard' },
  { to: '/admin/exams', label: 'Exams' },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const links = user?.role === 'admin' ? adminLinks : user?.role === 'teacher' ? teacherLinks : studentLinks;

  const onLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-title">University Chaos Portal</div>
          <div className="brand-sub">CITE 2026</div>
        </div>
        <div className="topbar-right">
          <span className="user-chip">{user?.name} ({user?.role})</span>
          <button className="btn btn-secondary" onClick={onLogout}>Logout</button>
        </div>
      </header>
      <div className="shell-body">
        <aside className="sidebar">
          <nav>
            {links.map(l => (
              <NavLink key={l.to} to={l.to} className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')}>
                {l.label}
              </NavLink>
            ))}
            <NavLink to="/verify-challan" className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')}>
              Verify Challan
            </NavLink>
          </nav>
        </aside>
        <main className="main-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
