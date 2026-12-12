// Thin compatibility layer: admin/teacher pages use the shared design system in src/ui.
// Keeps the old helper names (ErrorBox, Empty, Alert with `message`) working, plus CSV + date helpers.
import { getToken } from '../../api';
import { Alert as UiAlert, EmptyState, ErrorState, SkeletonRows } from '../../ui';

export {
  Button, Field, Input, Select, Card, PageHeader, StatCard, Badge, Loading, Skeleton, SkeletonRows,
  EmptyState, ErrorState, Tabs, Dialog, Drawer, useToast, DataTable, Pagination, SeatMeter, fmtDate, fmtDateTime,
} from '../../ui';

/** ErrorState that renders nothing when there is no message. */
export function ErrorBox({ message, onRetry }) {
  if (!message) return null;
  return <ErrorState message={message} onRetry={onRetry} />;
}

export function Empty({ text = 'Nothing to show yet.', icon, action }) {
  return <EmptyState title={text} icon={icon} action={action} />;
}

/** Shared Alert that also accepts the legacy `message` prop and hides when empty. */
export function Alert({ type = 'success', message, children, ...rest }) {
  const body = children ?? message;
  if (!body) return null;
  return <UiAlert type={type} {...rest}>{body}</UiAlert>;
}

/** Skeleton block shaped like a table, for loading states. */
export function TableSkeleton({ rows = 5 }) {
  return <div className="adm-skel"><SkeletonRows rows={rows} /></div>;
}

export const SEMESTERS = [1, 2, 3, 4, 5, 6, 7, 8];

export const money = (n) => `Rs. ${Number(n || 0).toLocaleString()}`;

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

// ISO -> value for <input type="datetime-local">
export function toLocalInput(d) {
  if (!d) return '';
  const x = new Date(d);
  if (isNaN(x)) return '';
  const pad = n => String(n).padStart(2, '0');
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}T${pad(x.getHours())}:${pad(x.getMinutes())}`;
}
