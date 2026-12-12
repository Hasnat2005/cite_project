import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import './groupA.css';

export default function NotFound() {
  return (
    <div className="ga-standalone">
      <div className="ga-standalone-inner">
        <div className="ga-topline">
          <Link to="/login" className="ga-brandline"><img src="/university-mark.jpg" alt="" />University Chaos portal</Link>
        </div>
        <div className="card ga-message">
          <div className="ga-msg-icon"><Compass aria-hidden /></div>
          <h1>Page not found</h1>
          <p>This address doesn't match any page. Check the link, or start again from sign in.</p>
          <div className="row">
            <Link className="btn btn-primary" to="/login">Go to sign in</Link>
            <Link className="btn btn-secondary" to="/verify-challan">Verify a challan</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
