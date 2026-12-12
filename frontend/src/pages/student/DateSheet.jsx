import { useAuth } from '../../auth/AuthContext';
import { Badge, Empty, ErrorBox, Loading, fmtDate, fmtDateTime, useApi } from '../../components/ui';

export default function StudentDateSheet() {
  const { user } = useAuth();
  const { data, error, loading, reload } = useApi('/exams/datesheet/my');
  const entries = data?.entries || [];

  return (
    <div className="page">
      <div className="page-header-row">
        <div>
          <h2>My Date Sheet</h2>
          <p className="muted no-print">Midterm and final exam schedule for your registered courses.</p>
        </div>
        {data?.published && entries.length > 0 && (
          <button className="btn btn-primary no-print" onClick={() => window.print()}>Print date sheet</button>
        )}
      </div>

      <div className="print-only" style={{ marginBottom: 12 }}>
        <strong>University Chaos Portal - Examination Date Sheet</strong><br />
        {user?.name} ({user?.rollNumber}) {user?.program ? `- ${user.program}` : ''} {user?.semester ? `- Semester ${user.semester}` : ''}<br />
        Printed: {new Date().toLocaleString()}
      </div>

      {loading && !data && <Loading text="Loading date sheet..." />}
      {error && <ErrorBox message={error} onRetry={reload} />}

      {data && data.feeBlocked && (
        <div className="big-block" role="alert">Exam entry blocked: fee unpaid</div>
      )}

      {data && !data.published && (
        <Empty text={data.message || 'The date sheet has not been published yet.'} />
      )}

      {data && data.published && entries.length === 0 && (
        <Empty text="No exams are scheduled for your registered courses." />
      )}

      {data && data.published && entries.length > 0 && (
        <div className="card">
          <div className="table-wrap">
            <table className="table table-cards">
              <thead>
                <tr><th>Date</th><th>Time</th><th>Course</th><th>Exam</th><th>Duration</th><th>Room</th><th>Note</th></tr>
              </thead>
              <tbody>
                {entries.map(e => (
                  <tr key={e.id}>
                    <td data-label="Date"><strong>{fmtDate(e.date)}</strong></td>
                    <td data-label="Time">{e.startTime || '-'}</td>
                    <td data-label="Course"><strong>{e.courseCode}</strong> <span className="muted">{e.courseTitle}</span></td>
                    <td data-label="Exam">{e.title} <span className="muted" style={{ textTransform: 'capitalize' }}>({e.type})</span></td>
                    <td data-label="Duration">{e.durationMinutes ? `${e.durationMinutes} min` : '-'}</td>
                    <td data-label="Room">{e.room || 'TBA'}</td>
                    <td data-label="Note">
                      {e.isRevised
                        ? <span title={e.revisedAt ? `Revised ${fmtDateTime(e.revisedAt)}` : 'Revised'}><Badge tone="warn">Revised</Badge>{e.revisedAt && <span className="muted" style={{ fontSize: 12 }}> {fmtDateTime(e.revisedAt)}</span>}</span>
                        : <span className="muted">-</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
