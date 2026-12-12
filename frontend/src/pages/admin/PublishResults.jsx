import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, BarChart3, Download, Eye, EyeOff, FileQuestion, Save, Sigma, Users } from 'lucide-react';
import { apiFetch } from '../../api';
import {
  Alert, Badge, Button, Card, DataTable, Dialog, ErrorBox, Field, Input, Select, Skeleton, StatCard, TableSkeleton,
  EmptyState, PageHeader, downloadCsv, useToast,
} from './adminUi';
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
  const toast = useToast();
  const [roll, setRoll] = useState('');
  const [marks, setMarks] = useState('');
  const [err, setErr] = useState('');
  const [saving, setSaving] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setErr('');
    if (!examId) return setErr('Select an exam first.');
    if (!roll.trim()) return setErr('Roll number is required.');
    if (marks === '' || isNaN(Number(marks)) || Number(marks) < 0) return setErr('Enter valid marks (0 or more).');
    setSaving(true);
    try {
      const r = roll.trim().toUpperCase();
      const d = await apiFetch('/admin/results/marks', { method: 'PUT', body: JSON.stringify({ examId, rollNumber: r, marks: Number(marks) }) });
      toast(d?.message || `Marks saved for ${r}.`);
      setRoll(''); setMarks('');
      onSaved && onSaved();
    } catch (e2) { setErr(e2.message || 'Failed to save marks'); }
    finally { setSaving(false); }
  };
  return (
    <Card title="Enter or correct marks">
      {!examId && <p className="muted small">Choose an exam above to enter marks.</p>}
      <form className="adm-form" onSubmit={submit} noValidate>
        <Field label="Roll number">{id => <Input id={id} value={roll} onChange={e => setRoll(e.target.value)} placeholder="FA24-BCS-001" disabled={!examId} />}</Field>
        <Field label="Marks" hint="Halves allowed, e.g. 42.5">{id => <Input id={id} className="num" type="number" min="0" step="0.5" value={marks} onChange={e => setMarks(e.target.value)} disabled={!examId} />}</Field>
        {err && <div className="full"><Alert type="error" message={err} onClose={() => setErr('')} /></div>}
        <div className="full adm-actions">
          <Button type="submit" icon={Save} loading={saving} disabled={!examId} disabledReason="Choose an exam first">Save marks</Button>
        </div>
      </form>
    </Card>
  );
}

export function ResultsPanel({ canPublish = true }) {
  const toast = useToast();
  const { exams, loading: eLoading, error: eErr, reload } = useExamOptions();
  const [examId, setExamId] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [actErr, setActErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [dl, setDl] = useState(false);
  const [confirm, setConfirm] = useState(false);

  const load = async (id = examId) => {
    if (!id) { setData(null); return; }
    setLoading(true); setError('');
    try { setData(await apiFetch(`/admin/results?examId=${encodeURIComponent(id)}`)); }
    catch (e) { setError(e.message || 'Failed to load results'); setData(null); }
    finally { setLoading(false); }
  };

  const toggle = async () => {
    const publish = !data?.exam?.isResultPublished;
    setBusy(true); setActErr('');
    try {
      const d = await apiFetch('/admin/results/publish', { method: 'PATCH', body: JSON.stringify({ examId, publish }) });
      toast(d?.message || (publish ? 'Results published to students.' : 'Results hidden from students.'));
      setConfirm(false);
      await load();
    } catch (e) { setActErr(e.message || 'Failed to update'); }
    finally { setBusy(false); }
  };

  const csv = async () => {
    setDl(true); setActErr('');
    try {
      const name = `results-${data?.exam?.courseCode || examId}.csv`;
      await downloadCsv(`/admin/results?examId=${encodeURIComponent(examId)}&format=csv`, name);
      toast(`Downloaded ${name}`);
    }
    catch (e) { setActErr(e.message); }
    finally { setDl(false); }
  };

  const s = data?.summary;
  const pub = data?.exam?.isResultPublished;
  const fmt1 = v => (v != null ? Number(v).toFixed(1) : '–');
  const outOf = s?.totalMarks != null ? `out of ${s.totalMarks}` : undefined;

  const columns = [
    { key: 'rollNumber', label: 'Roll no', sort: true, render: r => <span className="num">{r.rollNumber}</span> },
    { key: 'name', label: 'Name', sort: true },
    { key: 'marks', label: 'Marks', sort: r => Number(r.marks), align: 'right', render: r => <span className="num">{r.marks} / {r.totalMarks}</span> },
    { key: 'percentage', label: 'Percent', sort: r => Number(r.percentage ?? -1), align: 'right', render: r => <span className="num">{r.percentage != null ? `${Number(r.percentage).toFixed(1)}%` : '–'}</span> },
    { key: 'grade', label: 'Grade', sort: true, render: r => r.grade === 'F' ? <Badge tone="danger">F</Badge> : <strong>{r.grade}</strong> },
  ];

  return (
    <>
      <Card title="Exam">
        <ErrorBox message={eErr} onRetry={reload} />
        {eLoading ? <Skeleton h={40} /> : !eErr && (exams.length === 0
          ? <EmptyState icon={FileQuestion} title="No exams yet" text="Results appear once an online exam or date sheet entry exists." />
          : (
            <div className="adm-toolbar" style={{ marginBottom: 0 }}>
              <Field label="Choose an exam">{id => (
                <Select id={id} value={examId} onChange={e => { setExamId(e.target.value); setActErr(''); load(e.target.value); }}>
                  <option value="">Choose an exam…</option>
                  {exams.map(x => <option key={x.id} value={x.id}>{x.label}</option>)}
                </Select>
              )}</Field>
              {examId && data && (
                <div className="adm-actions">
                  {canPublish && (pub
                    ? <Button variant="secondary" icon={EyeOff} onClick={() => setConfirm(true)} disabled={busy}>Hide results</Button>
                    : <Button icon={Eye} onClick={() => setConfirm(true)} disabled={busy}>Publish results</Button>)}
                  <Button variant="secondary" icon={Download} loading={dl} onClick={csv}>Export CSV</Button>
                </div>
              )}
            </div>
          ))}
      </Card>

      <Alert type="error" message={actErr} onClose={() => setActErr('')} />
      <ErrorBox message={error} onRetry={examId ? () => load() : null} />

      {examId && (loading ? (
        <>
          <div className="stats">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} h={82} />)}</div>
          <Card><TableSkeleton rows={6} /></Card>
        </>
      ) : data && (
        <>
          {s && (
            <div className="stats">
              <StatCard icon={Users} label="Students" value={s.count ?? 0} />
              <StatCard icon={Sigma} label="Average" value={fmt1(s.average)} hint={outOf} />
              <StatCard icon={ArrowUp} label="Highest" value={s.highest ?? '–'} tone="success" hint={outOf} />
              <StatCard icon={ArrowDown} label="Lowest" value={s.lowest ?? '–'} tone="danger" hint={outOf} />
            </div>
          )}
          <Card title={`${data.exam?.courseCode || ''} ${data.exam?.title || ''}`.trim() || 'Results'}
            actions={pub ? <Badge tone="success">Visible to students</Badge> : <Badge tone="warn">Hidden from students</Badge>}>
            {(data.results || []).length === 0
              ? <EmptyState icon={BarChart3} title="No results yet for this exam" text="Enter marks below or wait for students to submit." />
              : <DataTable columns={columns} rows={data.results} rowKey={r => r.id || r.rollNumber} />}
          </Card>
        </>
      ))}

      <MarksEntryForm examId={examId} onSaved={() => load()} />

      <Dialog open={confirm} onClose={() => !busy && setConfirm(false)} title={pub ? 'Hide these results from students?' : 'Publish these results to students?'}
        actions={<>
          <Button variant="secondary" disabled={busy} onClick={() => setConfirm(false)}>Cancel</Button>
          <Button variant={pub ? 'danger' : 'primary'} icon={pub ? EyeOff : Eye} loading={busy} onClick={toggle}>{pub ? 'Hide results' : 'Publish results'}</Button>
        </>}>
        <p className="muted">
          {pub
            ? `Students will no longer see their marks for ${data?.exam?.courseCode || 'this exam'}. You can publish again at any time.`
            : <>Students will see their marks and grade for {data?.exam?.courseCode || 'this exam'}. <span className="num">{s?.count ?? 0}</span> results will become visible.</>}
        </p>
      </Dialog>
    </>
  );
}

export default function AdminPublishResults() {
  return (
    <div className="page">
      <PageHeader title="Publish results" description="Review results, enter or correct marks, publish or hide them, and export CSV." />
      <ResultsPanel canPublish />
    </div>
  );
}
