// Mounts the whole app at a path over the MSW demo backend (memory history, fresh query cache).
import userEvent from '@testing-library/user-event';
import { render } from '@testing-library/vue';
import { createMemoryHistory } from 'vue-router';
import { db } from '../mocks/db';
import seed from '../spec/seed-v1.json';
import App from '../src/App.vue';
import { appPlugins } from '../src/app';
import type { Locale } from '../src/i18n';
import { makeRouter } from '../src/router';
import { usePreferencesStore } from '../src/stores/preferences';
import { session } from '../src/stores/session';

export const fx = seed.fixtures as unknown as {
  orgs: Record<string, string>;
  users: Record<string, { id: string; email: string }>;
  events: Record<string, string>;
  webhooks: Record<string, string>;
};
export const PASSWORD = seed.defaults.password;

export function signIn(handle: string, org = 'northwind') {
  session.set(db.issue(fx.users[handle]!.id));
  usePreferencesStore().setOrg(org);
}

export function renderAt(path: string, locale: Locale = 'en') {
  const history = createMemoryHistory();
  history.replace(path);
  const router = makeRouter(history);
  const user = userEvent.setup();
  render(App, { global: { plugins: appPlugins(router, locale) } });
  return { router, user };
}
