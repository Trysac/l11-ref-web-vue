// UI preferences (R10, ADR-0002): theme and the current organization, persisted in localStorage
// through lib/prefs. Tokens never live here (src/stores/session.ts).
import { defineStore } from 'pinia';
import { prefs } from '../lib/prefs';
import { applyTheme, initialTheme, type Theme } from '../lib/theme';

export const usePreferencesStore = defineStore('preferences', {
  state: () => ({ theme: initialTheme() as Theme, orgSlug: prefs.get('org') }),
  actions: {
    toggleTheme() {
      this.theme = this.theme === 'dark' ? 'light' : 'dark';
      prefs.set('theme', this.theme);
      applyTheme(this.theme);
    },
    setOrg(slug: string) {
      this.orgSlug = slug;
      prefs.set('org', slug);
    },
    /** Re-reads persisted preferences (tests and a sign-in that set the org beforehand). */
    reload() {
      this.theme = initialTheme();
      this.orgSlug = prefs.get('org');
    },
  },
});
