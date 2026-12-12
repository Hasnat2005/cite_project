import { useEffect, useState } from 'react';
import { apiFetch } from '../../api';
import { Loading, ErrorBox, Empty, Pagination } from './adminUi';
import '../../admin.css';

function Stat({ label, value, tone }) {
  return <div className={`adm-stat ${tone || ''}`}><div className="lbl">{label}</div><div className="val">{value ?? 0}</div></div>;
}

function feeBadge(s) {
  const map = { paid: 'badge-paid', unpaid: 'badge-pending', generated: 'badge-pending', rejected: 'badge-rejected', none: '' };
  return <span className={`badge ${map[s] || ''}`}>{s || 'none'}</span>;
}

function StudentSearch() {
  const [input, setInput] = useState('');
  const [search, setSearch] = useState('');
  const [semester, setSemester] = useState('');
  const [data, setData] = useState({ students: [], page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async (page = 1) => {
    setLoading(true); setError('');
    try {
      const p = new URLSearchParams({ page: String(page), limit: '10' });
      if (search) p.set('search', search);
      if (semester) p.set('semester', semester);
      const d = await apiFetch(`/admin/students?${p}`);
      setData({ students: d.students || [], page: d.page || page, pages: d.pages || 1, total: d.total || 0 });
    } catch (e) { setError(e.message || 'Failed to load students'); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(1); }, [search, semester]);

  return (
    <div className="card adm-section">
      <h3>Student Search</h3>
      <div className="filters-row" style={{ marginBottom: 12 }}>
        <form className="filter-item filter-search" onSubmit={e => { e.preventDefault(); setSearch(input.trim()); }}>
          <span>Name / roll no / email</span>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <input value={input} onChange={e => setInput(e.target.value)} placeholder="e.g. FA24-BCS-001" />
            <button className="btn btn-primary" type="submit">Search</button>
            <button className="btn btn-secondary" type="button" onClick={() => { setInput(''); setSearch(''); }}>Clear</button>
          </div>
        </form>
        <label className="filter-item">
          <span>Semester</span>
          <select value={semester} onChange={e => setSemester(e.target.value)}>
            <option value="">All</option>
            {[1, 2, 3, 4, 5, 6, 7, 8].map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
      </div>
      <ErrorBox message={error} onRetry={() => load(data.page)} />
      {loading ? <Loading text="Loading students..." /> : data.students.length === 0 ? <Empty text="No students match your search." /> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Name</th><th>Roll No</th><th>Email</th><th>Sem</th><th>Dept</th><th>Credits</th><th>Fee</th><th>Defaulter</th></tr></thead>
            <tbody>
              {data.students.map(s => (
                <tr key={s.id}>
                  <td>{s.name}</td><td>{s.rollNumber}</td><td style={{ wordBreak: 'break-all' }}>{s.email}</td>
                  <td>{s.semester}</td><td>{s.department}</td><td>{s.registeredCredits ?? 0}</td>
                  <td>{feeBadge(s.feeStatus)}</td>
                  <td>{s.feeDefaulter ? <span className="badge badge-rejected">Yes</span> : <span className="muted">No</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination page={data.page} pages={data.pages} total={data.total} onPage={load} disabled={loading} />
    </div>
  );
}

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true); setError('');
    try { setStats(await apiFetch('/admin/stats')); }
    catch (e) { setError(e.message || 'Failed to load stats'); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const c = stats?.challans || {};
  return (
    <div className="page">
      <div className="page-header-row">
        <div><h2>Admin Dashboard</h2><p className="muted">Overview of students, fees, registrations and seats.</p></div>
        <button className="btn btn-secondary" onClick={load} disabled={loading}>{loading ? 'Refreshing...' : 'Refresh'}</button>
      </div>
      <ErrorBox message={error} onRetry={load} />
      {loading && !stats ? <Loading text="Loading stats..." /> : stats && (
        <>
          <div className="adm-stats">
            <Stat label="Total Students" value={stats.totalStudents} />
            <Stat label="Total Courses" value={stats.totalCourses} />
            <Stat label="Challans Paid" value={c.paid} tone="good" />
            <Stat label="Challans Unpaid" value={c.unpaid} tone="warn" />
            <Stat label="Challans Rejected" value={c.rejected} tone="bad" />
            <Stat label="Fee Defaulters" value={stats.defaulters} tone="bad" />
            <Stat label="Registrations Today" value={stats.registrationsToday} />
          </div>
          <div className="card adm-section">
            <h3>Nearly Full Courses</h3>
            {(stats.nearlyFull || []).length === 0 ? <Empty text="No courses are nearly full." /> : (
              <ul className="adm-list">
                {stats.nearlyFull.map(n => (
                  <li key={n.id}>
                    <span><strong>{n.code}</strong> {n.title}</span>
                    <span className={n.seatsLeft <= 0 ? 'adm-text-bad' : 'badge badge-warn'}>
                      {n.seatsLeft <= 0 ? 'FULL' : `${n.seatsLeft} of ${n.totalSeats} seats left`}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
      <StudentSearch />
    </div>
  );
}
