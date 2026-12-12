import { Link } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import './groupA.css';

export default function AccessDenied() {
  const { user } = useAuth();
  const home = user?.role === 'admin' ? '/admin/dashboard' : user?.role === 'teacher' ? '/teacher/dashboard' : '/student/dashboard';
  return (
    <div className="ga-standalone">
      <div className="ga-standalone-inner">
        <div className="ga-topline">
          <Link to={user ? home : '/login'} className="ga-brandline"><img src="/university-mark.jpg" alt="" />University Chaos portal</Link>
        </div>
        <div className="card ga-message">
          <div className="ga-msg-icon"><Lock aria-hidden /></div>
          <h1>You don't have access to this page</h1>
          <p>{user ? `This page isn't available to ${user.role} accounts. Go back to your dashboard to continue.` : 'Sign in with an account that has access to continue.'}</p>
          <div className="row">
            <Link className="btn btn-primary" to={user ? home : '/login'}>{user ? 'Go to my dashboard' : 'Go to sign in'}</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
