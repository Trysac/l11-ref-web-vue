// Display preferences in localStorage (language, theme, organization, backend). Never tokens:
// the access token lives in memory and the refresh token in sessionStorage (src/lib/session.ts).
export type PrefKey = 'lang' | 'theme' | 'org' | 'backend';
const PREFIX = 'aforo.';

export const prefs = {
  get(key: PrefKey): string | null {
    try {
      return localStorage.getItem(PREFIX + key);
    } catch {
      return null;
    }
  },
  set(key: PrefKey, value: string | null): void {
    try {
      if (value === null) localStorage.removeItem(PREFIX + key);
      else localStorage.setItem(PREFIX + key, value);
    } catch {
      /* storage disabled: preferences last for the session only */
    }
  },
};
