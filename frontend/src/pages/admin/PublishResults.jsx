import { useEffect, useState } from 'react';
import { apiFetch } from '../../api';
import { Loading, ErrorBox, Empty, Alert, downloadCsv } from './adminUi';
import '../../admin.css';

export function useExamOptions() {
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = async () => {
    setLoading(true); setError('');
    try {
      const d = await apiFetch('/admin/exams');
      const list = [
        ...(d.online || []).map(x => ({ id: x.id, label: `${x.courseCode} - ${x.title} (Online)`, published: x.isResultPublished })),
        ...(d.dateSheet || []).map(x => ({ id: x.id, label: `${x.courseCode} - ${x.title || ''} (${x.type})`, published: undefined })),
      ];
      setExams(list);
    } catch (e) { setError(e.message || 'Failed to load exams'); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);
  return { exams, loading, error, reload: load };
}

export function MarksEntryForm({ examId, onSaved }) {
  const [roll, setRoll] = useState('');
  const [marks, setMarks] = useState('');
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [saving, setSaving] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setErr(''); setMsg('');
    if (!examId) return setErr('Select an exam first.');
    if (!roll.trim()) return setErr('Roll number is required.');
    if (marks === '' || isNaN(Number(marks)) || Number(marks) < 0) return setErr('Enter valid marks (0 or more).');
    setSaving(true);
    try {
      const d = await apiFetch('/admin/results/marks', { method: 'PUT', body: JSON.stringify({ examId, rollNumber: roll.trim().toUpperCase(), marks: Number(marks) }) });
      setMsg(d?.message || 'Marks saved.');
      setRoll(''); setMarks('');
      onSaved && onSaved();
    } catch (e2) { setErr(e2.message || 'Failed to save marks'); }
    finally { setSaving(false); }
  };
  return (
    <div className="card adm-section">
      <h3>Enter / Correct Marks</h3>
      <Alert message={msg} onClose={() => setMsg('')} />
      {err && <Alert type="error" message={err} />}
      <form className="adm-form" onSubmit={submit} noValidate>
        <label>Roll Number<input value={roll} onChange={e => setRoll(e.target.value)} placeholder="FA24-BCS-001" /></label>
        <label>Marks<input type="number" min="0" step="0.5" value={marks} onChange={e => setMarks(e.target.value)} /></label>
        <div className="adm-actions"><button className="btn btn-primary" type="submit" disabled={saving || !examId}>{saving ? 'Saving...' : 'Save Marks'}</button></div>
      </form>
    </div>
  );
}

export function ResultsPanel({ canPublish = true }) {
  const { exams, loading: eLoading, error: eErr, reload } = useExamOptions();
  const [examId, setExamId] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [dl, setDl] = useState(false);

  const load = async (id = examId) => {
    if (!id) { setData(null); return; }
    setLoading(true); setError('');
    try { setData(await apiFetch(`/admin/results?examId=${encodeURIComponent(id)}`)); }
    catch (e) { setError(e.message || 'Failed to load results'); setData(null); }
    finally { setLoading(false); }
  };

  const toggle = async () => {
    const publish = !data?.exam?.isResultPublished;
    setBusy(true); setError(''); setMsg('');
    try {
      const d = await apiFetch('/admin/results/publish', { method: 'PATCH', body: JSON.stringify({ examId, publish }) });
      setMsg(d?.message || (publish ? 'Results published to students.' : 'Results hidden from students.'));
      await load();
    } catch (e) { setError(e.message || 'Failed to update'); }
    finally { setBusy(false); }
  };

  const csv = async () => {
    setDl(true); setError('');
    try { await downloadCsv(`/admin/results?examId=${encodeURIComponent(examId)}&format=csv`, `results-${data?.exam?.courseCode || examId}.csv`); }
    catch (e) { setError(e.message); }
    finally { setDl(false); }
  };

  const s = data?.summary;
  const pub = data?.exam?.isResultPublished;
  return (
    <>
      <div className="card adm-section">
        <h3>Select Exam</h3>
        <ErrorBox message={eErr} onRetry={reload} />
        {eLoading ? <Loading text="Loading exams..." /> : exams.length === 0 ? <Empty text="No exams found." /> : (
          <div className="filters-row">
            <label className="filter-item" style={{ flex: 1 }}>
              <span>Exam</span>
              <select value={examId} onChange={e => { setExamId(e.target.value); setMsg(''); load(e.target.value); }}>
                <option value="">Select an exam...</option>
                {exams.map(x => <option key={x.id} value={x.id}>{x.label}</option>)}
              </select>
            </label>
            {examId && data && (
              <div className="adm-actions">
                {canPublish && <button className={`btn ${pub ? 'btn-danger' : 'btn-primary'}`} onClick={toggle} disabled={busy}>{busy ? 'Saving...' : pub ? 'Hide Results' : 'Publish Results'}</button>}
                <button className="btn btn-secondary" onClick={csv} disabled={dl}>{dl ? 'Downloading...' : 'Download CSV'}</button>
              </div>
            )}
          </div>
        )}
      </div>

      <Alert message={msg} onClose={() => setMsg('')} />
      <ErrorBox message={error} onRetry={examId ? () => load() : null} />

      {examId && (
        <div className="card adm-section">
          {loading ? <Loading text="Loading results..." /> : data && (
            <>
              <div className="card-header-row">
                <h3 style={{ margin: 0 }}>{data.exam?.courseCode} - {data.exam?.title}</h3>
                {pub ? <span className="badge badge-paid">Visible to students</span> : <span className="badge badge-pending">Hidden</span>}
              </div>
              {s && (
                <div className="adm-stats">
                  <div className="adm-stat"><div className="lbl">Students</div><div className="val">{s.count ?? 0}</div></div>
                  <div className="adm-stat"><div className="lbl">Average</div><div className="val">{s.average != null ? Number(s.average).toFixed(1) : '-'}</div></div>
                  <div className="adm-stat good"><div className="lbl">Highest</div><div className="val">{s.highest ?? '-'}</div></div>
                  <div className="adm-stat bad"><div className="lbl">Lowest</div><div className="val">{s.lowest ?? '-'}</div></div>
                  <div className="adm-stat"><div className="lbl">Total Marks</div><div className="val">{s.totalMarks ?? '-'}</div></div>
                </div>
              )}
              {(data.results || []).length === 0 ? <Empty text="No results yet for this exam." /> : (
                <div className="table-wrap">
                  <table className="table adm-table-sm">
                    <thead><tr><th>Roll No</th><th>Name</th><th>Marks</th><th>%</th><th>Grade</th></tr></thead>
                    <tbody>
                      {data.results.map(r => (
                        <tr key={r.id || r.rollNumber}>
                          <td>{r.rollNumber}</td><td>{r.name}</td><td>{r.marks} / {r.totalMarks}</td>
                          <td>{r.percentage != null ? `${Number(r.percentage).toFixed(1)}%` : '-'}</td>
                          <td><strong className={r.grade === 'F' ? 'adm-text-bad' : ''}>{r.grade}</strong></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </div>
      )}

      <MarksEntryForm examId={examId} onSaved={() => load()} />
    </>
  );
}

export default function AdminPublishResults() {
  return (
    <div className="page">
      <h2>Publish Results</h2>
      <p className="muted">Review results, enter or correct marks, publish or hide, and export CSV.</p>
      <ResultsPanel canPublish />
    </div>
  );
}
