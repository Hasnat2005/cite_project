import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Clock, SearchX, ShieldAlert, ShieldCheck, XCircle } from 'lucide-react';
import { Alert, Button, Card, Field, Input } from '../ui';
import './groupA.css';

const OUTCOMES = {
  GENUINE_PAID: { tone: 'success', icon: CheckCircle2, word: 'Genuine and paid', fallback: 'This challan is real and the fee has been paid.' },
  UNPAID: { tone: 'warning', icon: Clock, word: 'Not paid yet', fallback: 'This challan exists but the fee has not been paid.' },
  REJECTED: { tone: 'danger', icon: XCircle, word: 'Rejected', fallback: 'This challan was rejected by the accounts office.' },
  INVALID_CODE: { tone: 'danger', icon: ShieldAlert, word: 'Code does not match', fallback: 'The verification code is wrong for this challan. Treat it as not genuine.' },
  NOT_FOUND: { tone: 'neutral', icon: SearchX, word: 'Challan not found', fallback: 'No challan with this number exists. Check the number and try again.' },
};

const money = (n) => `Rs. ${Number(n || 0).toLocaleString('en-PK')}`;

export default function VerifyChallan() {
  const [params] = useSearchParams();
  const [challanNumber, setChallanNumber] = useState(params.get('n') || '');
  const [code, setCode] = useState(params.get('c') || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const autoRan = useRef(false);

  const verify = async (rawNumber, rawCode) => {
    setError('');
    setResult(null);
    const cn = rawNumber.trim();
    const vc = rawCode.trim();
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

  const onSubmit = (e) => { e.preventDefault(); verify(challanNumber, code); };

  // Opened from a challan QR code: ?n=<number>&c=<code> -> verify straight away.
  useEffect(() => {
    if (autoRan.current) return;
    const n = params.get('n'), c = params.get('c');
    if (n && c) { autoRan.current = true; verify(n, c); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const clear = () => { setChallanNumber(''); setCode(''); setResult(null); setError(''); };
  const meta = result ? (OUTCOMES[result.result] || { tone: 'neutral', icon: ShieldAlert, word: result.result, fallback: '' }) : null;
  const Icon = meta?.icon;

  return (
    <div className="ga-standalone">
      <div className="ga-standalone-inner">
        <div className="ga-topline">
          <Link to="/login" className="ga-brandline"><img src="/university-mark.jpg" alt="" />University Chaos portal</Link>
          <Link to="/login" className="btn btn-ghost btn-sm"><ArrowLeft aria-hidden />Back to sign in</Link>
        </div>

        <header className="page-header">
          <div>
            <h1>Verify a challan</h1>
            <p>Check that a fee challan is genuine and paid. Anyone can use this page. No sign-in needed.</p>
          </div>
        </header>

        <Card>
          <form onSubmit={onSubmit} className="ga-verify-form">
            <div className="ga-verify-fields">
              <Field label="Challan number" hint="Printed at the top of the challan">
                {(id) => <Input id={id} className="ga-input-lg mono" value={challanNumber} onChange={e => setChallanNumber(e.target.value)}
                  placeholder="CH-2027S-00001" autoComplete="off" spellCheck={false} required />}
              </Field>
              <Field label="Verification code" hint="8 characters, shown on a paid challan">
                {(id) => <Input id={id} className="ga-input-lg mono" value={code} onChange={e => setCode(e.target.value)}
                  placeholder="AB12CD34" maxLength={32} autoComplete="off" spellCheck={false} required />}
              </Field>
            </div>
            {error && <Alert type="error" title="Couldn't verify" action={<Button type="submit" variant="secondary" size="sm">Try again</Button>}>{error}</Alert>}
            <div className="row">
              <Button type="submit" icon={ShieldCheck} loading={loading}>{loading ? 'Verifying…' : 'Verify challan'}</Button>
              <Button type="button" variant="secondary" onClick={clear} disabled={loading}>Clear</Button>
            </div>
          </form>
        </Card>

        {loading && !result && (
          <div className="card" role="status" aria-label="Checking challan"><div className="row"><span className="spinner" aria-hidden /> Checking the challan record…</div></div>
        )}

        {result && meta && (
          <section className={`ga-result ga-tone-${meta.tone}`} aria-live="polite" aria-label="Verification result">
            <div className="ga-result-head">
              <div className="ga-result-icon"><Icon aria-hidden /></div>
              <div style={{ minWidth: 0 }}>
                <p className="ga-result-word">{meta.word}</p>
                <p className="ga-result-msg">{result.message || meta.fallback}</p>
              </div>
            </div>
            <div className="ga-result-body">
              <dl className="kv">
                <dt>Challan number</dt><dd className="mono">{result.challanNumber || challanNumber.trim()}</dd>
                {'amount' in result && <><dt>Amount</dt><dd className="num">{money(result.amount)}</dd></>}
                {result.term && <><dt>Term</dt><dd>{result.term}</dd></>}
                {result.studentName && <><dt>Student</dt><dd>{result.studentName}</dd></>}
                {result.paidAt && <><dt>Paid on</dt><dd className="num">{new Date(result.paidAt).toLocaleString()}</dd></>}
              </dl>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
