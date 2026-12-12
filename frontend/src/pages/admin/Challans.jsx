import { useEffect, useState } from 'react';
import { apiFetch } from '../../api';

function StatusBadge({ status }) {
  const map = { paid: 'badge-paid', generated: 'badge-pending', rejected: 'badge-rejected' };
  const label = { paid: 'Paid', generated: 'Generated', rejected: 'Rejected' };
  return <span className={`badge ${map[status] || ''}`}>{label[status] || status}</span>;
}

export default function AdminChallans() {
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0, limit: 10 });
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionMsg, setActionMsg] = useState('');
  const [rejectingId, setRejectingId] = useState(null);
  const [confirmId, setConfirmId] = useState(null);

  const load = async (page = 1) => {
    setLoading(true); setError(''); setActionMsg('');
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
    setRejectingId(id); setError(''); setActionMsg('');
    try {
      const data = await apiFetch(`/admin/challans/${id}/reject`, { method: 'PATCH' });
      setActionMsg(data.message || 'Challan rejected.');
      setConfirmId(null);
      await load(pagination.page);
    } catch (e) {
      setError(e.message || 'Failed to reject challan');
    } finally {
      setRejectingId(null);
    }
  };

  return (
    <div className="page">
      <h2>Challan Management</h2>
      <p className="muted">View, filter, search and reject challans.</p>

      <div className="card" style={{marginBottom:16}}>
        <div className="filters-row">
          <label className="filter-item">
            <span>Status</span>
            <select value={status} onChange={e => setStatus(e.target.value)}>
              <option value="">All</option>
              <option value="generated">Generated (Unpaid)</option>
              <option value="paid">Paid</option>
              <option value="rejected">Rejected</option>
            </select>
          </label>
          <form onSubmit={onSearch} className="filter-item filter-search">
            <span>Search (challan no / roll no)</span>
            <div style={{display:'flex', gap:8}}>
              <input value={searchInput} onChange={e => setSearchInput(e.target.value)} placeholder="CH-2027S-... or FA24-..." />
              <button className="btn btn-primary" type="submit">Search</button>
              <button className="btn btn-secondary" type="button" onClick={() => { setSearchInput(''); setQ(''); }}>Clear</button>
            </div>
          </form>
        </div>
      </div>

      {actionMsg && <div className="alert alert-success">{actionMsg}</div>}
      {error && <div className="alert alert-error">{error} <button className="btn btn-secondary" style={{marginLeft:8}} onClick={() => load(pagination.page)}>Retry</button></div>}

      <div className="card">
        {loading ? <p>Loading challans...</p> : (
          <>
            {items.length === 0 ? <p className="muted">No challans found for the selected filters.</p> : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Challan No</th>
                      <th>Student</th>
                      <th>Roll No</th>
                      <th>Term</th>
                      <th>Amount</th>
                      <th>Status</th>
                      <th>Paid At</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map(c => (
                      <tr key={c.id}>
                        <td>{c.challanNumber}</td>
                        <td>{c.student?.name || '-'}</td>
                        <td>{c.student?.rollNumber || '-'}</td>
                        <td>{c.term}</td>
                        <td>Rs. {Number(c.amount).toLocaleString()}</td>
                        <td><StatusBadge status={c.status} /></td>
                        <td>{c.paidAt ? new Date(c.paidAt).toLocaleString() : '-'}</td>
                        <td>
                          {c.status !== 'rejected' ? (
                            confirmId === c.id ? (
                              <div style={{display:'flex', gap:6, flexWrap:'wrap'}}>
                                <button className="btn btn-danger btn-sm" disabled={rejectingId === c.id} onClick={() => doReject(c.id)}>
                                  {rejectingId === c.id ? 'Rejecting...' : 'Confirm'}
                                </button>
                                <button className="btn btn-secondary btn-sm" onClick={() => setConfirmId(null)} disabled={rejectingId === c.id}>Cancel</button>
                              </div>
                            ) : (
                              <button className="btn btn-danger btn-sm" onClick={() => setConfirmId(c.id)}>Reject</button>
                            )
                          ) : <span className="muted">Rejected</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="pagination-row">
              <div className="muted">Total: {pagination.total} | Page {pagination.page} of {pagination.totalPages}</div>
              <div style={{display:'flex', gap:8}}>
                <button className="btn btn-secondary" disabled={pagination.page <= 1 || loading} onClick={() => load(pagination.page - 1)}>Prev</button>
                <button className="btn btn-secondary" disabled={pagination.page >= pagination.totalPages || loading} onClick={() => load(pagination.page + 1)}>Next</button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
