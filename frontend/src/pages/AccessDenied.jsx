import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';

export default function AccessDenied() {
  const { user } = useAuth();
  const home = user?.role === 'admin' ? '/admin/dashboard' : user?.role === 'teacher' ? '/teacher/dashboard' : '/student/dashboard';
  return (
    <div className="page">
      <div className="card">
        <h2>Access Denied</h2>
        <p>You do not have permission to view this page.</p>
        <Link className="btn btn-primary" to={user ? home : '/login'}>Go to safe page</Link>
      </div>
    </div>
  );
}
