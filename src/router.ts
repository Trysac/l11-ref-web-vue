// Routes of the contract (spec/testid-contract.md). Screens are lazy chunks so the first load only
// carries the shell; the auth pages are the first paint for signed-out visitors, so they are eager.
import { h } from 'vue';
import { createRouter, createWebHistory, type RouterHistory, type RouteRecordRaw } from 'vue-router';
import ProblemAlert from './components/ProblemAlert.vue';
import LoginPage from './features/auth/LoginPage.vue';
import RegisterPage from './features/auth/RegisterPage.vue';
import { restoreSession } from './lib/api/client';
import { session } from './stores/session';

declare module 'vue-router' {
  interface RouteMeta {
    auth?: boolean;
  }
}

// The webhook list and its deliveries share one chunk. Once it is loaded, resolving either page
// takes only microtasks (a repeated import() still waits a task), so the deliveries link commits its
// URL before anything else can run (a reload right after the click lands on it, E2E-022).
type WebhookPages = typeof import('./features/admin/webhook-pages');
let webhookPages: WebhookPages | undefined;
const loadWebhookPages = (): Promise<WebhookPages> =>
  webhookPages
    ? Promise.resolve(webhookPages)
    : import('./features/admin/webhook-pages').then((m) => (webhookPages = m));

const authed = (path: string, component: RouteRecordRaw['component']): RouteRecordRaw => ({
  path,
  component: component!,
  meta: { auth: true },
});

export const routes: RouteRecordRaw[] = [
  { path: '/', redirect: () => (session.signedIn ? '/agenda' : '/login') },
  { path: '/login', component: LoginPage },
  { path: '/register', component: RegisterPage },
  authed('/agenda', () => import('./features/events/AgendaPage.vue')),
  authed('/events/:eventId', () => import('./features/events/EventPage.vue')),
  authed('/my-bookings', () => import('./features/bookings/MyBookingsPage.vue')),
  authed('/staff', () => import('./features/staff/StaffPage.vue')),
  authed('/manage/events', () => import('./features/manage/ManageEventsPage.vue')),
  authed('/manage/venues', () => import('./features/manage/ManageVenuesPage.vue')),
  authed('/webhooks', () => loadWebhookPages().then((m) => m.WebhooksPage)),
  authed('/webhooks/:webhookId/deliveries', () => loadWebhookPages().then((m) => m.DeliveriesPage)),
  authed('/audit', () => import('./features/admin/AuditPage.vue')),
  { path: '/:rest(.*)*', component: { render: () => h(ProblemAlert, { code: 'not-found' }) } },
];

export function makeRouter(history: RouterHistory = createWebHistory()) {
  const router = createRouter({
    history,
    routes,
    scrollBehavior: (_to, _from, saved) => saved ?? { top: 0 },
  });
  // Every authed screen needs a session; a reload restores it from the refresh token once. With an
  // access token in hand the guard answers synchronously, so a click navigates without a pending
  // guard (a reload right after the click lands on the new page, E2E-022).
  router.beforeEach((to) => {
    if (!to.meta.auth) return true;
    session.hydrate();
    if (session.accessToken) return true;
    return restoreSession().then((ok) => ok || { path: '/login', query: { next: to.fullPath } });
  });
  return router;
}
