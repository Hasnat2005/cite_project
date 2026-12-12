import { useEffect, useState } from 'react';
import { CalendarClock, CheckCircle2, Clock, Download, Lock, Unlock, Users, XCircle } from 'lucide-react';
import { apiFetch } from '../../api';
import {
  Alert, Badge, Button, Card, DataTable, Dialog, ErrorBox, Field, Input, PageHeader, SeatMeter, Select, Skeleton,
  TableSkeleton, EmptyState, downloadCsv, fmtDateTime, toLocalInput, useToast,
} from './adminUi';
import '../../admin.css';

function WindowStatus({ w }) {
  if (w.effectiveOpen) return <span className="adm-status is-open"><CheckCircle2 aria-hidden />Open</span>;
  if (w.isOpen) return <span className="adm-status is-idle"><Clock aria-hidden />Enabled, outside hours</span>;
  return <span className="adm-status is-closed"><XCircle aria-hidden />Closed</span>;
}

function WindowCard({ w, onSaved }) {
  const [start, setStart] = useState(toLocalInput(w.startTime));
  const [end, setEnd] = useState(toLocalInput(w.endTime));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [confirm, setConfirm] = useState(false);

  const save = async (isOpen) => {
    setErr('');
    if (start && end && new Date(start) >= new Date(end)) { setErr('End time must be after start time.'); setConfirm(false); return; }
    setBusy(true);
    try {
      const body = { semester: w.semester, isOpen };
      if (start) body.startTime = new Date(start).toISOString();
      if (end) body.endTime = new Date(end).toISOString();
      const d = await apiFetch('/admin/window', { method: 'PATCH', body: JSON.stringify(body) });
      setConfirm(false);
      onSaved(d?.message || `Semester ${w.semester} window ${isOpen ? 'opened' : 'closed'}.`);
    } catch (e) { setErr(e.message || 'Failed to update window'); }
    finally { setBusy(false); }
  };

  const dirty = start !== toLocalInput(w.startTime) || end !== toLocalInput(w.endTime);

  return (
    <Card className="adm-window">
      <div className="adm-window-head">
        <h2>Semester <span className="num">{w.semester}</span></h2>
        <WindowStatus w={w} />
      </div>
      <div className="adm-times">
        <Field label="Opens" hint={`Saved: ${fmtDateTime(w.startTime)}`}>{id =>
          <Input id={id} className="num" type="datetime-local" value={start} onChange={e => setStart(e.target.value)} />}</Field>
        <Field label="Closes" hint={`Saved: ${fmtDateTime(w.endTime)}`}>{id =>
          <Input id={id} className="num" type="datetime-local" value={end} onChange={e => setEnd(e.target.value)} />}</Field>
      </div>
      <Alert type="error" message={err} onClose={() => setErr('')} />
      <div className="adm-actions">
        {w.isOpen
          ? <Button variant="danger" icon={Lock} disabled={busy} onClick={() => setConfirm(true)}>Close registration</Button>
          : <Button icon={Unlock} disabled={busy} onClick={() => setConfirm(true)}>Open registration</Button>}
        <Button variant="secondary" loading={busy && !confirm} disabled={!dirty} disabledReason="Change a time first" onClick={() => save(w.isOpen)}>Save times</Button>
      </div>

      <Dialog open={confirm} onClose={() => !busy && setConfirm(false)}
        title={w.isOpen ? `Close registration for semester ${w.semester}?` : `Open registration for semester ${w.semester}?`}
        actions={<>
          <Button variant="secondary" disabled={busy} onClick={() => setConfirm(false)}>Cancel</Button>
          <Button variant={w.isOpen ? 'danger' : 'primary'} icon={w.isOpen ? Lock : Unlock} loading={busy} onClick={() => save(!w.isOpen)}>
            {w.isOpen ? 'Close registration' : 'Open registration'}
          </Button>
        </>}>
        <p className="muted">
          {w.isOpen
            ? 'Semester ' + w.semester + ' students will not be able to register for courses until you open it again.'
            : `Semester ${w.semester} students can register between ${start ? fmtDateTime(new Date(start)) : 'now'} and ${end ? fmtDateTime(new Date(end)) : 'when you close it'}.`}
        </p>
      </Dialog>
    </Card>
  );
}

function Reports() {
  const toast = useToast();
  const [courses, setCourses] = useState([]);
  const [cLoading, setCLoading] = useState(true);
  const [cErr, setCErr] = useState('');
  const [courseId, setCourseId] = useState('');
  const [rep, setRep] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [dlErr, setDlErr] = useState('');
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
    setDl(true); setDlErr('');
    try {
      const name = `registrations-${rep?.course?.code || courseId}.csv`;
      await downloadCsv(`/admin/courses/${courseId}/registrations?format=csv`, name);
      toast(`Downloaded ${name}`);
    }
    catch (e) { setDlErr(e.message); }
    finally { setDl(false); }
  };

  const columns = [
    { key: 'n', label: '#', align: 'right', render: r => <span className="num muted">{r._n}</span> },
    { key: 'name', label: 'Name', sort: true, render: r => <strong>{r.name}</strong> },
    { key: 'rollNumber', label: 'Roll no', sort: true, render: r => <span className="num">{r.rollNumber}</span> },
    { key: 'email', label: 'Email', render: r => <span style={{ overflowWrap: 'anywhere' }}>{r.email}</span> },
    { key: 'status', label: 'Status', sort: true, render: r => <Badge tone={r.status === 'registered' ? 'success' : r.status === 'waitlisted' ? 'warn' : 'neutral'}>{r.status ? r.status[0].toUpperCase() + r.status.slice(1) : '–'}</Badge> },
    { key: 'createdAt', label: 'Registered at', sort: true, render: r => <span className="num">{fmtDateTime(r.createdAt)}</span> },
  ];

  const course = rep?.course;
  return (
    <Card title="Registrations by course"
      actions={courseId && rep && <Button variant="secondary" icon={Download} loading={dl} disabled={loading} onClick={csv}>Export CSV</Button>}>
      <ErrorBox message={cErr} onRetry={loadCourses} />
      {cLoading ? <Skeleton h={40} /> : !cErr && (
        <div className="adm-toolbar">
          <Field label="Course">{id => (
            <Select id={id} value={courseId} onChange={e => { setCourseId(e.target.value); loadReport(e.target.value); }}>
              <option value="">Choose a course…</option>
              {courses.map(c => <option key={c.id} value={c.id}>{c.code} – {c.title} ({c.enrolledCount}/{c.totalSeats})</option>)}
            </Select>
          )}</Field>
        </div>
      )}
      <Alert type="error" message={dlErr} onClose={() => setDlErr('')} />
      <ErrorBox message={error} onRetry={courseId ? () => loadReport() : null} />
      {!courseId ? <EmptyState icon={Users} title="Choose a course" text="See who registered and export the list as CSV." />
        : loading ? <TableSkeleton rows={5} /> : rep && (
          <>
            {course && (
              <div className="row" style={{ justifyContent: 'space-between', marginBottom: 16 }}>
                <div><strong>{course.code}</strong> {course.title}</div>
                {course.totalSeats != null && <SeatMeter total={course.totalSeats} enrolled={course.enrolledCount || 0} />}
              </div>
            )}
            <DataTable columns={columns} rows={(rep.registrations || []).map((r, i) => ({ ...r, _n: i + 1 }))}
              rowKey={(r, i) => r.id || i} empty="No registrations for this course yet" />
          </>
        )}
    </Card>
  );
}

export default function AdminWindow() {
  const toast = useToast();
  const [windows, setWindows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true); setError('');
    try { const d = await apiFetch('/admin/windows'); setWindows((d.windows || []).slice().sort((a, b) => a.semester - b.semester)); }
    catch (e) { setError(e.message || 'Failed to load windows'); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const openCount = windows.filter(w => w.effectiveOpen).length;

  return (
    <div className="page">
      <PageHeader title="Registration window and reports"
        description={loading ? 'Open or close course registration per semester.' : `${openCount} of ${windows.length} semesters open for registration right now.`} />
      <ErrorBox message={error} onRetry={load} />
      {loading && windows.length === 0 ? (
        <div className="adm-windows">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} h={220} />)}</div>
      ) : !error && windows.length === 0 ? (
        <Card><EmptyState icon={CalendarClock} title="No registration windows yet" text="No semesters are set up for course registration." /></Card>
      ) : (
        <div className="adm-windows">
          {windows.map(w => <WindowCard key={`${w.id}-${w.isOpen}-${w.startTime}-${w.endTime}`} w={w} onSaved={m => { toast(m); load(); }} />)}
        </div>
      )}
      <Reports />
    </div>
  );
}
