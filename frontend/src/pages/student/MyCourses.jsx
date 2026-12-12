import { useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../../api';
import { Alert, Badge, Empty, ErrorBox, Loading, fmtDateTime, useApi } from '../../components/ui';

export default function MyCourses() {
  const { data, error, loading, reload } = useApi('/registrations/my');
  const [confirmId, setConfirmId] = useState(null);
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const drop = async (reg) => {
    if (pending) return;
    setPending(true); setFeedback(null);
    try {
      const d = await apiFetch(`/registrations/${reg.id}`, { method: 'DELETE' });
      setFeedback({ type: 'success', text: d.message || `${reg.course.code} dropped.` });
      setConfirmId(null);
    } catch (e) {
      setFeedback({ type: 'error', text: e.status === 429 ? 'Too many requests. Please wait a moment and try again.' : e.message });
    } finally {
      setPending(false);
      reload({ silent: true });
    }
  };

  const regs = data?.registrations || [];
  const registered = regs.filter(r => r.status === 'registered');
  const waitlisted = regs.filter(r => r.status === 'waitlisted');
  const canDrop = !!data?.windowOpen;

  const renderRows = (rows, isWait) => (
    <div className="table-wrap">
      <table className="table table-cards">
        <thead>
          <tr><th>Code</th><th>Title</th><th>Credits</th>{isWait && <th>Position</th>}<th>Since</th><th>Status</th>{canDrop && <th>Action</th>}</tr>
        </thead>
        <tbody>
          {rows.map(r => (
            <tr key={r.id}>
              <td data-label="Code"><strong>{r.course?.code}</strong></td>
              <td data-label="Title">{r.course?.title}</td>
              <td data-label="Credits">{r.course?.creditHours}</td>
              {isWait && <td data-label="Position">#{r.position ?? '-'}</td>}
              <td data-label="Since">{fmtDateTime(r.createdAt)}</td>
              <td data-label="Status">{isWait ? <Badge tone="warn">Waitlisted</Badge> : <Badge tone="success">Registered</Badge>}</td>
              {canDrop && (
                <td data-label="Action">
                  {confirmId === r.id ? (
                    <span className="row" style={{ justifyContent: 'flex-end' }}>
                      <button className="btn btn-danger btn-sm" disabled={pending} onClick={() => drop(r)}>{pending ? 'Dropping...' : 'Confirm drop'}</button>
                      <button className="btn btn-secondary btn-sm" disabled={pending} onClick={() => setConfirmId(null)}>Cancel</button>
                    </span>
                  ) : (
                    <button className="btn btn-secondary btn-sm" disabled={pending} onClick={() => setConfirmId(r.id)}>
                      {isWait ? 'Leave waitlist' : 'Drop'}
                    </button>
                  )}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <div className="page">
      <h2>My Courses</h2>
      <p className="muted">Your registered and waitlisted courses for this semester.</p>

      {loading && !data && <Loading />}
      {error && <ErrorBox message={error} onRetry={reload} />}
      {feedback && <Alert type={feedback.type} onClose={() => setFeedback(null)}>{feedback.text}</Alert>}

      {data && (
        <>
          <div className="stats">
            <div className="stat"><div className="stat-label">Registered</div><div className="stat-value">{registered.length}</div></div>
            <div className="stat"><div className="stat-label">Waitlisted</div><div className="stat-value">{waitlisted.length}</div></div>
            <div className={'stat ' + (data.totalCredits >= data.maxCredits ? 'bad' : 'ok')}>
              <div className="stat-label">Total credits</div>
              <div className="stat-value">{data.totalCredits} / {data.maxCredits}</div>
            </div>
          </div>
          {!canDrop && <Alert type="info">The registration window is closed, so courses cannot be dropped right now.</Alert>}

          <div className="card">
            <h3 style={{ marginTop: 0 }}>Registered courses</h3>
            {registered.length === 0
              ? <Empty text="You have not registered any course yet."><Link to="/student/registration" className="btn btn-primary btn-sm" style={{ marginTop: 10, display: 'inline-block' }}>Register courses</Link></Empty>
              : renderRows(registered, false)}
          </div>

          <div className="card section">
            <h3 style={{ marginTop: 0 }}>Waitlist</h3>
            {waitlisted.length === 0 ? <Empty text="You are not on any waitlist." /> : renderRows(waitlisted, true)}
          </div>
        </>
      )}
    </div>
  );
}
