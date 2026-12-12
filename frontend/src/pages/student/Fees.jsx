import { useEffect, useState } from 'react';
import { apiFetch } from '../../api';

function StatusBadge({ status }) {
  const map = { paid: 'badge-paid', generated: 'badge-pending', rejected: 'badge-rejected' };
  const label = { paid: 'Paid', generated: 'Unpaid (Generated)', rejected: 'Rejected' };
  return <span className={`badge ${map[status] || ''}`}>{label[status] || status}</span>;
}

export default function StudentFees() {
  const [challan, setChallan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [paying, setPaying] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [copied, setCopied] = useState(false);

  const load = async () => {
    setLoading(true); setError('');
    try {
      const data = await apiFetch('/fees/my-challan');
      setChallan(data.challan);
    } catch (e) {
      setError(e.message || 'Failed to load challan');
      setChallan(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const doPay = async () => {
    if (!challan) return;
    setPaying(true); setMessage(''); setError('');
    try {
      const data = await apiFetch(`/fees/pay/${challan.id}`, { method: 'POST' });
      setChallan(data.challan);
      setMessage(data.message || 'Payment successful.');
      setConfirmOpen(false);
    } catch (e) {
      setError(e.message || 'Payment failed');
      // refresh in case state changed
      try { const d = await apiFetch('/fees/my-challan'); setChallan(d.challan); } catch (_) {}
    } finally {
      setPaying(false);
    }
  };

  const copyCode = async () => {
    if (!challan?.verificationCode) return;
    try {
      await navigator.clipboard.writeText(challan.verificationCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="page">
      <h2>Fee & Challan</h2>
      <p className="muted">View your semester challan and complete simulated payment.</p>

      {loading && <div className="card"><p>Loading challan...</p></div>}
      {!loading && error && (
        <div className="card">
          <div className="alert alert-error">{error}</div>
          <button className="btn btn-secondary" onClick={load}>Retry</button>
        </div>
      )}

      {!loading && !error && !challan && (
        <div className="card"><p>No challan found for your account.</p></div>
      )}

      {!loading && challan && (
        <div className="card">
          {message && <div className="alert alert-success">{message}</div>}
          {error && <div className="alert alert-error">{error}</div>}

          {challan.feeDefaulter && challan.status !== 'paid' && (
            <div className="alert alert-error" style={{marginBottom: 14}}>
              Fee defaulter flag is set on your account. Please clear dues.
            </div>
          )}

          <div className="card-header-row">
            <h3 style={{margin:0}}>Current Challan</h3>
            <StatusBadge status={challan.status} />
          </div>

          <div className="kv"><span>Challan Number</span><strong>{challan.challanNumber}</strong></div>
          <div className="kv"><span>Term</span><strong>{challan.term}</strong></div>
          <div className="kv"><span>Amount</span><strong>Rs. {Number(challan.amount).toLocaleString()}</strong></div>
          <div className="kv"><span>Due Date</span><strong>{challan.dueDate || '-'}</strong></div>
          <div className="kv"><span>Status</span><strong>{challan.status}</strong></div>
          <div className="kv"><span>Paid At</span><strong>{challan.paidAt ? new Date(challan.paidAt).toLocaleString() : '-'}</strong></div>

          {challan.status === 'paid' && challan.verificationCode && (
            <div className="verify-code-box">
              <div className="muted" style={{marginBottom:6}}>Verification Code (keep this for verification)</div>
              <div className="code-row">
                <code className="code-big">{challan.verificationCode}</code>
                <button className="btn btn-secondary" onClick={copyCode}>{copied ? 'Copied' : 'Copy'}</button>
              </div>
            </div>
          )}

          <div style={{marginTop: 18, display:'flex', gap:10, flexWrap:'wrap'}}>
            {challan.status === 'generated' && !confirmOpen && (
              <button className="btn btn-primary" onClick={() => setConfirmOpen(true)}>Pay Now (Simulated)</button>
            )}
            {challan.status === 'rejected' && (
              <div className="muted">This challan was rejected by admin and cannot be paid online.</div>
            )}
            <button className="btn btn-secondary" onClick={load} disabled={loading || paying}>Refresh</button>
          </div>

          {confirmOpen && challan.status === 'generated' && (
            <div className="confirm-box">
              <h4>Confirm Simulated Payment</h4>
              <p>You are about to mark challan <strong>{challan.challanNumber}</strong> (Rs. {Number(challan.amount).toLocaleString()}) as paid. This is a simulated payment (no real gateway).</p>
              <div style={{display:'flex', gap:10, flexWrap:'wrap'}}>
                <button className="btn btn-primary" onClick={doPay} disabled={paying}>{paying ? 'Processing...' : 'Confirm Pay'}</button>
                <button className="btn btn-secondary" onClick={() => setConfirmOpen(false)} disabled={paying}>Cancel</button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
