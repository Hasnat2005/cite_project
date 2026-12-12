import { useEffect, useState } from 'react';
import { CheckCircle2, FileQuestion, Plus, Users } from 'lucide-react';
import { apiFetch } from '../../api';
import { Button, Card, ErrorBox, PageHeader, Skeleton, StatCard, Tabs, TableSkeleton } from '../admin/adminUi';
import { OnlineExamCreator, OnlineExamList } from '../admin/Exams';
import { ResultsPanel } from '../admin/PublishResults';
import '../../admin.css';

const TABS = [
  { value: 'exams', label: 'My online exams' },
  { value: 'create', label: 'Create online exam' },
  { value: 'results', label: 'Results and marks' },
];

export default function TeacherDashboard() {
  const [tab, setTab] = useState('exams');
  const [online, setOnline] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true); setError('');
    try { const d = await apiFetch('/admin/exams'); setOnline(d.online || []); }
    catch (e) { setError(e.message || 'Failed to load exams'); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const list = online || [];
  const attempts = list.reduce((n, x) => n + (x.attempts || 0), 0);
  const published = list.filter(x => x.isResultPublished).length;

  return (
    <div className="page">
      <PageHeader title="Teacher dashboard" description="Create online MCQ exams, review results and enter or correct marks."
        actions={tab !== 'create' && <Button icon={Plus} onClick={() => setTab('create')}>Create online exam</Button>} />

      {loading && !online ? (
        <div className="stats">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} h={82} />)}</div>
      ) : online && (
        <div className="stats">
          <StatCard icon={FileQuestion} label="Online exams" value={list.length} />
          <StatCard icon={Users} label="Attempts" value={attempts} />
          <StatCard icon={CheckCircle2} label="Results published" value={`${published} of ${list.length}`} />
        </div>
      )}

      <Tabs label="Teacher sections" tabs={TABS} value={tab} onChange={setTab} />
      {tab === 'exams' && (
        <Card title="Online exams">
          <ErrorBox message={error} onRetry={load} />
          {loading && !online ? <TableSkeleton rows={5} /> : online && <OnlineExamList online={online} />}
        </Card>
      )}
      {tab === 'create' && <OnlineExamCreator onCreated={() => { load(); setTab('exams'); }} />}
      {tab === 'results' && <ResultsPanel canPublish={false} />}
    </div>
  );
}
