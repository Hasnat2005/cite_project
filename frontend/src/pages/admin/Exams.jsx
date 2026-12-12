import { useEffect, useState } from 'react';
import { apiFetch } from '../../api';
import { Loading, ErrorBox, Empty, Alert, fmtDate, fmtDateTime } from './adminUi';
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

export function ClashList({ clashes }) {
  if (!clashes || !clashes.length) return null;
  return (
    <ul className="plain-list" style={{ marginTop: 6 }}>
      {clashes.map((c, i) => (
        <li key={i} className="adm-clash-msg">
          {c.courseCode || c.title ? `${c.courseCode || ''} ${c.title || ''}: ` : ''}
          {Array.isArray(c.clashes) ? c.clashes.map(clashText).join('; ') : clashText(c)}
        </li>
      ))}
    </ul>
  );
}

const blankQ = () => ({ text: '', options: ['', '', '', ''], correctIndex: 0, marks: 1 });

export function OnlineExamCreator({ onCreated }) {
  const { courses, loading: cLoading, error: cErr, reload } = useCourses();
  const [courseId, setCourseId] = useState('');
  const [title, setTitle] = useState('');
  const [duration, setDuration] = useState(30);
  const [opensAt, setOpensAt] = useState('');
  const [closesAt, setClosesAt] = useState('');
  const [questions, setQuestions] = useState(() => Array.from({ length: 10 }, blankQ));
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [saving, setSaving] = useState(false);

  const setQ = (i, patch) => setQuestions(qs => qs.map((q, j) => j === i ? { ...q, ...patch } : q));
  const setOpt = (i, k, v) => setQuestions(qs => qs.map((q, j) => j === i ? { ...q, options: q.options.map((o, m) => m === k ? v : o) } : q));
  const removeQ = (i) => setQuestions(qs => qs.filter((_, j) => j !== i));

  const submit = async (e) => {
    e.preventDefault(); setErr(''); setMsg('');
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
      setMsg(d?.message || 'Online exam created.');
      setTitle(''); setQuestions(Array.from({ length: 10 }, blankQ));
      onCreated && onCreated();
    } catch (e2) { setErr(e2.message || 'Failed to create exam'); }
    finally { setSaving(false); }
  };

  const total = questions.reduce((s, q) => s + (Number(q.marks) || 0), 0);

  return (
    <div className="card adm-section">
      <h3>Create Online MCQ Exam</h3>
      <ErrorBox message={cErr} onRetry={reload} />
      <Alert message={msg} onClose={() => setMsg('')} />
      {cLoading ? <Loading text="Loading courses..." /> : (
        <form onSubmit={submit} noValidate>
          <div className="adm-form" style={{ marginBottom: 12 }}>
            <label>Course
              <select value={courseId} onChange={e => setCourseId(e.target.value)}>
                <option value="">Select...</option>
                {courses.map(c => <option key={c.id} value={c.id}>{c.code} - {c.title}</option>)}
              </select>
            </label>
            <label>Title<input value={title} onChange={e => setTitle(e.target.value)} placeholder="Quiz 1" /></label>
            <label>Duration (min)<input type="number" min="1" value={duration} onChange={e => setDuration(e.target.value)} /></label>
            <label>Opens At<input type="datetime-local" value={opensAt} onChange={e => setOpensAt(e.target.value)} /></label>
            <label>Closes At<input type="datetime-local" value={closesAt} onChange={e => setClosesAt(e.target.value)} /></label>
          </div>
          <p className="adm-sub">{questions.length} questions | Total marks: {total} (minimum 10 questions)</p>
          {questions.map((q, i) => (
            <div className="adm-q" key={i}>
              <div className="adm-q-head">
                <span>Question {i + 1}</span>
                <div className="adm-actions">
                  <label className="adm-opt" style={{ fontWeight: 400, fontSize: 13 }}>Marks
                    <input className="adm-inline-input" type="number" min="1" value={q.marks} onChange={e => setQ(i, { marks: e.target.value })} />
                  </label>
                  {questions.length > 10 && <button type="button" className="btn btn-danger btn-sm" onClick={() => removeQ(i)}>Remove</button>}
                </div>
              </div>
              <textarea className="adm-input" rows={2} value={q.text} onChange={e => setQ(i, { text: e.target.value })} placeholder="Question text" />
              <div className="adm-opts">
                {q.options.map((o, k) => (
                  <label className="adm-opt" key={k}>
                    <input type="radio" name={`correct-${i}`} checked={Number(q.correctIndex) === k} onChange={() => setQ(i, { correctIndex: k })} aria-label={`Mark option ${k + 1} correct`} />
                    <input type="text" className="adm-input" value={o} onChange={e => setOpt(i, k, e.target.value)} placeholder={`Option ${String.fromCharCode(65 + k)}`} />
                  </label>
                ))}
              </div>
              <div className="adm-sub" style={{ marginTop: 4 }}>Select the radio button next to the correct option.</div>
            </div>
          ))}
          {err && <Alert type="error" message={err} />}
          <div className="adm-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setQuestions(qs => [...qs, blankQ()])}>+ Add Question</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Creating...' : 'Create Exam'}</button>
          </div>
        </form>
      )}
    </div>
  );
}

export function OnlineExamList({ online }) {
  if (!online || online.length === 0) return <Empty text="No online exams yet." />;
  return (
    <div className="table-wrap">
      <table className="table">
        <thead><tr><th>Course</th><th>Title</th><th>Duration</th><th>Marks</th><th>Questions</th><th>Opens</th><th>Closes</th><th>Attempts</th><th>Result</th></tr></thead>
        <tbody>
          {online.map(x => (
            <tr key={x.id}>
              <td>{x.courseCode}</td><td>{x.title}</td><td>{x.durationMinutes} min</td><td>{x.totalMarks}</td><td>{x.questionCount}</td>
              <td>{fmtDateTime(x.opensAt)}</td><td>{fmtDateTime(x.closesAt)}</td><td>{x.attempts ?? 0}</td>
              <td>{x.isResultPublished ? <span className="badge badge-paid">Published</span> : <span className="badge">Hidden</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function DateSheetEntryForm({ onCreated }) {
  const { courses, loading, error, reload } = useCourses();
  const [f, setF] = useState({ courseId: '', type: 'midterm', date: '', startTime: '09:00', durationMinutes: 90, room: '', totalMarks: 50 });
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (k, v) => setF(x => ({ ...x, [k]: v }));

  const submit = async (e) => {
    e.preventDefault(); setErr(''); setMsg('');
    if (!f.courseId) return setErr('Select a course.');
    if (!f.date || !f.startTime) return setErr('Date and start time are required.');
    if (!f.room.trim()) return setErr('Room is required.');
    if (!(Number(f.durationMinutes) > 0) || !(Number(f.totalMarks) > 0)) return setErr('Duration and total marks must be positive.');
    setSaving(true);
    try {
      const d = await apiFetch('/admin/exams', { method: 'POST', body: JSON.stringify({ ...f, room: f.room.trim(), durationMinutes: Number(f.durationMinutes), totalMarks: Number(f.totalMarks) }) });
      setMsg(d?.message || 'Date sheet entry created.');
      onCreated && onCreated();
    } catch (e2) { setErr(e2.message || 'Failed to create entry'); }
    finally { setSaving(false); }
  };

  return (
    <div className="card adm-section">
      <h3>Add Date Sheet Entry</h3>
      <ErrorBox message={error} onRetry={reload} />
      <Alert message={msg} onClose={() => setMsg('')} />
      {err && <Alert type="error" message={err} />}
      {loading ? <Loading text="Loading courses..." /> : (
        <form className="adm-form" onSubmit={submit} noValidate>
          <label>Course
            <select value={f.courseId} onChange={e => set('courseId', e.target.value)}>
              <option value="">Select...</option>
              {courses.map(c => <option key={c.id} value={c.id}>{c.code} - {c.title} (Sem {c.semester})</option>)}
            </select>
          </label>
          <label>Type
            <select value={f.type} onChange={e => set('type', e.target.value)}>
              <option value="midterm">Midterm</option><option value="final">Final</option>
            </select>
          </label>
          <label>Date<input type="date" value={f.date} onChange={e => set('date', e.target.value)} /></label>
          <label>Start Time<input type="time" value={f.startTime} onChange={e => set('startTime', e.target.value)} /></label>
          <label>Duration (min)<input type="number" min="1" value={f.durationMinutes} onChange={e => set('durationMinutes', e.target.value)} /></label>
          <label>Room<input value={f.room} onChange={e => set('room', e.target.value)} placeholder="Room 101" /></label>
          <label>Total Marks<input type="number" min="1" value={f.totalMarks} onChange={e => set('totalMarks', e.target.value)} /></label>
          <div className="adm-actions"><button className="btn btn-primary" type="submit" disabled={saving}>{saving ? 'Adding...' : 'Add Entry'}</button></div>
        </form>
      )}
    </div>
  );
}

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
    <tr>
      <td>{x.courseCode}<div className="adm-sub">{x.title}</div></td>
      <td><select className="adm-input" value={f.type} onChange={e => set('type', e.target.value)}><option value="midterm">midterm</option><option value="final">final</option></select></td>
      <td>{x.semester}</td>
      <td><input className="adm-input" type="date" value={f.date} onChange={e => set('date', e.target.value)} /></td>
      <td><input className="adm-input" type="time" value={f.startTime} onChange={e => set('startTime', e.target.value)} /></td>
      <td><input className="adm-input" type="number" min="1" value={f.durationMinutes} onChange={e => set('durationMinutes', e.target.value)} style={{ width: 80 }} /></td>
      <td><input className="adm-input" value={f.room} onChange={e => set('room', e.target.value)} /></td>
      <td>
        <div className="adm-actions">
          <button className="btn btn-primary btn-sm" disabled={saving} onClick={save}>{saving ? '...' : 'Save'}</button>
          <button className="btn btn-secondary btn-sm" disabled={saving} onClick={onCancel}>Cancel</button>
        </div>
        {err && <div className="adm-clash-msg">{err}</div>}
      </td>
    </tr>
  );
}

export default function AdminExams() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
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
    setPublishing(true); setPubErr(null); setMsg('');
    try {
      const d = await apiFetch('/admin/datesheet/publish', { method: 'PATCH' });
      setMsg(d?.message || 'Date sheet published.');
      await load();
    } catch (e) { setPubErr({ message: e.message || 'Failed to publish', clashes: e.data?.clashes || [] }); }
    finally { setPublishing(false); }
  };

  const ds = data?.dateSheet || [];
  const clashCount = ds.filter(x => x.clashes && x.clashes.length).length;

  return (
    <div className="page">
      <h2>Manage Exams and Date Sheet</h2>
      <p className="muted">Build the date sheet, resolve clashes, publish, and create online MCQ exams.</p>
      <div className="adm-tabs">
        {[['datesheet', 'Date Sheet'], ['add', 'Add Entry'], ['online', 'Online Exams'], ['create', 'Create Online Exam']].map(([k, l]) => (
          <button key={k} type="button" className={`adm-tab ${tab === k ? 'active' : ''}`} onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>
      <Alert message={msg} onClose={() => setMsg('')} />
      <ErrorBox message={error} onRetry={load} />

      {tab === 'datesheet' && (
        <div className="card adm-section">
          <div className="card-header-row">
            <div>
              <h3 style={{ margin: 0 }}>Date Sheet</h3>
              <div className="adm-sub">
                {data?.published ? <span className="badge badge-paid">Published</span> : <span className="badge badge-pending">Draft</span>}
                {clashCount > 0 && <span className="adm-text-bad" style={{ marginLeft: 8 }}>{clashCount} entr{clashCount === 1 ? 'y has' : 'ies have'} clashes</span>}
              </div>
            </div>
            <button className="btn btn-primary" onClick={publish} disabled={publishing || loading || ds.length === 0}>{publishing ? 'Publishing...' : data?.published ? 'Re-publish Date Sheet' : 'Publish Date Sheet'}</button>
          </div>
          {pubErr && (
            <div className="alert alert-error" role="alert">
              <strong>{pubErr.message}</strong>
              <ClashList clashes={pubErr.clashes} />
            </div>
          )}
          {loading && !data ? <Loading text="Loading date sheet..." /> : ds.length === 0 ? <Empty text="No date sheet entries yet. Use 'Add Entry' to create one." /> : (
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Course</th><th>Type</th><th>Sem</th><th>Date</th><th>Start</th><th>Duration</th><th>Room</th><th>Action</th></tr></thead>
                <tbody>
                  {ds.map(x => editId === x.id ? (
                    <EditRow key={x.id} x={x} onCancel={() => setEditId(null)} onDone={m => { setEditId(null); setMsg(m); load(); }} />
                  ) : (
                    <tr key={x.id} className={x.clashes && x.clashes.length ? 'adm-clash-row' : ''}>
                      <td><strong>{x.courseCode}</strong><div className="adm-sub">{x.title}</div>
                        {x.isRevised && <span className="badge badge-warn">Revised</span>}
                        {(x.clashes || []).map((c, i) => <div key={i} className="adm-clash-msg">{c.type}: {clashText(c)}</div>)}
                      </td>
                      <td>{x.type}</td><td>{x.semester}</td><td>{fmtDate(x.date)}</td><td>{x.startTime}</td><td>{x.durationMinutes} min</td><td>{x.room}</td>
                      <td><button className="btn btn-secondary btn-sm" onClick={() => setEditId(x.id)}>Edit</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'add' && <DateSheetEntryForm onCreated={load} />}

      {tab === 'online' && (
        <div className="card adm-section">
          <h3>Online Exams</h3>
          {loading && !data ? <Loading /> : <OnlineExamList online={data?.online} />}
        </div>
      )}

      {tab === 'create' && <OnlineExamCreator onCreated={load} />}
    </div>
  );
}
