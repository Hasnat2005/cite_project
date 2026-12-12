import { useState } from 'react';
import { Link } from 'react-router-dom';

const RESULT_STYLES = {
  GENUINE_PAID: { label: 'Genuine & Paid', cls: 'badge badge-paid' },
  INVALID_CODE: { label: 'Invalid Code', cls: 'badge badge-warn' },
  UNPAID: { label: 'Unpaid', cls: 'badge badge-pending' },
  REJECTED: { label: 'Rejected', cls: 'badge badge-rejected' },
  NOT_FOUND: { label: 'Not Found', cls: 'badge badge-rejected' }
};

export default function VerifyChallan() {
  const [challanNumber, setChallanNumber] = useState('');
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setResult(null);
    const cn = challanNumber.trim();
    const vc = code.trim();
    if (!cn || !vc) { setError('Challan number and verification code are required.'); return; }
    setLoading(true);
    try {
      const res = await fetch(`/api/fees/verify/${encodeURIComponent(cn)}?code=${encodeURIComponent(vc)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Verification failed');
      setResult(data);
    } catch (err) {
      setError(err.message || 'Unable to verify challan. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const meta = result ? (RESULT_STYLES[result.result] || { label: result.result, cls: 'badge' }) : null;

  return (
    <div className="page verify-page">
      <div className="page-header-row">
        <div>
          <h2>Verify Challan</h2>
          <p className="muted">Check whether a fee challan is genuine. No login required.</p>
        </div>
        <Link to="/login" className="btn btn-secondary">Back to Login</Link>
      </div>

      <div className="card" style={{maxWidth: 720}}>
        <form onSubmit={onSubmit} className="form">
          <label>
            Challan Number
            <input value={challanNumber} onChange={e => setChallanNumber(e.target.value)} placeholder="e.g. CH-2027S-00001" required />
          </label>
          <label>
            Verification Code
            <input value={code} onChange={e => setCode(e.target.value)} placeholder="8-character code" required />
          </label>
          {error && <div className="alert alert-error">{error}</div>}
          <div style={{display:'flex', gap:10, flexWrap:'wrap'}}>
            <button className="btn btn-primary" type="submit" disabled={loading}>{loading ? 'Verifying...' : 'Verify'}</button>
            <button type="button" className="btn btn-secondary" onClick={() => { setChallanNumber(''); setCode(''); setResult(null); setError(''); }}>Clear</button>
          </div>
        </form>
      </div>

      {result && (
        <div className="card" style={{maxWidth: 720, marginTop: 16}}>
          <h3>Verification Result</h3>
          <div style={{marginBottom: 12}}>
            <span className={meta.cls}>{meta.label}</span>
          </div>
          <p>{result.message}</p>
          <div className="kv"><span>Challan Number</span><strong>{result.challanNumber}</strong></div>
          <div className="kv"><span>Result</span><strong>{result.result}</strong></div>
          {'amount' in result && <div className="kv"><span>Amount</span><strong>Rs. {Number(result.amount).toLocaleString()}</strong></div>}
          {result.term && <div className="kv"><span>Term</span><strong>{result.term}</strong></div>}
          {result.studentName && <div className="kv"><span>Student</span><strong>{result.studentName}</strong></div>}
          {result.paidAt && <div className="kv"><span>Paid At</span><strong>{new Date(result.paidAt).toLocaleString()}</strong></div>}
        </div>
      )}
    </div>
  );
}
