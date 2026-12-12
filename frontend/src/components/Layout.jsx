// App shell: collapsible sidebar (desktop), bottom tabs (phones), notifications drawer, theme switch, Ctrl+K palette.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell, BookOpen, CalendarDays, ClipboardList, FileCheck2, GraduationCap, LayoutDashboard, LogOut, Menu, Moon, MoreHorizontal,
  PanelLeftClose, PanelLeftOpen, PenLine, Receipt, Search, ShieldCheck, SlidersHorizontal, Sun, Timer, Users
} from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { apiFetch } from '../api';
import { Button, Drawer, EmptyState, ErrorState, Loading } from '../ui';
import { useTheme } from '../ui/theme';

const NAV = {
  student: [
    { to: '/student/dashboard', label: 'Dashboard', icon: LayoutDashboard, tab: true },
    { to: '/student/fees', label: 'Fee and challan', icon: Receipt, tab: true },
    { to: '/student/registration', label: 'Course registration', icon: ClipboardList, tab: true },
    { to: '/student/courses', label: 'My courses', icon: BookOpen },
    { to: '/student/datesheet', label: 'My date sheet', icon: CalendarDays },
    { to: '/student/exam', label: 'Take exam', icon: Timer, tab: true },
    { to: '/student/results', label: 'My results', icon: GraduationCap },
  ],
  admin: [
    { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard, tab: true },
    { to: '/admin/courses', label: 'Manage courses', icon: BookOpen, tab: true },
    { to: '/admin/challans', label: 'Challans', icon: Receipt, tab: true },
    { to: '/admin/window', label: 'Window and reports', icon: SlidersHorizontal },
    { to: '/admin/exams', label: 'Exams and date sheet', icon: CalendarDays, tab: true },
    { to: '/admin/results', label: 'Publish results', icon: FileCheck2 },
  ],
  teacher: [
    { to: '/teacher/dashboard', label: 'Exams and marks', icon: PenLine, tab: true },
  ],
};
const VERIFY = { to: '/verify-challan', label: 'Verify a challan', icon: ShieldCheck };
const titleFor = (links, path) => [...links, VERIFY].find(l => path.startsWith(l.to))?.label || 'Portal';

function Notifications({ open, onClose, onCount }) {
  const [state, setState] = useState({ loading: true, items: [], error: '' });
  const load = useCallback(async () => {
    try {
      const d = await apiFetch('/notifications/my');
      setState({ loading: false, items: d.notifications || [], error: '' }); onCount(d.unread || 0);
    } catch (e) { setState(s => ({ ...s, loading: false, error: e.message })); }
  }, [onCount]);
  useEffect(() => { load(); const t = setInterval(load, 60000); return () => clearInterval(t); }, [load]);
  useEffect(() => { if (open) load(); }, [open, load]);
  const markAll = async () => { try { await apiFetch('/notifications/read-all', { method: 'PATCH' }); load(); } catch (e) { setState(s => ({ ...s, error: e.message })); } };
  return (
    <Drawer open={open} onClose={onClose} title="Notifications">
      <div className="row" style={{ justifyContent: 'flex-end', marginBottom: 8 }}>
        <Button variant="secondary" size="sm" onClick={markAll} disabled={!state.items.some(n => !n.read)}>Mark all as read</Button>
      </div>
      {state.loading ? <Loading /> : state.error ? <ErrorState message={state.error} onRetry={load} />
        : state.items.length === 0 ? <EmptyState icon={Bell} title="No notifications yet" text="Seat offers and date sheet changes appear here." />
        : state.items.map(n => (
          <div key={n.id} className={`notif${n.read ? '' : ' unread'}`}>{n.message}<time>{new Date(n.createdAt).toLocaleString()}</time></div>
        ))}
    </Drawer>
  );
}

function Palette({ open, onClose, items }) {
  const [q, setQ] = useState(''); const [i, setI] = useState(0); const navigate = useNavigate(); const ref = useRef(null);
  useEffect(() => { if (open) { setQ(''); setI(0); setTimeout(() => ref.current?.focus(), 0); } }, [open]);
  if (!open) return null;
  const list = items.filter(x => x.label.toLowerCase().includes(q.toLowerCase()));
  const go = (x) => { onClose(); x.run ? x.run() : navigate(x.to); };
  return (<>
    <div className="overlay" onClick={onClose} />
    <div className="palette" role="dialog" aria-modal="true" aria-label="Go to page">
      <input ref={ref} value={q} placeholder="Go to…" aria-label="Search pages" aria-controls="palette-list"
        onChange={(e) => { setQ(e.target.value); setI(0); }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setI(v => Math.min(v + 1, list.length - 1)); }
          if (e.key === 'ArrowUp') { e.preventDefault(); setI(v => Math.max(v - 1, 0)); }
          if (e.key === 'Enter' && list[i]) go(list[i]);
          if (e.key === 'Escape') onClose();
        }} />
      <ul id="palette-list" role="listbox">
        {list.length === 0 && <li aria-disabled>No matching page</li>}
        {list.map((x, k) => <li key={x.label} role="option" aria-selected={k === i} onMouseEnter={() => setI(k)} onClick={() => go(x)}><x.icon aria-hidden />{x.label}</li>)}
      </ul>
    </div>
  </>);
}

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { theme, toggle } = useTheme();
  const links = NAV[user?.role] || NAV.student;
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('sidebar') === 'collapsed');
  const [notifOpen, setNotifOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const isStudent = user?.role === 'student';

  useEffect(() => { localStorage.setItem('sidebar', collapsed ? 'collapsed' : 'open'); }, [collapsed]);
  useEffect(() => { setMoreOpen(false); window.scrollTo(0, 0); }, [pathname]);
  useEffect(() => {
    const k = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPaletteOpen(o => !o); } };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, []);

  const onLogout = async () => { await logout(); navigate('/login'); };
  const paletteItems = useMemo(() => [...links, VERIFY,
    { label: `Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`, icon: theme === 'dark' ? Sun : Moon, run: toggle },
    { label: 'Log out', icon: LogOut, run: onLogout }], [links, theme]); // eslint-disable-line
  const initials = (user?.name || '?').split(' ').map(p => p[0]).slice(0, 2).join('');
  const tabs = links.filter(l => l.tab).slice(0, 4);

  return (
    <div className={`app${collapsed ? ' collapsed' : ''}`}>
      <aside className="app-sidebar" aria-label="Main navigation">
        <div className="brand">
          <img src="/university-mark.jpg" alt="" />
          <div className="brand-text"><div className="brand-name">University Portal</div><div className="brand-sub">Registration and fees</div></div>
        </div>
        <nav className="nav">
          <div className="nav-group">{user?.role === 'admin' ? 'Administration' : user?.role === 'teacher' ? 'Teaching' : 'My semester'}</div>
          {links.map(l => (
            <NavLink key={l.to} to={l.to} title={collapsed ? l.label : undefined} className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')}>
              <l.icon aria-hidden /><span className="nav-label">{l.label}</span>
            </NavLink>
          ))}
          <div className="nav-group">Public</div>
          <NavLink to={VERIFY.to} title={collapsed ? VERIFY.label : undefined} className="nav-link"><ShieldCheck aria-hidden /><span className="nav-label">{VERIFY.label}</span></NavLink>
        </nav>
        <div className="side-foot">
          <button className="nav-link" style={{ border: 0, background: 'none', cursor: 'pointer' }} onClick={() => setCollapsed(c => !c)} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
            {collapsed ? <PanelLeftOpen aria-hidden /> : <PanelLeftClose aria-hidden />}<span className="side-foot-text">Collapse</span>
          </button>
        </div>
      </aside>

      <div className="app-body">
        <header className="app-topbar">
          <div className="topbar-title">{titleFor(links, pathname)}</div>
          <button className="search-trigger hide-mobile" onClick={() => setPaletteOpen(true)}><Search size={16} aria-hidden />Go to… <span className="kbd">Ctrl K</span></button>
          <button className="icon-btn" onClick={toggle} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}>{theme === 'dark' ? <Sun /> : <Moon />}</button>
          {isStudent && (
            <button className="icon-btn" onClick={() => setNotifOpen(true)} aria-label={`Notifications, ${unread} unread`}>
              <Bell />{unread > 0 && <span className="dot-count num">{unread > 99 ? '99+' : unread}</span>}
            </button>
          )}
          <div className="user-chip hide-mobile"><span className="avatar" aria-hidden>{initials}</span><span>{user?.name}</span></div>
          <Button variant="ghost" icon={LogOut} onClick={onLogout} aria-label="Log out" className="hide-mobile" />
        </header>
        <main className="app-main" id="main"><Outlet /></main>
      </div>

      <nav className="bottom-tabs" aria-label="Main navigation">
        {tabs.map(l => (
          <NavLink key={l.to} to={l.to} className={({ isActive }) => (isActive ? 'active' : '')}><l.icon aria-hidden /><span>{l.label.split(' ')[0]}</span></NavLink>
        ))}
        <button onClick={() => setMoreOpen(true)} aria-label="More pages"><MoreHorizontal aria-hidden /><span>More</span></button>
      </nav>

      <Drawer open={moreOpen} onClose={() => setMoreOpen(false)} title="Menu">
        <div className="user-chip" style={{ marginBottom: 16 }}><span className="avatar" aria-hidden>{initials}</span><span>{user?.name} · {user?.role}</span></div>
        <nav className="nav">
          {[...links, VERIFY].map(l => <NavLink key={l.to} to={l.to} className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')}><l.icon aria-hidden />{l.label}</NavLink>)}
          <button className="nav-link" style={{ border: 0, background: 'none', cursor: 'pointer' }} onClick={onLogout}><LogOut aria-hidden />Log out</button>
        </nav>
      </Drawer>
      {isStudent && <Notifications open={notifOpen} onClose={() => setNotifOpen(false)} onCount={setUnread} />}
      <Palette open={paletteOpen} onClose={() => setPaletteOpen(false)} items={paletteItems} />
    </div>
  );
}
