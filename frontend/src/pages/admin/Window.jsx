import { useEffect, useState } from 'react';
import { apiFetch } from '../../api';
import { Loading, ErrorBox, Empty, Alert, downloadCsv, fmtDateTime, toLocalInput } from './adminUi';
import '../../admin.css';

function WindowRow({ w, onSaved }) {
  const [start, setStart] = useState(toLocalInput(w.startTime));
  const [end, setEnd] = useState(toLocalInput(w.endTime));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const save = async (isOpen) => {
    setErr('');
    if (start && end && new Date(start) >= new Date(end)) { setErr('End time must be after start time.'); return; }
    setBusy(true);
    try {
      const body = { semester: w.semester, isOpen };
      if (start) body.startTime = new Date(start).toISOString();
      if (end) body.endTime = new Date(end).toISOString();
      const d = await apiFetch('/admin/window', { method: 'PATCH', body: JSON.stringify(body) });
      onSaved(d?.message || `Semester ${w.semester} window ${isOpen ? 'opened' : 'closed'}.`);
    } catch (e) { setErr(e.message || 'Failed to update window'); }
    finally { setBusy(false); }
  };

  return (
    <tr>
      <td><strong>{w.semester}</strong></td>
      <td>{w.effectiveOpen ? <span className="badge badge-paid">Open now</span> : <span className="badge badge-rejected">Closed</span>}
        {w.isOpen && !w.effectiveOpen && <div className="adm-sub">Enabled, outside time range</div>}
      </td>
      <td><input className="adm-input" type="datetime-local" value={start} onChange={e => setStart(e.target.value)} aria-label="Start time" /><div className="adm-sub">{fmtDateTime(w.startTime)}</div></td>
      <td><input className="adm-input" type="datetime-local" value={end} onChange={e => setEnd(e.target.value)} aria-label="End time" /><div className="adm-sub">{fmtDateTime(w.endTime)}</div></td>
      <td>
        <div className="adm-actions">
          {w.isOpen
            ? <button className="btn btn-danger btn-sm" disabled={busy} onClick={() => save(false)}>{busy ? '...' : 'Close'}</button>
            : <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => save(true)}>{busy ? '...' : 'Open'}</button>}
          <button className="btn btn-secondary btn-sm" disabled={busy} onClick={() => save(w.isOpen)}>Save times</button>
        </div>
        {err && <div className="adm-clash-msg">{err}</div>}
      </td>
    </tr>
  );
}

function Reports() {
  const [courses, setCourses] = useState([]);
  const [cLoading, setCLoading] = useState(true);
  const [cErr, setCErr] = useState('');
  const [courseId, setCourseId] = useState('');
  const [rep, setRep] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [dl, setDl] = useState(false);

  const loadCourses = async () => {
    setCLoading(true); setCErr('');
    try { const d = await apiFetch('/admin/courses?limit=200'); setCourses(d.courses || []); }
    catch (e) { setCErr(e.message || 'Failed to load courses'); }
    finally { setCLoading(false); }
  };
  useEffect(() => { loadCourses(); }, []);

  const loadReport = async (id = courseId) => {
    if (!id) { setRep(null); return; }
    setLoading(true); setError('');
    try { setRep(await apiFetch(`/admin/courses/${id}/registrations`)); }
    catch (e) { setError(e.message || 'Failed to load report'); setRep(null); }
    finally { setLoading(false); }
  };

  const csv = async () => {
    setDl(true); setError('');
    try { await downloadCsv(`/admin/courses/${courseId}/registrations?format=csv`, `registrations-${rep?.course?.code || courseId}.csv`); }
    catch (e) { setError(e.message); }
    finally { setDl(false); }
  };

  return (
    <div className="card adm-section">
      <h3>Course Registration Report</h3>
      <ErrorBox message={cErr} onRetry={loadCourses} />
      {cLoading ? <Loading text="Loading courses..." /> : (
        <div className="filters-row" style={{ marginBottom: 12 }}>
          <label className="filter-item" style={{ flex: 1 }}>
            <span>Course</span>
            <select value={courseId} onChange={e => { setCourseId(e.target.value); loadReport(e.target.value); }}>
              <option value="">Select a course...</option>
              {courses.map(c => <option key={c.id} value={c.id}>{c.code} - {c.title} ({c.enrolledCount}/{c.totalSeats})</option>)}
            </select>
          </label>
          {courseId && <button className="btn btn-secondary" disabled={dl || loading} onClick={csv}>{dl ? 'Downloading...' : 'Download CSV'}</button>}
        </div>
      )}
      <ErrorBox message={error} onRetry={courseId ? () => loadReport() : null} />
      {!courseId ? <Empty text="Choose a course to see who registered." /> : loading ? <Loading text="Loading report..." /> : rep && (
        <>
          <p><strong>{rep.course?.code}</strong> {rep.course?.title} | Enrolled {rep.course?.enrolledCount} / {rep.course?.totalSeats}</p>
          {(rep.registrations || []).length === 0 ? <Empty text="No registrations for this course yet." /> : (
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>#</th><th>Name</th><th>Roll No</th><th>Email</th><th>Status</th><th>Registered At</th></tr></thead>
                <tbody>
                  {rep.registrations.map((r, i) => (
                    <tr key={r.id || i}><td>{i + 1}</td><td>{r.name}</td><td>{r.rollNumber}</td><td style={{ wordBreak: 'break-all' }}>{r.email}</td><td>{r.status}</td><td>{fmtDateTime(r.createdAt)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function AdminWindow() {
  const [windows, setWindows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  const load = async () => {
    setLoading(true); setError('');
    try { const d = await apiFetch('/admin/windows'); setWindows((d.windows || []).slice().sort((a, b) => a.semester - b.semester)); }
    catch (e) { setError(e.message || 'Failed to load windows'); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  return (
    <div className="page">
      <h2>Registration Window and Reports</h2>
      <p className="muted">Open or close course registration per semester and view registration reports.</p>
      <div className="card adm-section">
        <h3>Registration Windows</h3>
        <Alert message={msg} onClose={() => setMsg('')} />
        <ErrorBox message={error} onRetry={load} />
        {loading ? <Loading text="Loading windows..." /> : windows.length === 0 ? <Empty text="No registration windows configured." /> : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Semester</th><th>Status</th><th>Start</th><th>End</th><th>Action</th></tr></thead>
              <tbody>
                {windows.map(w => <WindowRow key={`${w.id}-${w.isOpen}-${w.startTime}-${w.endTime}`} w={w} onSaved={m => { setMsg(m); load(); }} />)}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <Reports />
    </div>
  );
}
