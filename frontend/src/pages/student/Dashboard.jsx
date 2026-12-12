import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { apiFetch } from '../../api';
import { Badge, ErrorBox, fmtDateTime, useApi } from '../../components/ui';

function StatusBadge({ status }) {
  const map = { paid: 'badge-paid', generated: 'badge-pending', rejected: 'badge-rejected' };
  const label = { paid: 'Paid', generated: 'Unpaid', rejected: 'Rejected' };
  return <span className={`badge ${map[status] || ''}`}>{label[status] || status || 'Unknown'}</span>;
}

export default function StudentDashboard() {
  const { user } = useAuth();
  const [challan, setChallan] = useState(null);
  const [cLoading, setCLoading] = useState(true);
  const [cError, setCError] = useState('');

  const loadChallan = async () => {
    setCLoading(true); setCError('');
    try {
      const data = await apiFetch('/fees/my-challan');
      setChallan(data.challan);
    } catch (e) {
      setCError(e.message || 'Could not load challan');
    } finally {
      setCLoading(false);
    }
  };

  useEffect(() => { loadChallan(); }, []);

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
        <div className="card-header-row">
          <h3 style={{margin:0}}>Current Fee Challan</h3>
          <Link to="/student/fees" className="btn btn-secondary">Open Fee Page</Link>
        </div>
        {cLoading && <p className="muted">Loading challan status...</p>}
        {!cLoading && cError && (
          <div>
            <div className="alert alert-error">{cError}</div>
            <button className="btn btn-secondary" onClick={loadChallan}>Retry</button>
          </div>
        )}
        {!cLoading && !cError && challan && (
          <>
            <div className="kv"><span>Challan</span><strong>{challan.challanNumber}</strong></div>
            <div className="kv"><span>Term</span><strong>{challan.term}</strong></div>
            <div className="kv"><span>Amount</span><strong>Rs. {Number(challan.amount).toLocaleString()}</strong></div>
            <div className="kv"><span>Due Date</span><strong>{challan.dueDate || '-'}</strong></div>
            <div className="kv"><span>Status</span><strong><StatusBadge status={challan.status} /></strong></div>
            {challan.feeDefaulter && challan.status !== 'paid' && (
              <div className="alert alert-error" style={{marginTop:12}}>Fee defaulter flag is set. Clear your dues.</div>
            )}
          </>
        )}
      </div>

      <RegistrationCard />

      <div className="card" style={{marginTop:16}}>
        <h3>Next steps</h3>
        <ul className="plain-list">
          <li>Check or pay your challan in <strong>Fee & Challan</strong>.</li>
          <li>Register courses when your window and slot are open.</li>
          <li>View your date sheet and results from the menu.</li>
        </ul>
      </div>
    </div>
  );
}

function RegistrationCard() {
  const { data, error, loading, reload } = useApi('/registrations/my');
  return (
    <div className="card" style={{marginTop:16}}>
      <div className="card-header-row">
        <h3 style={{margin:0}}>Registration</h3>
        <Link to="/student/registration" className="btn btn-secondary">Open Registration</Link>
      </div>
      {loading && !data && <p className="muted">Loading registration status...</p>}
      {error && <ErrorBox message={error} onRetry={reload} />}
      {data && (
        <>
          <div className="kv"><span>Window</span><strong>{data.windowOpen ? <Badge tone="success">Open</Badge> : <Badge tone="danger">Closed</Badge>}</strong></div>
          {data.window && <div className="kv"><span>Window period</span><strong>{fmtDateTime(data.window.startTime)} – {fmtDateTime(data.window.endTime)}</strong></div>}
          <div className="kv"><span>Your slot</span><strong>{data.slot ? `${fmtDateTime(data.slot.slotStart)}${data.slot.started ? ' (started)' : ''}` : 'Not assigned'}</strong></div>
          <div className="kv"><span>Credits</span><strong>{data.totalCredits} / {data.maxCredits}</strong></div>
          <div className="kv"><span>Courses</span><strong>{(data.registrations || []).filter(r => r.status === 'registered').length} registered, {(data.registrations || []).filter(r => r.status === 'waitlisted').length} waitlisted</strong></div>
        </>
      )}
    </div>
  );
}
