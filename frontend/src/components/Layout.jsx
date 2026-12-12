import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { apiFetch } from '../api';

function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const ref = useRef(null);

  const load = async () => {
    setLoading(true); setError('');
    try {
      const d = await apiFetch('/notifications/my');
      setItems(d.notifications || []);
      setUnread(d.unread || 0);
    } catch (e) { setError(e.message); } finally { setLoading(false); }
  };

  useEffect(() => {
    load();
    const t = setInterval(load, 60000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDoc); document.removeEventListener('keydown', onKey); };
  }, [open]);

  const toggle = () => { if (!open) load(); setOpen(o => !o); };

  const markAll = async () => {
    try {
      await apiFetch('/notifications/read-all', { method: 'PATCH' });
      setItems(list => list.map(n => ({ ...n, read: true })));
      setUnread(0);
    } catch (e) { setError(e.message); }
  };

  return (
    <div className="bell-wrap" ref={ref}>
      <button className="bell-btn" onClick={toggle} aria-label={`Notifications, ${unread} unread`} aria-expanded={open}>
        <span aria-hidden="true">&#128276;</span>
        {unread > 0 && <span className="bell-count">{unread > 99 ? '99+' : unread}</span>}
      </button>
      {open && (
        <div className="notif-panel" role="dialog" aria-label="Notifications">
          <div className="notif-head">
            <strong>Notifications</strong>
            <button className="btn btn-secondary btn-sm" onClick={markAll} disabled={unread === 0}>Mark all read</button>
          </div>
          {loading && items.length === 0 && <div className="notif-item muted">Loading...</div>}
          {error && <div className="notif-item" style={{ color: '#991b1b' }}>{error} <button className="btn btn-secondary btn-sm" onClick={load}>Retry</button></div>}
          {!loading && !error && items.length === 0 && <div className="notif-item muted">No notifications yet.</div>}
          {items.map(n => (
            <div key={n.id} className={'notif-item' + (n.read ? '' : ' unread')}>
              <div>{n.message}</div>
              <div className="notif-time">{n.createdAt ? new Date(n.createdAt).toLocaleString() : ''}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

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
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => { setMenuOpen(false); }, [location.pathname]);
  const links = user?.role === 'admin' ? adminLinks : user?.role === 'teacher' ? teacherLinks : studentLinks;

  const onLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand-wrap">
          <button className="hamburger" onClick={() => setMenuOpen(o => !o)} aria-label="Toggle menu" aria-expanded={menuOpen}>
            &#9776;
          </button>
          <div className="brand">
            <div className="brand-title">University Chaos Portal</div>
            <div className="brand-sub">CITE 2026</div>
          </div>
        </div>
        <div className="topbar-right">
          <span className="user-chip">{user?.name} ({user?.role})</span>
          {user?.role === 'student' && <NotificationBell />}
          <button className="btn btn-secondary" onClick={onLogout}>Logout</button>
        </div>
      </header>
      <div className="shell-body">
        <div className={'sidebar-backdrop' + (menuOpen ? ' open' : '')} onClick={() => setMenuOpen(false)} />
        <aside className={'sidebar' + (menuOpen ? ' open' : '')}>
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
