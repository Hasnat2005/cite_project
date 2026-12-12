import { useAuth } from '../../auth/AuthContext';

export default function StudentDashboard() {
  const { user } = useAuth();
  return (
    <div className="page">
      <h2>Student Dashboard</h2>
      <p className="muted">Welcome back. Use the menu to manage fees, registration, exams, and results.</p>
      <div className="grid two">
        <div className="card">
          <h3>Profile</h3>
          <div className="kv"><span>Name</span><strong>{user?.name}</strong></div>
          <div className="kv"><span>Roll Number</span><strong>{user?.rollNumber}</strong></div>
          <div className="kv"><span>Email</span><strong>{user?.email}</strong></div>
          <div className="kv"><span>Role</span><strong>{user?.role}</strong></div>
        </div>
        <div className="card">
          <h3>Academic</h3>
          <div className="kv"><span>Program</span><strong>{user?.program || '-'}</strong></div>
          <div className="kv"><span>Department</span><strong>{user?.department || '-'}</strong></div>
          <div className="kv"><span>Semester</span><strong>{user?.semester ?? '-'}</strong></div>
          <div className="kv"><span>Fee Defaulter</span><strong>{user?.feeDefaulter ? 'Yes' : 'No'}</strong></div>
        </div>
      </div>
      <div className="card" style={{marginTop:16}}>
        <h3>Next steps</h3>
        <ul className="plain-list">
          <li>Check your current challan in <strong>Fee & Challan</strong>.</li>
          <li>Register courses when your window and slot are open.</li>
          <li>View your date sheet and results from the menu.</li>
        </ul>
      </div>
    </div>
  );
}
