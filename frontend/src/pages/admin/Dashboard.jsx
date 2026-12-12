import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, BookOpen, CalendarCheck, ChevronRight, Receipt, RefreshCw, Search, UserX, Users, XCircle, CheckCircle2, Clock } from 'lucide-react';
import { apiFetch } from '../../api';
import {
  Badge, Button, Card, DataTable, ErrorBox, Field, Input, PageHeader, Pagination, SeatMeter, Select, Skeleton, StatCard,
  TableSkeleton, SEMESTERS, EmptyState,
} from './adminUi';
import '../../admin.css';

const feeTone = { paid: 'success', unpaid: 'warn', generated: 'warn', rejected: 'danger' };
const feeLabel = { paid: 'Paid', unpaid: 'Unpaid', generated: 'Unpaid', rejected: 'Rejected', none: 'No challan' };
function FeeBadge({ s }) {
  return <Badge tone={feeTone[s] || 'neutral'}>{feeLabel[s || 'none'] || s}</Badge>;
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

  const columns = [
    { key: 'name', label: 'Name', sort: true, render: s => <strong>{s.name}</strong> },
    { key: 'rollNumber', label: 'Roll no', sort: true, render: s => <span className="num">{s.rollNumber}</span> },
    { key: 'email', label: 'Email', render: s => <span style={{ overflowWrap: 'anywhere' }}>{s.email}</span> },
    { key: 'semester', label: 'Semester', sort: true, align: 'right', render: s => <span className="num">{s.semester}</span> },
    { key: 'department', label: 'Department', sort: true },
    { key: 'registeredCredits', label: 'Credits', sort: r => r.registeredCredits ?? 0, align: 'right', render: s => <span className="num">{s.registeredCredits ?? 0}</span> },
    { key: 'feeStatus', label: 'Fee', sort: true, render: s => <FeeBadge s={s.feeStatus} /> },
    { key: 'feeDefaulter', label: 'Defaulter', sort: r => (r.feeDefaulter ? 1 : 0), render: s => s.feeDefaulter ? <Badge tone="danger">Defaulter</Badge> : <span className="muted">No</span> },
  ];

  return (
    <Card title="Find a student">
      <div className="adm-toolbar">
        <form className="adm-grow" onSubmit={e => { e.preventDefault(); setSearch(input.trim()); }}>
          <Field label="Name, roll no or email">{id => (
            <div className="adm-search">
              <Input id={id} type="search" value={input} onChange={e => setInput(e.target.value)} placeholder="e.g. FA24-BCS-001" />
              <Button type="submit" icon={Search}>Search</Button>
              {(input || search) && <Button type="button" variant="ghost" onClick={() => { setInput(''); setSearch(''); }}>Clear</Button>}
            </div>
          )}</Field>
        </form>
        <Field label="Semester">{id => (
          <Select id={id} value={semester} onChange={e => setSemester(e.target.value)}>
            <option value="">All semesters</option>
            {SEMESTERS.map(s => <option key={s} value={s}>Semester {s}</option>)}
          </Select>
        )}</Field>
      </div>
      <ErrorBox message={error} onRetry={() => load(data.page)} />
      {loading ? <TableSkeleton rows={6} /> : !error && (
        <DataTable columns={columns} rows={data.students}
          empty={search || semester ? 'No students match these filters' : 'No students yet'} />
      )}
      <Pagination page={data.page} pages={data.pages} total={data.total} onPage={load} disabled={loading} />
    </Card>
  );
}

function AttnItem({ to, icon: I, tone, title, text, meter }) {
  return (
    <li>
      <Link className="adm-attn-link" to={to}>
        <span className={`adm-attn-icon tone-${tone}`}><I aria-hidden /></span>
        <span className="adm-attn-main"><strong>{title}</strong>{text && <span className="adm-sub">{text}</span>}</span>
        {meter && <span className="adm-attn-meter">{meter}</span>}
        <ChevronRight className="adm-attn-chev" aria-hidden />
      </Link>
    </li>
  );
}

function NeedsAttention({ stats }) {
  const c = stats.challans || {};
  const items = [];
  (stats.nearlyFull || []).forEach(n => items.push(
    <AttnItem key={`c-${n.id}`} to="/admin/courses" icon={n.seatsLeft <= 0 ? XCircle : AlertTriangle} tone={n.seatsLeft <= 0 ? 'danger' : 'warning'}
      title={`${n.code} ${n.title}`} text={n.seatsLeft <= 0 ? 'Full. Add seats to admit more students.' : 'Nearly full'}
      meter={<SeatMeter total={n.totalSeats} enrolled={n.totalSeats - n.seatsLeft} compact />} />
  ));
  if (c.unpaid > 0) items.push(<AttnItem key="unpaid" to="/admin/challans" icon={Clock} tone="warning"
    title={<span className="num">{c.unpaid} unpaid challan{c.unpaid === 1 ? '' : 's'}</span>} text="Generated but not paid yet" />);
  if (c.rejected > 0) items.push(<AttnItem key="rejected" to="/admin/challans" icon={XCircle} tone="danger"
    title={<span className="num">{c.rejected} rejected challan{c.rejected === 1 ? '' : 's'}</span>} text="Review them on the challans page" />);
  if (stats.defaulters > 0) items.push(<AttnItem key="def" to="/admin/challans" icon={UserX} tone="danger"
    title={<span className="num">{stats.defaulters} fee defaulter{stats.defaulters === 1 ? '' : 's'}</span>} text="Students currently flagged as fee defaulters" />);

  return (
    <Card title="Needs attention">
      {items.length === 0
        ? <EmptyState icon={CheckCircle2} title="All clear" text="No full courses, unpaid challans or defaulters right now." />
        : <ul className="adm-attn">{items}</ul>}
    </Card>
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
      <PageHeader title="Admin dashboard" description="Students, fees, registrations and seats at a glance."
        actions={<Button variant="secondary" icon={RefreshCw} loading={loading} onClick={load}>{loading ? 'Refreshing' : 'Refresh'}</Button>} />
      <ErrorBox message={error} onRetry={load} />
      {loading && !stats ? (
        <>
          <div className="stats">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} h={82} />)}</div>
          <Card title="Needs attention"><TableSkeleton rows={3} /></Card>
        </>
      ) : stats && (
        <>
          <div className="stats">
            <StatCard icon={Users} label="Students" value={(stats.totalStudents ?? 0).toLocaleString()} />
            <StatCard icon={BookOpen} label="Courses" value={stats.totalCourses ?? 0} />
            <StatCard icon={CalendarCheck} label="Registrations today" value={stats.registrationsToday ?? 0} />
            <StatCard icon={Receipt} label="Challans paid" value={c.paid ?? 0} tone="success" />
            <StatCard icon={Clock} label="Challans unpaid" value={c.unpaid ?? 0} tone={c.unpaid ? 'warning' : undefined} />
            <StatCard icon={UserX} label="Fee defaulters" value={stats.defaulters ?? 0} tone={stats.defaulters ? 'danger' : undefined} />
          </div>
          <NeedsAttention stats={stats} />
        </>
      )}
      <StudentSearch />
    </div>
  );
}
