import { useCallback, useEffect, useRef, useState } from 'react';
import { apiFetch } from '../api';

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
