import { useEffect } from 'react';
import { type Theme, useThemeSetting } from '@/data/theme';

/** Same key the pre-paint script in index.html reads, so a reload never flashes. */
const STORAGE_KEY = 'bearbell:theme';
const darkQuery = () => matchMedia('(prefers-color-scheme: dark)');

export function applyTheme(theme: Theme): void {
  const resolved = theme === 'system' ? (darkQuery().matches ? 'dark' : 'light') : theme;
  document.documentElement.dataset.theme = resolved;
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Storage can be unavailable (private mode); the setting still applies for this visit.
  }
}

/** Keeps the page in step with the saved theme, and with the phone when it is "system". */
export function ThemeSync() {
  const theme = useThemeSetting();
  useEffect(() => {
    if (!theme) return;
    applyTheme(theme);
    if (theme !== 'system') return;
    const query = darkQuery();
    const follow = () => applyTheme('system');
    query.addEventListener('change', follow);
    return () => query.removeEventListener('change', follow);
  }, [theme]);
  return null;
}
