import { useEffect, useState } from 'react';
import { CreditCard, ReceiptText, RefreshCw } from 'lucide-react';
import { apiFetch } from '../../api';
import { useAuth } from '../../auth/AuthContext';
import { Alert, Badge, Button, Card, ChallanDocument, Dialog, EmptyState, ErrorState, PageHeader, Skeleton, fmtDate, useToast } from '../../ui';
import '../groupA.css';

const money = (n) => `Rs. ${Number(n || 0).toLocaleString('en-PK')}`;

const STATUS = {
  paid: <Badge tone="success">Paid</Badge>,
  generated: <Badge tone="warn">Unpaid</Badge>,
  rejected: <Badge tone="danger">Rejected</Badge>,
};

export default function StudentFees() {
  const { user } = useAuth();
  const toast = useToast();
  const [challan, setChallan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [paying, setPaying] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [justPaid, setJustPaid] = useState(false);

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
    setPaying(true); setError('');
    try {
      const data = await apiFetch(`/fees/pay/${challan.id}`, { method: 'POST' });
      setChallan(data.challan);
      setConfirmOpen(false);
      setJustPaid(true);
      toast(data.message || 'Payment successful.', 'success');
    } catch (e) {
      setError(e.message || 'Payment failed');
      setConfirmOpen(false);
      // refresh in case state changed
      try { const d = await apiFetch('/fees/my-challan'); setChallan(d.challan); } catch (_) {}
    } finally {
      setPaying(false);
    }
  };

  return (
    <div className="page">
      <PageHeader title="Fee and challan" description="Your semester challan, its amount and due date. Payment here is simulated."
        actions={<Button variant="secondary" icon={RefreshCw} onClick={load} disabled={loading || paying}>Refresh</Button>} />

      {loading && !challan && (
        <div aria-label="Loading challan" role="status">
          <div className="card"><div className="ga-fee-figs"><div style={{ display: 'grid', gap: 8 }}><Skeleton h={12} w={80} /><Skeleton h={40} w={200} /></div><div style={{ display: 'grid', gap: 8 }}><Skeleton h={12} w={80} /><Skeleton h={28} w={140} /></div></div></div>
          <Skeleton h={280} style={{ borderRadius: 'var(--r-doc)', maxWidth: 720 }} />
        </div>
      )}

      {!loading && error && !challan && <ErrorState message={error} onRetry={load} />}

      {!loading && !error && !challan && (
        <Card><EmptyState icon={ReceiptText} title="No challan for your account yet" text="It appears here once the accounts office issues your semester challan." /></Card>
      )}

      {challan && (
        <>
          {error && <Alert type="error" title="Payment didn't go through" onClose={() => setError('')}>{error}</Alert>}
          {challan.feeDefaulter && challan.status !== 'paid' && (
            <Alert type="warn" title="Fee defaulter flag is set">Registration and exams stay locked until this challan is paid.</Alert>
          )}

          <Card>
            <div className="ga-fee-summary">
              <div className="ga-fee-figs">
                <div>
                  <div className="ga-fig-label">Amount</div>
                  <div className="ga-fig-amount">{money(challan.amount)}</div>
                </div>
                <div>
                  <div className="ga-fig-label">{challan.status === 'paid' ? 'Paid on' : 'Due date'}</div>
                  <div className="ga-fig-date">{challan.status === 'paid' ? (challan.paidAt ? new Date(challan.paidAt).toLocaleDateString([], { dateStyle: 'medium' }) : '–') : (challan.dueDate ? fmtDate(challan.dueDate) : '–')}</div>
                </div>
                <div>
                  <div className="ga-fig-label">Status</div>
                  <div style={{ marginTop: 6 }}>{STATUS[challan.status] || <Badge>{challan.status}</Badge>}</div>
                </div>
              </div>
              <div className="ga-fee-actions">
                {challan.status === 'generated' && (
                  <Button icon={CreditCard} onClick={() => setConfirmOpen(true)} disabled={paying}>Pay {money(challan.amount)}</Button>
                )}
                {challan.status === 'generated' && <span className="field-hint">Simulated payment. No real money moves.</span>}
                {challan.status === 'rejected' && <span className="small muted">Rejected by the accounts office. It can't be paid online. Contact them for a new challan.</span>}
                {challan.status === 'paid' && <span className="small muted">Keep the verification code below. Anyone can check it on the Verify page.</span>}
              </div>
            </div>
          </Card>

          <div className="ga-doc-wrap">
            <ChallanDocument challan={challan} studentName={user?.name} rollNumber={user?.rollNumber} sealAnimate={justPaid} />
          </div>
        </>
      )}

      <Dialog open={confirmOpen && challan?.status === 'generated'} onClose={() => { if (!paying) setConfirmOpen(false); }} title="Confirm payment"
        actions={<>
          <Button variant="secondary" onClick={() => setConfirmOpen(false)} disabled={paying}>Cancel</Button>
          <Button icon={CreditCard} onClick={doPay} loading={paying}>{paying ? 'Paying…' : 'Pay now'}</Button>
        </>}>
        {challan && (<>
          <div className="ga-fig-label">Amount</div>
          <div className="ga-confirm-amount">{money(challan.amount)}</div>
          <dl className="kv">
            <dt>Challan number</dt><dd className="mono">{challan.challanNumber}</dd>
            {challan.term && <><dt>Term</dt><dd>{challan.term}</dd></>}
          </dl>
          <Alert type="info" title="This is a simulated payment">No gateway is contacted and no money is charged. The challan is marked as paid and gets a verification code.</Alert>
        </>)}
      </Dialog>
    </div>
  );
}
