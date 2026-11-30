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
  authed('/webhooks', () => import('./features/admin/WebhooksPage.vue')),
  authed('/webhooks/:webhookId/deliveries', () => import('./features/admin/DeliveriesPage.vue')),
  authed('/audit', () => import('./features/admin/AuditPage.vue')),
  { path: '/:rest(.*)*', component: { render: () => h(ProblemAlert, { code: 'not-found' }) } },
];

export function makeRouter(history: RouterHistory = createWebHistory()) {
  const router = createRouter({
    history,
    routes,
    scrollBehavior: (_to, _from, saved) => saved ?? { top: 0 },
  });
  // Every authed screen needs a session; a reload restores it from the refresh token once.
  router.beforeEach(async (to) => {
    if (!to.meta.auth) return true;
    if (await restoreSession()) return true;
    return { path: '/login', query: { next: to.fullPath } };
  });
  return router;
}
