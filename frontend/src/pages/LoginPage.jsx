import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';

export default function LoginPage() {
  const { login, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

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

  return (
    <div className="login-page">
      <div className="login-card">
        <h1>University Chaos Portal</h1>
        <p className="muted">Sign in with your roll number or email.</p>
        {error && <div className="alert alert-error">{error}</div>}
        <form onSubmit={onSubmit} className="form">
          <label>
            Roll Number or Email
            <input value={identifier} onChange={e => setIdentifier(e.target.value)} autoComplete="username" required />
          </label>
          <label>
            Password
            <input type="password" value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" required />
          </label>
          <button className="btn btn-primary" type="submit" disabled={loading}>
            {loading ? 'Signing in...' : 'Login'}
          </button>
        </form>
        <div className="login-links">
          <Link to="/verify-challan">Verify a challan (public)</Link>
        </div>
        <div className="demo-box">
          <div className="demo-title">Demo accounts</div>
          <div>Student: FA24-BCS-001 / Student@123</div>
          <div>Admin: ADMIN-001 / Admin@123</div>
          <div>Teacher: TCH-001 / Teacher@123</div>
        </div>
      </div>
    </div>
  );
}
