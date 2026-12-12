import { Fragment, useEffect, useState } from 'react';
import { AlertTriangle, CalendarPlus, Check, FileQuestion, ListChecks, Pencil, Plus, Send, Trash2, X } from 'lucide-react';
import { apiFetch } from '../../api';
import {
  Alert, Badge, Button, Card, DataTable, Dialog, ErrorBox, Field, Input, PageHeader, Select, Tabs, TableSkeleton,
  EmptyState, fmtDate, fmtDateTime, useToast,
} from './adminUi';
import '../../admin.css';

export function useCourses() {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = async () => {
    setLoading(true); setError('');
    try { const d = await apiFetch('/admin/courses?limit=200'); setCourses(d.courses || []); }
    catch (e) { setError(e.message || 'Failed to load courses'); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);
  return { courses, loading, error, reload: load };
}

function clashText(c) {
  if (!c) return '';
  if (typeof c === 'string') return c;
  return c.message || `${c.type || 'Clash'}${c.with ? ` with ${c.with}` : ''}`;
}

function ClashMsg({ children }) {
  return <li className="adm-clash-msg"><AlertTriangle aria-hidden /><span>{children}</span></li>;
}

export function ClashList({ clashes }) {
  if (!clashes || !clashes.length) return null;
  return (
    <ul className="adm-clash-list">
      {clashes.map((c, i) => (
        <ClashMsg key={i}>
          {c.courseCode || c.title ? <strong>{`${c.courseCode || ''} ${c.title || ''}`.trim()}: </strong> : null}
          {Array.isArray(c.clashes) ? c.clashes.map(clashText).join('; ') : clashText(c)}
        </ClashMsg>
      ))}
    </ul>
  );
}

const blankQ = () => ({ text: '', options: ['', '', '', ''], correctIndex: 0, marks: 1 });

export function OnlineExamCreator({ onCreated }) {
  const toast = useToast();
  const { courses, loading: cLoading, error: cErr, reload } = useCourses();
  const [courseId, setCourseId] = useState('');
  const [title, setTitle] = useState('');
  const [duration, setDuration] = useState(30);
  const [opensAt, setOpensAt] = useState('');
  const [closesAt, setClosesAt] = useState('');
  const [questions, setQuestions] = useState(() => Array.from({ length: 10 }, blankQ));
  const [err, setErr] = useState('');
  const [saving, setSaving] = useState(false);

  const setQ = (i, patch) => setQuestions(qs => qs.map((q, j) => j === i ? { ...q, ...patch } : q));
  const setOpt = (i, k, v) => setQuestions(qs => qs.map((q, j) => j === i ? { ...q, options: q.options.map((o, m) => m === k ? v : o) } : q));
  const removeQ = (i) => setQuestions(qs => qs.filter((_, j) => j !== i));

  const submit = async (e) => {
    e.preventDefault(); setErr('');
    if (!courseId) return setErr('Select a course.');
    if (!title.trim()) return setErr('Title is required.');
    if (!(Number(duration) > 0)) return setErr('Duration must be greater than 0.');
    if (!opensAt || !closesAt) return setErr('Opening and closing times are required.');
    if (new Date(opensAt) >= new Date(closesAt)) return setErr('Closing time must be after opening time.');
    if (questions.length < 10) return setErr('At least 10 questions are required.');
    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      if (!q.text.trim()) return setErr(`Question ${i + 1}: text is required.`);
      if (q.options.some(o => !o.trim())) return setErr(`Question ${i + 1}: all 4 options are required.`);
      if (!(Number(q.marks) > 0)) return setErr(`Question ${i + 1}: marks must be greater than 0.`);
    }
    setSaving(true);
    try {
      const body = {
        courseId, title: title.trim(), durationMinutes: Number(duration),
        opensAt: new Date(opensAt).toISOString(), closesAt: new Date(closesAt).toISOString(),
        questions: questions.map(q => ({ text: q.text.trim(), options: q.options.map(o => o.trim()), correctIndex: Number(q.correctIndex), marks: Number(q.marks) }))
      };
      const d = await apiFetch('/admin/exams', { method: 'POST', body: JSON.stringify(body) });
      toast(d?.message || `Online exam "${title.trim()}" created.`);
      setTitle(''); setQuestions(Array.from({ length: 10 }, blankQ));
      onCreated && onCreated();
    } catch (e2) { setErr(e2.message || 'Failed to create exam'); }
    finally { setSaving(false); }
  };

  const total = questions.reduce((s, q) => s + (Number(q.marks) || 0), 0);

  if (cLoading) return <Card title="Exam details"><TableSkeleton rows={4} /></Card>;
  if (cErr) return <ErrorBox message={cErr} onRetry={reload} />;

  return (
    <form onSubmit={submit} noValidate>
      <Card title="Exam details">
        <div className="adm-form">
          <Field label="Course">{id => (
            <Select id={id} value={courseId} onChange={e => setCourseId(e.target.value)}>
              <option value="">Choose a course…</option>
              {courses.map(c => <option key={c.id} value={c.id}>{c.code} – {c.title}</option>)}
            </Select>
          )}</Field>
          <Field label="Title">{id => <Input id={id} value={title} onChange={e => setTitle(e.target.value)} placeholder="Quiz 1" />}</Field>
          <Field label="Duration (minutes)">{id => <Input id={id} className="num" type="number" min="1" value={duration} onChange={e => setDuration(e.target.value)} />}</Field>
          <Field label="Opens at">{id => <Input id={id} className="num" type="datetime-local" value={opensAt} onChange={e => setOpensAt(e.target.value)} />}</Field>
          <Field label="Closes at">{id => <Input id={id} className="num" type="datetime-local" value={closesAt} onChange={e => setClosesAt(e.target.value)} />}</Field>
        </div>
      </Card>

      <Card title="Questions" actions={<span className="muted small num">{questions.length} questions · {total} marks · minimum 10</span>}>
        {questions.map((q, i) => (
          <fieldset className="adm-q" key={i} style={{ margin: '0 0 12px' }}>
            <div className="adm-q-head">
              <h3>Question <span className="num">{i + 1}</span></h3>
              <div className="adm-actions">
                <label className="adm-marks">Marks
                  <Input className="adm-inline-input num" type="number" min="1" value={q.marks} onChange={e => setQ(i, { marks: e.target.value })} />
                </label>
                {questions.length > 10 && <Button type="button" variant="ghost" size="sm" icon={Trash2} onClick={() => removeQ(i)} aria-label={`Remove question ${i + 1}`}>Remove</Button>}
              </div>
            </div>
            <textarea className="input" rows={2} value={q.text} onChange={e => setQ(i, { text: e.target.value })} placeholder="Question text" aria-label={`Question ${i + 1} text`} />
            <div className="adm-opts">
              {q.options.map((o, k) => (
                <label className="adm-opt" key={k}>
                  <input type="radio" name={`correct-${i}`} checked={Number(q.correctIndex) === k} onChange={() => setQ(i, { correctIndex: k })} aria-label={`Option ${String.fromCharCode(65 + k)} is correct`} />
                  <Input type="text" value={o} onChange={e => setOpt(i, k, e.target.value)} placeholder={`Option ${String.fromCharCode(65 + k)}`} />
                </label>
              ))}
            </div>
            <div className="adm-sub">Select the circle next to the correct option.</div>
          </fieldset>
        ))}
        <Alert type="error" message={err} onClose={() => setErr('')} />
        <div className="adm-sticky-actions">
          <Button type="button" variant="secondary" icon={Plus} onClick={() => setQuestions(qs => [...qs, blankQ()])}>Add question</Button>
          <Button type="submit" icon={Check} loading={saving}>Create exam</Button>
        </div>
      </Card>
    </form>
  );
}

export function OnlineExamList({ online }) {
  if (!online || online.length === 0) return <EmptyState icon={FileQuestion} title="No online exams yet" text="Create an online MCQ exam to see it here." />;
  const columns = [
    { key: 'courseCode', label: 'Course', sort: true, render: x => <strong>{x.courseCode}</strong> },
    { key: 'title', label: 'Title', sort: true },
    { key: 'durationMinutes', label: 'Duration', sort: true, align: 'right', render: x => <span className="num">{x.durationMinutes} min</span> },
    { key: 'totalMarks', label: 'Marks', sort: true, align: 'right', render: x => <span className="num">{x.totalMarks}</span> },
    { key: 'questionCount', label: 'Questions', sort: true, align: 'right', render: x => <span className="num">{x.questionCount}</span> },
    { key: 'opensAt', label: 'Opens', sort: true, render: x => <span className="num">{fmtDateTime(x.opensAt)}</span> },
    { key: 'closesAt', label: 'Closes', sort: true, render: x => <span className="num">{fmtDateTime(x.closesAt)}</span> },
    { key: 'attempts', label: 'Attempts', sort: x => x.attempts ?? 0, align: 'right', render: x => <span className="num">{x.attempts ?? 0}</span> },
    { key: 'isResultPublished', label: 'Result', sort: x => (x.isResultPublished ? 1 : 0), render: x => x.isResultPublished ? <Badge tone="success">Published</Badge> : <Badge tone="neutral">Hidden</Badge> },
  ];
  return <DataTable columns={columns} rows={online} />;
}

function DateSheetEntryForm({ onCreated }) {
  const toast = useToast();
  const { courses, loading, error, reload } = useCourses();
  const [f, setF] = useState({ courseId: '', type: 'midterm', date: '', startTime: '09:00', durationMinutes: 90, room: '', totalMarks: 50 });
  const [err, setErr] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (k, v) => setF(x => ({ ...x, [k]: v }));

  const submit = async (e) => {
    e.preventDefault(); setErr('');
    if (!f.courseId) return setErr('Select a course.');
    if (!f.date || !f.startTime) return setErr('Date and start time are required.');
    if (!f.room.trim()) return setErr('Room is required.');
    if (!(Number(f.durationMinutes) > 0) || !(Number(f.totalMarks) > 0)) return setErr('Duration and total marks must be positive.');
    setSaving(true);
    try {
      const d = await apiFetch('/admin/exams', { method: 'POST', body: JSON.stringify({ ...f, room: f.room.trim(), durationMinutes: Number(f.durationMinutes), totalMarks: Number(f.totalMarks) }) });
      toast(d?.message || 'Date sheet entry added.');
      onCreated && onCreated();
    } catch (e2) { setErr(e2.message || 'Failed to create entry'); }
    finally { setSaving(false); }
  };

  return (
    <Card title="Add date sheet entry">
      <ErrorBox message={error} onRetry={reload} />
      {loading ? <TableSkeleton rows={4} /> : !error && (
        <form className="adm-form-stack" onSubmit={submit} noValidate>
          <div className="adm-form">
            <Field label="Course">{id => (
              <Select id={id} value={f.courseId} onChange={e => set('courseId', e.target.value)}>
                <option value="">Choose a course…</option>
                {courses.map(c => <option key={c.id} value={c.id}>{c.code} – {c.title} (semester {c.semester})</option>)}
              </Select>
            )}</Field>
            <Field label="Type">{id => (
              <Select id={id} value={f.type} onChange={e => set('type', e.target.value)}>
                <option value="midterm">Midterm</option><option value="final">Final</option>
              </Select>
            )}</Field>
            <Field label="Room">{id => <Input id={id} value={f.room} onChange={e => set('room', e.target.value)} placeholder="Room 101" />}</Field>
          </div>
          <div className="adm-form">
            <Field label="Date">{id => <Input id={id} className="num" type="date" value={f.date} onChange={e => set('date', e.target.value)} />}</Field>
            <Field label="Start time">{id => <Input id={id} className="num" type="time" value={f.startTime} onChange={e => set('startTime', e.target.value)} />}</Field>
            <Field label="Duration (minutes)">{id => <Input id={id} className="num" type="number" min="1" value={f.durationMinutes} onChange={e => set('durationMinutes', e.target.value)} />}</Field>
            <Field label="Total marks">{id => <Input id={id} className="num" type="number" min="1" value={f.totalMarks} onChange={e => set('totalMarks', e.target.value)} />}</Field>
          </div>
          <Alert type="error" message={err} onClose={() => setErr('')} />
          <div className="adm-actions adm-actions-end"><Button type="submit" icon={CalendarPlus} loading={saving}>Add entry</Button></div>
        </form>
      )}
    </Card>
  );
}

const COLS = 8;

function EditRow({ x, onDone, onCancel }) {
  const [f, setF] = useState({ date: (x.date || '').slice(0, 10), startTime: x.startTime || '', durationMinutes: x.durationMinutes || 60, room: x.room || '', type: x.type || 'midterm' });
  const [err, setErr] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (k, v) => setF(s => ({ ...s, [k]: v }));
  const save = async () => {
    setErr(''); setSaving(true);
    try {
      const d = await apiFetch(`/admin/exams/${x.id}`, { method: 'PATCH', body: JSON.stringify({ ...f, durationMinutes: Number(f.durationMinutes) }) });
      onDone(d?.message || `${x.courseCode} updated.`);
    } catch (e) { setErr(e.message || 'Failed to update'); }
    finally { setSaving(false); }
  };
  return (
    <>
      <tr className="adm-edit-row">
        <td data-label="Course"><strong>{x.courseCode}</strong><div className="adm-sub">{x.title}</div></td>
        <td data-label="Type"><Select aria-label="Type" value={f.type} onChange={e => set('type', e.target.value)}><option value="midterm">Midterm</option><option value="final">Final</option></Select></td>
        <td data-label="Semester" className="num">{x.semester}</td>
        <td data-label="Date"><Input aria-label="Date" className="num" type="date" value={f.date} onChange={e => set('date', e.target.value)} /></td>
        <td data-label="Start"><Input aria-label="Start time" className="num" type="time" value={f.startTime} onChange={e => set('startTime', e.target.value)} /></td>
        <td data-label="Duration"><Input aria-label="Duration in minutes" className="num" type="number" min="1" value={f.durationMinutes} onChange={e => set('durationMinutes', e.target.value)} /></td>
        <td data-label="Room"><Input aria-label="Room" value={f.room} onChange={e => set('room', e.target.value)} /></td>
        <td data-label="Action">
          <div className="adm-actions" style={{ flexWrap: 'nowrap' }}>
            <Button size="sm" icon={Check} loading={saving} onClick={save}>Save</Button>
            <Button size="sm" variant="ghost" icon={X} disabled={saving} onClick={onCancel}>Cancel</Button>
          </div>
        </td>
      </tr>
      {err && (
        <tr className="adm-clash-detail"><td colSpan={COLS} data-label="">
          <ul className="adm-clash-list"><ClashMsg>{err}</ClashMsg></ul>
        </td></tr>
      )}
    </>
  );
}

const cap = s => (s ? s[0].toUpperCase() + s.slice(1) : '–');

function DateSheetTable({ rows, editId, setEditId, onEdited }) {
  return (
    <div className="table-wrap">
      <table className="table table-cards">
        <thead><tr><th>Course</th><th>Type</th><th>Semester</th><th>Date</th><th>Start</th><th>Duration</th><th>Room</th><th>Action</th></tr></thead>
        <tbody>
          {rows.map(x => {
            if (editId === x.id) return <EditRow key={x.id} x={x} onCancel={() => setEditId(null)} onDone={onEdited} />;
            const clashes = x.clashes || [];
            const bad = clashes.length > 0;
            return (
              <Fragment key={x.id}>
                <tr className={bad ? 'adm-clash-row' : undefined}>
                  <td data-label="Course">
                    <strong>{x.courseCode}</strong> {x.isRevised && <Badge tone="warn">Revised</Badge>}
                    <div className="adm-sub">{x.title}</div>
                  </td>
                  <td data-label="Type">{cap(x.type)}</td>
                  <td data-label="Semester" className="num">{x.semester}</td>
                  <td data-label="Date" className="num">{fmtDate(x.date)}</td>
                  <td data-label="Start" className="num">{x.startTime}</td>
                  <td data-label="Duration" className="num">{x.durationMinutes} min</td>
                  <td data-label="Room">{x.room}</td>
                  <td data-label="Action"><Button variant="secondary" size="sm" icon={Pencil} onClick={() => setEditId(x.id)}>Edit</Button></td>
                </tr>
                {bad && (
                  <tr className="adm-clash-detail"><td colSpan={COLS} data-label="">
                    <ul className="adm-clash-list" aria-label={`Clashes for ${x.courseCode}`}>
                      {clashes.map((c, i) => <ClashMsg key={i}>{clashText(c)}</ClashMsg>)}
                    </ul>
                  </td></tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

const TABS = [
  { value: 'datesheet', label: 'Date sheet' },
  { value: 'add', label: 'Add entry' },
  { value: 'online', label: 'Online exams' },
  { value: 'create', label: 'Create online exam' },
];

export default function AdminExams() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [pubErr, setPubErr] = useState(null);
  const [publishing, setPublishing] = useState(false);
  const [editId, setEditId] = useState(null);
  const [tab, setTab] = useState('datesheet');

  const load = async () => {
    setLoading(true); setError('');
    try { setData(await apiFetch('/admin/exams')); }
    catch (e) { setError(e.message || 'Failed to load exams'); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const publish = async () => {
    setPublishing(true); setPubErr(null);
    try {
      const d = await apiFetch('/admin/datesheet/publish', { method: 'PATCH' });
      toast(d?.message || 'Date sheet published.');
      await load();
    } catch (e) { setPubErr({ message: e.message || 'Failed to publish', clashes: e.data?.clashes || [] }); }
    finally { setPublishing(false); }
  };

  const ds = data?.dateSheet || [];
  const clashCount = ds.filter(x => x.clashes && x.clashes.length).length;

  return (
    <div className="page">
      <PageHeader title="Exams and date sheet" description="Build the date sheet, resolve clashes, publish it, and create online MCQ exams."
        actions={<Button icon={Send} loading={publishing} disabled={loading || ds.length === 0} disabledReason="Add at least one date sheet entry first" onClick={publish}>
          {data?.published ? 'Republish date sheet' : 'Publish date sheet'}
        </Button>} />
      <Tabs label="Exam sections" tabs={TABS} value={tab} onChange={setTab} />
      <ErrorBox message={error} onRetry={load} />

      {tab === 'datesheet' && (
        <Card title="Date sheet" actions={data && <>
          {data.published ? <Badge tone="success">Published</Badge> : <Badge tone="warn">Draft</Badge>}
          {clashCount > 0 && <Badge tone="danger"><span className="num">{clashCount}</span>&nbsp;{clashCount === 1 ? 'entry has' : 'entries have'} clashes</Badge>}
        </>}>
          {loading && !data ? <TableSkeleton rows={6} /> : !error && (ds.length === 0
            ? <EmptyState icon={ListChecks} title="No date sheet entries yet" text="Add midterm and final entries, then publish." action={<Button icon={CalendarPlus} onClick={() => setTab('add')}>Add entry</Button>} />
            : <DateSheetTable rows={ds} editId={editId} setEditId={setEditId} onEdited={m => { setEditId(null); toast(m); load(); }} />)}
        </Card>
      )}

      {tab === 'add' && <DateSheetEntryForm onCreated={load} />}

      {tab === 'online' && (
        <Card title="Online exams">
          {loading && !data ? <TableSkeleton rows={5} /> : !error && <OnlineExamList online={data?.online} />}
        </Card>
      )}

      {tab === 'create' && <OnlineExamCreator onCreated={load} />}

      <Dialog open={!!pubErr} onClose={() => setPubErr(null)} title={pubErr?.clashes?.length ? 'Date sheet not published' : "Couldn't publish"}
        actions={<>
          {pubErr?.clashes?.length > 0 && <Button variant="secondary" onClick={() => { setPubErr(null); setTab('datesheet'); }}>Review entries</Button>}
          <Button onClick={() => setPubErr(null)}>Close</Button>
        </>}>
        {pubErr && (
          <>
            <p>{pubErr.message}</p>
            {pubErr.clashes.length > 0 && (
              <>
                <p className="muted small num">{pubErr.clashes.length} blocking clash{pubErr.clashes.length === 1 ? '' : 'es'}:</p>
                <ClashList clashes={pubErr.clashes} />
              </>
            )}
          </>
        )}
      </Dialog>
    </div>
  );
}
