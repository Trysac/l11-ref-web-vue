// Light/dark theme on <html data-theme>, persisted across reloads (contract: theme-toggle).
import { prefs } from './prefs';

export type Theme = 'light' | 'dark';

export function initialTheme(): Theme {
  const saved = prefs.get('theme');
  if (saved === 'light' || saved === 'dark') return saved;
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light';
}

export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
}
