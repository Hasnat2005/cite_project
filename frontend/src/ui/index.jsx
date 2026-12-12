// Shared design-system components. Pages must use these + tokens.css only (see DESIGN.md).
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronUp, Info, Inbox, Loader2, RefreshCw, X, XCircle } from 'lucide-react';

export function Button({ variant = 'primary', size, loading, icon: Icon, children, className = '', disabledReason, ...rest }) {
  const disabled = rest.disabled || loading;
  return (
    <button {...rest} disabled={disabled} title={disabledReason && disabled ? disabledReason : rest.title}
      className={`btn btn-${variant}${size === 'sm' ? ' btn-sm' : ''}${!children ? ' btn-icon' : ''} ${className}`} aria-busy={loading || undefined}>
      {loading ? <Loader2 className="spin" aria-hidden /> : Icon ? <Icon aria-hidden /> : null}
      {children}
    </button>
  );
}

export function Field({ label, hint, error, children, id }) {
  const auto = useId(); const fid = id || auto;
  const child = typeof children === 'function' ? children(fid) : children;
  return (
    <div className="field">
      {label && <label htmlFor={fid}>{label}</label>}
      {child}
      {error ? <div className="field-error" role="alert">{error}</div> : hint ? <div className="field-hint">{hint}</div> : null}
    </div>
  );
}
export const Input = (p) => <input {...p} className={`input ${p.className || ''}`} />;
export const Select = ({ children, ...p }) => <select {...p} className={`input ${p.className || ''}`}>{children}</select>;

export function Card({ title, actions, children, className = '', flat }) {
  return (
    <section className={`card${flat ? ' card-flat' : ''} ${className}`}>
      {(title || actions) && <div className="card-header-row">{title && <h2>{title}</h2>}{actions && <div className="row">{actions}</div>}</div>}
      {children}
    </section>
  );
}

export function PageHeader({ title, description, actions }) {
  return (
    <header className="page-header">
      <div><h1>{title}</h1>{description && <p>{description}</p>}</div>
      {actions && <div className="row no-print">{actions}</div>}
    </header>
  );
}

export function StatCard({ label, value, tone, hint, icon: Icon }) {
  return (
    <div className="stat">
      <div className="stat-label row" style={{ gap: 6 }}>{Icon && <Icon size={14} aria-hidden />}{label}</div>
      <div className="stat-value" style={tone ? { color: `var(--${tone})` } : undefined}>{value}</div>
      {hint && <div className="field-hint">{hint}</div>}
    </div>
  );
}

const toneIcon = { success: CheckCircle2, warn: AlertTriangle, danger: XCircle, error: XCircle, info: Info, neutral: Info };
export function Badge({ tone = 'neutral', icon = true, children }) {
  const I = toneIcon[tone];
  return <span className={`badge badge-${tone}`}>{icon && I && <I aria-hidden />}{children}</span>;
}

export function Alert({ type = 'info', title, children, onClose, action }) {
  const I = toneIcon[type] || Info;
  return (
    <div className={`alert alert-${type}`} role={type === 'error' ? 'alert' : 'status'}>
      <I aria-hidden style={{ color: `var(--${type === 'error' ? 'danger' : type === 'warn' ? 'warning' : type === 'info' ? 'primary' : 'success'})` }} />
      <div style={{ flex: 1, minWidth: 0 }}>{title && <strong style={{ display: 'block' }}>{title}</strong>}{children}{action && <div style={{ marginTop: 8 }}>{action}</div>}</div>
      {onClose && <button className="alert-close no-print" aria-label="Dismiss" onClick={onClose}><X size={16} /></button>}
    </div>
  );
}

export function Loading({ text = 'Loading…' }) {
  return <div className="state-box" role="status" aria-live="polite"><span className="spinner" aria-hidden /> {text}</div>;
}
export function Skeleton({ h = 16, w = '100%', style }) { return <div className="skeleton" style={{ height: h, width: w, ...style }} aria-hidden />; }
export function SkeletonRows({ rows = 4 }) {
  return <div role="status" aria-label="Loading" style={{ display: 'grid', gap: 12, padding: 8 }}>{Array.from({ length: rows }, (_, i) => <Skeleton key={i} h={20} w={`${90 - i * 8}%`} />)}</div>;
}
export function EmptyState({ icon: I = Inbox, title = 'Nothing here yet', text, action }) {
  return <div className="state-box"><I aria-hidden /><strong style={{ color: 'var(--text)' }}>{title}</strong>{text && <div className="small">{text}</div>}{action}</div>;
}
export function ErrorState({ message, onRetry }) {
  return (
    <Alert type="error" title="Couldn't load this" action={onRetry && <Button variant="secondary" size="sm" icon={RefreshCw} onClick={onRetry}>Try again</Button>}>
      {message || 'Something went wrong.'}
    </Alert>
  );
}
// Backwards-compatible names used by existing pages
export const ErrorBox = ErrorState;
export function Empty({ text = 'Nothing to show yet.', children }) { return <EmptyState title={text} action={children} />; }

export function Tabs({ tabs, value, onChange, label = 'Sections' }) {
  return (
    <div className="tabs" role="tablist" aria-label={label}>
      {tabs.map(t => (
        <button key={t.value} role="tab" className="tab" aria-selected={value === t.value} onClick={() => onChange(t.value)}
          onKeyDown={(e) => { const i = tabs.findIndex(x => x.value === value); if (e.key === 'ArrowRight') onChange(tabs[(i + 1) % tabs.length].value); if (e.key === 'ArrowLeft') onChange(tabs[(i - 1 + tabs.length) % tabs.length].value); }}>
          {t.label}
        </button>
      ))}
    </div>
  );
}

function useEscape(open, onClose) {
  useEffect(() => {
    if (!open) return;
    const k = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k);
  }, [open, onClose]);
}
export function Dialog({ open, onClose, title, children, actions }) {
  const ref = useRef(null);
  useEscape(open, onClose);
  useEffect(() => { if (open) setTimeout(() => ref.current?.querySelector('button, input, select, textarea, [tabindex]')?.focus(), 0); }, [open]);
  if (!open) return null;
  return (<>
    <div className="overlay" onClick={onClose} />
    <div className="dialog" role="dialog" aria-modal="true" aria-label={title} ref={ref}>
      <div className="card-header-row"><h2>{title}</h2><Button variant="ghost" icon={X} aria-label="Close" onClick={onClose} /></div>
      {children}
      {actions && <div className="row" style={{ justifyContent: 'flex-end', marginTop: 24 }}>{actions}</div>}
    </div>
  </>);
}
export function Drawer({ open, onClose, title, children }) {
  useEscape(open, onClose);
  if (!open) return null;
  return (<>
    <div className="overlay" onClick={onClose} />
    <aside className="drawer" role="dialog" aria-modal="true" aria-label={title}>
      <div className="drawer-head"><h2 style={{ margin: 0 }}>{title}</h2><Button variant="ghost" icon={X} aria-label="Close" onClick={onClose} /></div>
      <div className="drawer-body">{children}</div>
    </aside>
  </>);
}

const ToastCtx = createContext(() => {});
export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const push = useCallback((message, type = 'success') => {
    const id = Math.random();
    setItems(l => [...l, { id, message, type }]);
    setTimeout(() => setItems(l => l.filter(t => t.id !== id)), 4000);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts" aria-live="polite">
        {items.map(t => { const I = toneIcon[t.type] || Info; return <div key={t.id} className="toast" role="status"><I aria-hidden />{t.message}</div>; })}
      </div>
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);

/** Table: columns [{key,label,render?,sort?:(row)=>value, align}], cards on phones, sticky header, optional sorting. */
export function DataTable({ columns, rows, rowKey = 'id', empty = 'No records.', rowClass }) {
  const [sort, setSort] = useState(null);
  if (!rows || rows.length === 0) return <EmptyState title={empty} />;
  let list = rows;
  if (sort) {
    const col = columns.find(c => c.key === sort.key);
    const get = col.sort === true ? (r) => r[col.key] : col.sort;
    list = [...rows].sort((a, b) => { const x = get(a), y = get(b); return (x > y ? 1 : x < y ? -1 : 0) * (sort.dir === 'asc' ? 1 : -1); });
  }
  return (
    <div className="table-wrap">
      <table className="table table-cards">
        <thead><tr>{columns.map(c => (
          <th key={c.key} style={{ textAlign: c.align }} aria-sort={sort?.key === c.key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}>
            {c.sort ? <button className="sort" onClick={() => setSort(s => ({ key: c.key, dir: s?.key === c.key && s.dir === 'asc' ? 'desc' : 'asc' }))}>
              {c.label}{sort?.key === c.key ? (sort.dir === 'asc' ? <ChevronUp size={12} /> : <ChevronDown size={12} />) : null}
            </button> : c.label}
          </th>))}</tr></thead>
        <tbody>{list.map((r, i) => (
          <tr key={typeof rowKey === 'function' ? rowKey(r, i) : (r[rowKey] ?? i)} className={rowClass ? rowClass(r) : undefined}>
            {columns.map(c => <td key={c.key} data-label={c.label} style={{ textAlign: c.align }}>{c.render ? c.render(r) : (r[c.key] ?? '–')}</td>)}
          </tr>))}</tbody>
      </table>
    </div>
  );
}

export function Pagination({ page, pages, total, onPage, disabled }) {
  if (!pages || pages <= 1) return total != null ? <div className="pagination-row"><span className="num">{total} total</span></div> : null;
  return (
    <nav className="pagination-row" aria-label="Pagination">
      <span className="num">Page {page} of {pages}{total != null ? ` · ${total} total` : ''}</span>
      <div className="row">
        <Button variant="secondary" size="sm" disabled={disabled || page <= 1} onClick={() => onPage(page - 1)}>Previous</Button>
        <Button variant="secondary" size="sm" disabled={disabled || page >= pages} onClick={() => onPage(page + 1)}>Next</Button>
      </div>
    </nav>
  );
}

export { useApi, fmtDate, fmtDateTime } from '../components/ui-data.js';
export { default as SeatMeter } from './SeatMeter.jsx';
export { default as ChallanDocument } from './ChallanDocument.jsx';
export { default as CampusCard } from './CampusCard.jsx';
