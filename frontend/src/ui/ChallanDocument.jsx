// Bold moment #2: a paid challan as an official document with a verification seal, code, copy and QR.
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { BadgeCheck, Copy, Check, Clock, XCircle } from 'lucide-react';

const money = (n) => `Rs. ${Number(n || 0).toLocaleString('en-PK')}`;

export default function ChallanDocument({ challan, studentName, rollNumber, sealAnimate }) {
  const [qr, setQr] = useState('');
  const [copied, setCopied] = useState(false);
  const paid = challan.status === 'paid';
  const verifyUrl = `${window.location.origin}/verify-challan?n=${encodeURIComponent(challan.challanNumber)}${paid && challan.verificationCode ? `&c=${challan.verificationCode}` : ''}`;

  useEffect(() => {
    QRCode.toDataURL(verifyUrl, { margin: 0, width: 240, errorCorrectionLevel: 'M', color: { dark: '#14213D', light: '#FFFFFF' } })
      .then(setQr).catch(() => setQr(''));
  }, [verifyUrl]);

  const copy = async () => {
    try { await navigator.clipboard.writeText(challan.verificationCode); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* clipboard blocked */ }
  };

  return (
    <article className={`challan-doc status-${challan.status}`} aria-label={`Fee challan ${challan.challanNumber}`}>
      <header className="challan-head">
        <div className="row" style={{ gap: 12 }}>
          <img src="/university-mark.jpg" alt="" className="challan-mark" />
          <div><div className="challan-kicker">Fee challan · {challan.term || 'Current term'}</div><div className="challan-no mono">{challan.challanNumber}</div></div>
        </div>
        {paid ? (
          <div className={`seal${sealAnimate ? ' seal-in' : ''}`} role="img" aria-label="Paid and verified">
            <BadgeCheck aria-hidden /><span>Paid &amp;<br />verified</span>
          </div>
        ) : challan.status === 'rejected' ? (
          <div className="stamp stamp-danger"><XCircle aria-hidden size={16} /> Rejected</div>
        ) : (
          <div className="stamp stamp-warning"><Clock aria-hidden size={16} /> Unpaid</div>
        )}
      </header>

      <div className="challan-body">
        <div>
          <div className="challan-label">Amount</div>
          <div className="challan-amount num">{money(challan.amount)}</div>
          <dl className="kv" style={{ marginTop: 16 }}>
            {studentName && <><dt>Student</dt><dd>{studentName}</dd></>}
            {rollNumber && <><dt>Roll number</dt><dd className="mono">{rollNumber}</dd></>}
            <dt>Due date</dt><dd>{challan.dueDate || '–'}</dd>
            {paid && <><dt>Paid on</dt><dd>{challan.paidAt ? new Date(challan.paidAt).toLocaleString() : '–'}</dd></>}
          </dl>
        </div>
        <div className="challan-qr">
          {qr ? <img className="qr" src={qr} alt="QR code that opens the Verify Challan page" /> : <div className="qr skeleton" />}
          <a href={verifyUrl} className="small">Scan or open to verify</a>
        </div>
      </div>

      {paid && challan.verificationCode && (
        <footer className="challan-code">
          <div><div className="challan-label">Verification code</div><div className="code-big mono num">{challan.verificationCode}</div></div>
          <button className="btn btn-secondary btn-sm no-print" onClick={copy} aria-live="polite">
            {copied ? <Check aria-hidden /> : <Copy aria-hidden />}{copied ? 'Copied' : 'Copy code'}
          </button>
        </footer>
      )}
    </article>
  );
}
