import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Armchair, ChevronDown, Eye, EyeOff, Calculator, LogIn, ScanLine, ShieldCheck } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { Alert, Button, Field, Input } from '../ui';
import './groupA.css';

const DEMO_ACCOUNTS = [
  { role: 'Student', id: 'FA24-BCS-001', password: 'Student@123' },
  { role: 'Admin', id: 'ADMIN-001', password: 'Admin@123' },
  { role: 'Teacher', id: 'TCH-001', password: 'Teacher@123' },
];

export default function LoginPage() {
  const { login, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [demoOpen, setDemoOpen] = useState(false);

  if (isAuthenticated && user) {
    const dest = user.role === 'admin' ? '/admin/dashboard' : user.role === 'teacher' ? '/teacher/dashboard' : '/student/dashboard';
    return <Navigate to={dest} replace />;
  }

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const u = await login(identifier.trim(), password);
      const fallback = u.role === 'admin' ? '/admin/dashboard' : u.role === 'teacher' ? '/teacher/dashboard' : '/student/dashboard';
      const from = location.state?.from?.pathname;
      const dest = from && from !== '/login' ? from : fallback;
      // don't send users to pages not meant for their role
      if (u.role === 'student' && dest.startsWith('/admin')) navigate('/student/dashboard');
      else if (u.role === 'admin' && dest.startsWith('/student')) navigate('/admin/dashboard');
      else navigate(dest, { replace: true });
    } catch (err) {
      setError(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = (a) => { setIdentifier(a.id); setPassword(a.password); setError(''); };

  return (
    <div className="ga-login">
      <aside className="ga-login-aside ga-photo">
        <img src="/university-mark.jpg" alt="" className="ga-mark" />
        <div>
          <p className="ga-promise">Fair seats. Real fee records.</p>
          <div className="ga-brand">University Chaos portal</div>
        </div>
        <ul className="ga-proofs">
          <li><Armchair aria-hidden />Seats are assigned atomically, first come, no double booking.</li>
          <li><ScanLine aria-hidden />Every paid challan can be verified by anyone.</li>
          <li><Calculator aria-hidden />Results are calculated from published marks.</li>
        </ul>
      </aside>

      <main className="ga-login-main">
        <div className="ga-login-form">
          <h2>Sign in</h2>
          <p className="muted">Use your roll number or university email.</p>

          <form onSubmit={onSubmit} className="form">
            {error && <Alert type="error" title="Couldn't sign you in" onClose={() => setError('')}>{error}</Alert>}
            <Field label="Roll number or email">
              {(id) => <Input id={id} value={identifier} onChange={e => setIdentifier(e.target.value)} autoComplete="username"
                placeholder="FA24-BCS-001" required autoFocus />}
            </Field>
            <Field label="Password">
              {(id) => (
                <div className="ga-pass">
                  <Input id={id} type={showPass ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)}
                    autoComplete="current-password" required />
                  <Button type="button" variant="ghost" size="sm" className="ga-eye" icon={showPass ? EyeOff : Eye}
                    aria-label={showPass ? 'Hide password' : 'Show password'} aria-pressed={showPass} onClick={() => setShowPass(s => !s)} />
                </div>
              )}
            </Field>
            <Button type="submit" className="ga-full" loading={loading} icon={LogIn}>{loading ? 'Signing in…' : 'Sign in'}</Button>
          </form>

          <div className="ga-links">
            <ShieldCheck aria-hidden className="muted" />
            <Link to="/verify-challan">Verify a challan</Link>
            <span className="muted">· no sign-in needed</span>
          </div>

          <div className="ga-demo">
            <button type="button" className="ga-demo-toggle" aria-expanded={demoOpen} aria-controls="demo-accounts" onClick={() => setDemoOpen(o => !o)}>
              Demo accounts <ChevronDown aria-hidden />
            </button>
            {demoOpen && (
              <ul className="ga-demo-list" id="demo-accounts">
                {DEMO_ACCOUNTS.map(a => (
                  <li key={a.id}>
                    <button type="button" className="ga-demo-item" onClick={() => fillDemo(a)} aria-label={`Fill ${a.role.toLowerCase()} demo account`}>
                      <span style={{ minWidth: 0 }}><span className="ga-demo-role">{a.role}</span><br /><span className="mono">{a.id} / {a.password}</span></span>
                      <span className="ga-demo-fill">Use</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
