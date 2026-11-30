<script setup lang="ts">
// Header, navigation by role, account panel, main landmark and the data-source footer (R1, R2, R10).
import { computed, nextTick, onUnmounted, ref, watch } from 'vue';
import { RouterLink, RouterView, START_LOCATION, useRoute, useRouter } from 'vue-router';
import { isOwner, isStaff, useAuth, type Role } from '../composables/useAuth';
import { useLocale, type Locale } from '../i18n';
import { currentBackend, setBackend, type BackendMode } from '../lib/backend';
import { qaBug } from '../lib/qaBugs';
import { usePreferencesStore } from '../stores/preferences';

const NAV: { to: string; id: string; key: string; show: (r: Role | undefined) => boolean }[] = [
  { to: '/agenda', id: 'nav-agenda', key: 'nav.agenda', show: () => true },
  { to: '/my-bookings', id: 'nav-my-bookings', key: 'nav.myBookings', show: () => true },
  { to: '/staff', id: 'nav-staff', key: 'nav.staff', show: isStaff },
  { to: '/manage/events', id: 'nav-manage-events', key: 'nav.manageEvents', show: isOwner },
  { to: '/manage/venues', id: 'nav-manage-venues', key: 'nav.manageVenues', show: isOwner },
  { to: '/webhooks', id: 'nav-webhooks', key: 'nav.webhooks', show: isOwner },
  { to: '/audit', id: 'nav-audit', key: 'nav.audit', show: isOwner },
];

/** Footer data-source switch: plain words for visitors (not part of the spec catalogs). */
const SOURCE: Record<Locale, { label: string; mock: string; proxy: string }> = {
  en: { label: 'Data source', mock: 'Demo data in your browser', proxy: 'Local Aforo API' },
  es: { label: 'Origen de datos', mock: 'Datos de demostración en tu navegador', proxy: 'API Aforo local' },
};

const { t, locale, setLocale } = useLocale();
const { signedIn, me, orgs, org, role, setOrg, signOut } = useAuth();
const prefs = usePreferencesStore();
const route = useRoute();
const router = useRouter();
const backend = currentBackend();
const version = __APP_VERSION__;
const accountOpen = ref(false);
const nav = computed(() => NAV.filter((n) => n.show(role.value)));
const headerStyle = qaBug('B20') ? { marginTop: '4px' } : undefined; // B20 (QA build only)

// After client-side navigation, focus <main> so screen readers start at the new content (not on
// the first load, which comes from START_LOCATION: the skip link must stay the first Tab stop, E2E-027).
const stopFocus = router.afterEach((to, from, failure) => {
  if (!failure && from !== START_LOCATION && to.path !== from.path)
    void nextTick(() => document.getElementById('main')?.focus({ preventScroll: true }));
});
onUnmounted(stopFocus);

// The session can end anywhere (refused refresh, sign-out elsewhere): leave signed-in pages.
watch(
  () => [signedIn.value, route.path] as const,
  ([inside, path]) => {
    if (!inside && route.meta.auth && path !== '/login' && path !== '/register')
      void router.push({ path: '/login', query: { next: path } });
  },
);

async function logout() {
  await signOut();
  await router.push('/login');
}

function onBackend(e: Event) {
  setBackend((e.target as HTMLSelectElement).value as BackendMode);
  location.reload();
}
</script>

<template>
  <a v-testid="'skip-link'" class="skip-link" href="#main">{{ t('app.skipToContent') }}</a>
  <header class="topbar" :style="headerStyle">
    <div class="topbar-inner">
      <RouterLink to="/agenda" class="brand">
        {{ t('app.name') }}
        <span class="brand-tagline">{{ t('app.tagline') }}</span>
      </RouterLink>
      <div class="toolbar">
        <label class="compact">
          <span class="sr-only">{{ t('settings.language') }}</span>
          <select
            v-testid="'lang-switch'"
            :aria-label="t('settings.language')"
            :value="locale"
            @change="setLocale(($event.target as HTMLSelectElement).value as Locale)"
          >
            <option value="en">{{ t('settings.languageEn') }}</option>
            <option value="es">{{ t('settings.languageEs') }}</option>
          </select>
        </label>
        <label v-if="signedIn && orgs.length > 0" class="compact">
          <span class="sr-only">{{ t('settings.organization') }}</span>
          <select
            v-testid="'org-switch'"
            :aria-label="t('settings.organization')"
            :value="org?.slug ?? ''"
            @change="setOrg(($event.target as HTMLSelectElement).value)"
          >
            <option v-for="o in orgs" :key="o.id" :value="o.slug">{{ o.name }}</option>
          </select>
        </label>
        <button
          v-testid="'theme-toggle'"
          type="button"
          class="btn btn-ghost icon-btn"
          :aria-label="t('settings.toggleTheme')"
          :aria-pressed="prefs.theme === 'dark'"
          @click="prefs.toggleTheme()"
        >
          <span aria-hidden="true">{{ prefs.theme === 'dark' ? '☾' : '☀' }}</span>
        </button>
        <template v-if="signedIn">
          <span class="user-name">{{ me?.displayName ?? '…' }}</span>
          <button
            v-testid="'user-menu'"
            type="button"
            class="btn btn-ghost"
            :data-user-id="me?.id ?? ''"
            :aria-expanded="accountOpen"
            aria-controls="account-panel"
            @click="accountOpen = !accountOpen"
          >
            {{ t('nav.account') }}
          </button>
          <button v-testid="'logout'" type="button" class="btn btn-ghost" @click="logout">
            {{ t('nav.logout') }}
          </button>
        </template>
      </div>
    </div>
    <section
      v-if="signedIn && accountOpen"
      id="account-panel"
      class="account-panel"
      :aria-label="t('nav.account')"
    >
      <dl>
        <div>
          <dt>{{ t('auth.displayName') }}</dt>
          <dd>{{ me?.displayName ?? '…' }}</dd>
        </div>
        <div>
          <dt>{{ t('auth.email') }}</dt>
          <dd>{{ me?.email ?? '…' }}</dd>
        </div>
        <div>
          <dt>{{ t('settings.organization') }}</dt>
          <dd>{{ org?.name ?? '—' }}{{ role ? ` · ${t(`role.${role}`)}` : '' }}</dd>
        </div>
      </dl>
    </section>
    <nav v-if="signedIn" v-testid="'main-nav'" :aria-label="t('nav.label')" class="mainnav">
      <ul>
        <li v-for="n in nav" :key="n.id">
          <RouterLink v-slot="{ href, navigate, isActive }" :to="n.to" custom>
            <a
              v-testid="n.id"
              :href="href"
              :class="{ active: isActive }"
              :aria-current="isActive ? 'page' : undefined"
              @click="navigate"
            >
              {{ t(n.key) }}
            </a>
          </RouterLink>
        </li>
      </ul>
    </nav>
  </header>
  <main id="main" v-testid="'main'" tabindex="-1" class="content">
    <RouterView />
  </main>
  <footer class="footer">
    <label class="compact">
      <span>{{ SOURCE[locale].label }}</span>
      <select :value="backend" @change="onBackend">
        <option value="mock">{{ SOURCE[locale].mock }}</option>
        <option value="proxy">{{ SOURCE[locale].proxy }}</option>
      </select>
    </label>
    <span class="muted">Aforo · L11 Vue · v{{ version }}</span>
  </footer>
</template>
