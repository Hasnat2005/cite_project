import { useCallback, useEffect, useState } from 'react';

const read = () => localStorage.getItem('theme') || (window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
export function applyTheme(t = read()) { document.documentElement.dataset.theme = t; return t; }

export function useTheme() {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme || applyTheme());
  useEffect(() => { applyTheme(theme); localStorage.setItem('theme', theme); }, [theme]);
  const toggle = useCallback(() => setTheme(t => (t === 'dark' ? 'light' : 'dark')), []);
  return { theme, toggle };
}
