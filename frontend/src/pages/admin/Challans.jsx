import { useEffect, useState } from 'react';
import { Ban, Receipt, Search } from 'lucide-react';
import { apiFetch } from '../../api';
import {
  Badge, Button, Card, DataTable, Dialog, ErrorBox, Field, Input, PageHeader, Pagination, Tabs, TableSkeleton,
  EmptyState, fmtDateTime, money, useToast,
} from './adminUi';
import '../../admin.css';

const statusTone = { paid: 'success', generated: 'warn', rejected: 'danger' };
const statusLabel = { paid: 'Paid', generated: 'Unpaid', rejected: 'Rejected' };
function StatusBadge({ status }) {
  return <Badge tone={statusTone[status] || 'neutral'}>{statusLabel[status] || status}</Badge>;
}

const TABS = [
  { value: '', label: 'All' },
  { value: 'generated', label: 'Unpaid' },
  { value: 'paid', label: 'Paid' },
  { value: 'rejected', label: 'Rejected' },
];

export default function AdminChallans() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0, limit: 10 });
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [rejectErr, setRejectErr] = useState('');
  const [rejectingId, setRejectingId] = useState(null);
  const [confirm, setConfirm] = useState(null);

  const load = async (page = 1) => {
    setLoading(true); setError('');
    try {
      const params = new URLSearchParams();
      params.set('page', String(page));
      params.set('limit', '10');
      if (status) params.set('status', status);
      if (q) params.set('q', q);
      const data = await apiFetch(`/admin/challans?${params.toString()}`);
      setItems(data.challans || []);
      setPagination(data.pagination || { page: 1, totalPages: 1, total: 0, limit: 10 });
    } catch (e) {
      setError(e.message || 'Failed to load challans');
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(1); }, [status, q]);

  const onSearch = (e) => {
    e.preventDefault();
    setQ(searchInput.trim());
  };

  const doReject = async (id) => {
    setRejectingId(id); setRejectErr('');
    try {
      const data = await apiFetch(`/admin/challans/${id}/reject`, { method: 'PATCH' });
      toast(data.message || 'Challan rejected.');
      setConfirm(null);
      await load(pagination.page);
    } catch (e) {
      setRejectErr(e.message || 'Failed to reject challan');
    } finally {
      setRejectingId(null);
    }
  };

  const columns = [
    { key: 'challanNumber', label: 'Challan no', sort: true, render: c => <span className="mono num">{c.challanNumber}</span> },
    { key: 'student', label: 'Student', sort: c => c.student?.name || '', render: c => c.student?.name || '–' },
    { key: 'roll', label: 'Roll no', sort: c => c.student?.rollNumber || '', render: c => <span className="num">{c.student?.rollNumber || '–'}</span> },
    { key: 'term', label: 'Term', sort: true },
    { key: 'amount', label: 'Amount', sort: c => Number(c.amount), align: 'right', render: c => <span className="num">{money(c.amount)}</span> },
    { key: 'status', label: 'Status', sort: true, render: c => <StatusBadge status={c.status} /> },
    { key: 'paidAt', label: 'Paid at', sort: c => c.paidAt || '', render: c => <span className="num">{c.paidAt ? fmtDateTime(c.paidAt) : '–'}</span> },
    {
      key: 'action', label: 'Action', render: c => c.status !== 'rejected'
        ? <Button variant="danger" size="sm" icon={Ban} onClick={() => { setRejectErr(''); setConfirm(c); }}>Reject</Button>
        : <span className="muted">No action</span>,
    },
  ];

  const filtered = status || q;

  return (
    <div className="page">
      <PageHeader title="Challans" description="Find fee challans by status, challan number or roll number, and reject invalid ones." />

      <Card>
        <Tabs label="Challan status" tabs={TABS} value={status} onChange={setStatus} />
        <form className="adm-toolbar" onSubmit={onSearch}>
          <div className="adm-grow">
            <Field label="Search by challan no or roll no">{id => (
              <div className="adm-search">
                <Input id={id} type="search" value={searchInput} onChange={e => setSearchInput(e.target.value)} placeholder="CH-2027S-… or FA24-…" />
                <Button type="submit" icon={Search}>Search</Button>
                {(searchInput || q) && <Button type="button" variant="ghost" onClick={() => { setSearchInput(''); setQ(''); }}>Clear</Button>}
              </div>
            )}</Field>
          </div>
        </form>

        <ErrorBox message={error} onRetry={() => load(pagination.page)} />
        {loading ? <TableSkeleton rows={6} /> : !error && (items.length === 0
          ? <EmptyState icon={Receipt} title={filtered ? 'No challans match these filters' : 'No challans yet'} text={filtered ? 'Try another status or search term.' : 'Challans appear here once students generate them.'} />
          : <DataTable columns={columns} rows={items} />)}
        <Pagination page={pagination.page} pages={pagination.totalPages} total={pagination.total} onPage={load} disabled={loading} />
      </Card>

      <Dialog open={!!confirm} onClose={() => !rejectingId && setConfirm(null)} title="Reject this challan?"
        actions={<>
          <Button variant="secondary" onClick={() => setConfirm(null)} disabled={!!rejectingId}>Keep challan</Button>
          <Button variant="danger" icon={Ban} loading={rejectingId === confirm?.id} onClick={() => doReject(confirm.id)}>Reject challan</Button>
        </>}>
        {confirm && (
          <>
            <p>
              <span className="mono num">{confirm.challanNumber}</span> for {confirm.student?.name || 'this student'}
              {confirm.student?.rollNumber ? <> (<span className="num">{confirm.student.rollNumber}</span>)</> : null}, <span className="num">{money(confirm.amount)}</span>.
            </p>
            <p className="muted small">A rejected challan can't be paid, and there is no undo on this page.{confirm.status === 'paid' ? ' This challan is currently marked paid.' : ''}</p>
            {rejectErr && <ErrorBox message={rejectErr} />}
          </>
        )}
      </Dialog>
    </div>
  );
}
