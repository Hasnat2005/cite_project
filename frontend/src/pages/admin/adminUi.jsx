import { getToken } from '../../api';

export function Loading({ text = 'Loading...' }) {
  return <div className="adm-loading" role="status"><span className="adm-spinner" />{text}</div>;
}

export function ErrorBox({ message, onRetry }) {
  if (!message) return null;
  return (
    <div className="alert alert-error adm-alert-row" role="alert">
      <span>{message}</span>
      {onRetry && <button type="button" className="btn btn-secondary btn-sm" onClick={onRetry}>Retry</button>}
    </div>
  );
}

export function Empty({ text = 'Nothing to show.' }) {
  return <div className="adm-empty">{text}</div>;
}

export function Alert({ type = 'success', message, onClose }) {
  if (!message) return null;
  return (
    <div className={`alert ${type === 'error' ? 'alert-error' : 'alert-success'} adm-alert-row`} role={type === 'error' ? 'alert' : 'status'}>
      <span>{message}</span>
      {onClose && <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>Dismiss</button>}
    </div>
  );
}

export function Pagination({ page, pages, total, onPage, disabled }) {
  const p = page || 1; const ps = pages || 1;
  return (
    <div className="pagination-row">
      <div className="muted">Total: {total ?? 0} | Page {p} of {ps}</div>
      <div style={{ display: 'flex', gap: 8 }}>
        <button type="button" className="btn btn-secondary" disabled={p <= 1 || disabled} onClick={() => onPage(p - 1)}>Prev</button>
        <button type="button" className="btn btn-secondary" disabled={p >= ps || disabled} onClick={() => onPage(p + 1)}>Next</button>
      </div>
    </div>
  );
}

export async function downloadCsv(path, filename) {
  const res = await fetch(`/api${path}`, { headers: { Authorization: `Bearer ${getToken()}` } }).catch(() => {
    throw new Error('Unable to reach server. Please check your connection and try again.');
  });
  if (!res.ok) {
    let msg = `Download failed (${res.status})`;
    try { const d = await res.json(); if (d && d.message) msg = d.message; } catch { /* ignore */ }
    throw new Error(msg);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function fmtDate(d) {
  if (!d) return '-';
  const x = new Date(d);
  return isNaN(x) ? String(d) : x.toLocaleDateString();
}
export function fmtDateTime(d) {
  if (!d) return '-';
  const x = new Date(d);
  return isNaN(x) ? String(d) : x.toLocaleString();
}
// ISO -> value for <input type="datetime-local">
export function toLocalInput(d) {
  if (!d) return '';
  const x = new Date(d);
  if (isNaN(x)) return '';
  const pad = n => String(n).padStart(2, '0');
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}T${pad(x.getHours())}:${pad(x.getMinutes())}`;
}
