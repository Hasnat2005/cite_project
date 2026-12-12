import { Link } from 'react-router-dom';
export default function NotFound() {
  return (
    <div className="page">
      <div className="card">
        <h2>Page not found</h2>
        <p>The page you requested does not exist.</p>
        <Link className="btn btn-primary" to="/login">Go to login</Link>
      </div>
    </div>
  );
}
