import { useEffect, useState } from 'react';
import { apiFetch } from '../../api';
import { Loading, ErrorBox } from '../admin/adminUi';
import { OnlineExamCreator, OnlineExamList } from '../admin/Exams';
import { ResultsPanel } from '../admin/PublishResults';
import '../../admin.css';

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

  return (
    <div className="page">
      <h2>Teacher Dashboard</h2>
      <p className="muted">Create online MCQ exams, view results and enter or correct marks.</p>
      <div className="adm-tabs">
        {[['exams', 'My Online Exams'], ['create', 'Create Online Exam'], ['results', 'Results and Marks']].map(([k, l]) => (
          <button key={k} type="button" className={`adm-tab ${tab === k ? 'active' : ''}`} onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>
      {tab === 'exams' && (
        <div className="card adm-section">
          <h3>Online Exams</h3>
          <ErrorBox message={error} onRetry={load} />
          {loading ? <Loading text="Loading exams..." /> : online && <OnlineExamList online={online} />}
        </div>
      )}
      {tab === 'create' && <OnlineExamCreator onCreated={load} />}
      {tab === 'results' && <ResultsPanel canPublish={false} />}
    </div>
  );
}
