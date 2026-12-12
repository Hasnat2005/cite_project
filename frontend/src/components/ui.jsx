import { useCallback, useEffect, useRef, useState } from 'react';
import { apiFetch } from '../api';

export function Loading({ text = 'Loading...' }) {
  return (
    <div className="state-box" role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" /> {text}
    </div>
  );
}

export function ErrorBox({ message, onRetry }) {
  return (
    <div className="alert alert-error" role="alert">
      <div>{message || 'Something went wrong.'}</div>
      {onRetry && (
        <button className="btn btn-secondary btn-sm no-print" style={{ marginTop: 8 }} onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  );
}

export function Empty({ text = 'Nothing to show yet.', children }) {
  return (
    <div className="state-box empty">
      <div>{text}</div>
      {children}
    </div>
  );
}

export function Alert({ type = 'info', children, onClose }) {
  return (
    <div className={`alert alert-${type}`} role={type === 'error' ? 'alert' : 'status'}>
      <div style={{ flex: 1 }}>{children}</div>
      {onClose && (
        <button className="alert-close no-print" aria-label="Dismiss" onClick={onClose}>×</button>
      )}
    </div>
  );
}

// tone: success | warn | danger | info | neutral
export function Badge({ tone = 'neutral', children }) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}

/**
 * useApi(path) -> {data, error, loading, reload, setData}
 * Pass null path to skip loading.
 */
export function useApi(path) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(!!path);
  const reqId = useRef(0);

  const reload = useCallback(async ({ silent = false } = {}) => {
    if (!path) return;
    const id = ++reqId.current;
    if (!silent) setLoading(true);
    setError('');
    try {
      const d = await apiFetch(path);
      if (id === reqId.current) setData(d);
    } catch (e) {
      if (id === reqId.current) setError(e.message || 'Failed to load');
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  }, [path]);

  useEffect(() => { reload(); }, [reload]);

  return { data, error, loading, reload, setData };
}

/**
 * DataTable: columns [{key, label, render?(row)}], rows, rowKey.
 * Renders a table in .table-wrap on desktop and stacked cards on phones (CSS).
 */
export function DataTable({ columns, rows, rowKey = 'id', empty = 'No records.' }) {
  if (!rows || rows.length === 0) return <Empty text={empty} />;
  return (
    <div className="table-wrap">
      <table className="table table-cards">
        <thead>
          <tr>{columns.map(c => <th key={c.key}>{c.label}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={typeof rowKey === 'function' ? rowKey(r, i) : (r[rowKey] ?? i)}>
              {columns.map(c => (
                <td key={c.key} data-label={c.label}>{c.render ? c.render(r) : (r[c.key] ?? '-')}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function fmtDateTime(v) {
  if (!v) return '-';
  const d = new Date(v);
  if (isNaN(d)) return String(v);
  return d.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
}

export function fmtDate(v) {
  if (!v) return '-';
  const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(v) ? v + 'T00:00:00' : v);
  if (isNaN(d)) return String(v);
  return d.toLocaleDateString([], { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' });
}
