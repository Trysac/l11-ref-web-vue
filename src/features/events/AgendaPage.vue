<script setup lang="ts">
// Agenda (R3): filters live in the URL, so back/forward and shared links restore them.
import { computed, reactive, watch } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import ProblemAlert from '../../components/ProblemAlert.vue';
import { useAuth } from '../../composables/useAuth';
import { useLocale } from '../../i18n';
import { useAgenda, useVenues, type AforoEvent, type AgendaFilters } from './data';

const { t, formatDateTime } = useLocale();
const { org, loading } = useAuth();
const route = useRoute();
const router = useRouter();

const str = (v: unknown) => (typeof v === 'string' && v ? v : undefined);
const filters = computed<AgendaFilters>(() => {
  const q = route.query;
  const f: AgendaFilters = {};
  for (const k of ['q', 'venueId', 'from', 'to'] as const) {
    const v = str(q[k]);
    if (v) f[k] = v;
  }
  return f;
});
const draft = reactive<AgendaFilters>({ ...filters.value });
// Back/forward changes the URL filters: reset the draft to match.
watch(filters, (f) => {
  for (const k of ['q', 'venueId', 'from', 'to'] as const) draft[k] = f[k];
});

const orgId = computed(() => org.value?.id);
const venues = useVenues(orgId);
const venueById = computed(() => new Map((venues.data.value ?? []).map((v) => [v.id, v])));
const agenda = useAgenda(orgId, filters);
const events = computed(() => agenda.data.value?.pages.flatMap((p) => p.data) ?? []);
const busy = computed(() => loading.value || agenda.isFetching.value);

function apply() {
  const clean = Object.fromEntries(Object.entries(draft).filter(([, v]) => v)) as Record<string, string>;
  void router.push({ path: '/agenda', query: clean });
}
function clear() {
  for (const k of ['q', 'venueId', 'from', 'to'] as const) draft[k] = undefined;
  void router.push({ path: '/agenda', query: {} });
}

function badge(ev: AforoEvent): { cls: string; text: string } {
  if (ev.status !== 'published') return { cls: `badge-${ev.status}`, text: t(`agenda.${ev.status}`) };
  const left = ev.capacity - ev.seatsTaken;
  if (left > 0) return { cls: 'badge-ok', text: t('agenda.seatsLeft', { count: left }) };
  return ev.waitlistEnabled
    ? { cls: 'badge-warn', text: t('agenda.waitlistOpen') }
    : { cls: 'badge-full', text: t('agenda.full') };
}
</script>

<template>
  <section aria-labelledby="agenda-title">
    <h1 id="agenda-title">
      {{ t('agenda.title') }}
    </h1>
    <form
      v-testid="'agenda-filters'"
      role="search"
      :aria-label="t('agenda.filtersLabel')"
      class="filters"
      @submit.prevent="apply"
    >
      <label>
        {{ t('agenda.filterFrom') }}
        <input v-model="draft.from" v-testid="'filter-from'" type="date" />
      </label>
      <label>
        {{ t('agenda.filterTo') }}
        <input v-model="draft.to" v-testid="'filter-to'" type="date" />
      </label>
      <label>
        {{ t('agenda.filterVenue') }}
        <select
          v-testid="'filter-venue'"
          :value="draft.venueId ?? ''"
          @change="draft.venueId = ($event.target as HTMLSelectElement).value"
        >
          <option value="">{{ t('agenda.filterVenueAll') }}</option>
          <option v-for="v in venues.data.value ?? []" :key="v.id" :value="v.id">{{ v.name }}</option>
        </select>
      </label>
      <label class="grow">
        {{ t('agenda.filterText') }}
        <input
          v-model="draft.q"
          v-testid="'filter-text'"
          type="search"
          :placeholder="t('agenda.filterTextPlaceholder')"
        />
      </label>
      <div class="row">
        <button v-testid="'filter-apply'" type="submit" class="btn btn-primary">
          {{ t('agenda.applyFilters') }}
        </button>
        <button v-testid="'filter-clear'" type="button" class="btn btn-ghost" @click="clear">
          {{ t('agenda.clearFilters') }}
        </button>
      </div>
    </form>
    <ProblemAlert v-if="agenda.isError.value" :error="agenda.error.value" />
    <p class="muted" aria-live="polite">
      {{ agenda.isSuccess.value ? t('agenda.results', { count: events.length }) : t('app.loading') }}
    </p>
    <ul v-testid="'agenda-list'" class="cards" :aria-busy="busy ? 'true' : 'false'">
      <li
        v-for="ev in events"
        :key="ev.id"
        v-testid="'event-card'"
        :data-event-id="ev.id"
        :data-venue-id="ev.venueId"
        :data-start="ev.start"
        :data-status="ev.status"
        class="card"
      >
        <h2 class="card-title">
          {{ ev.title }}
        </h2>
        <p class="muted">
          <time :datetime="ev.start">{{
            formatDateTime(ev.start, venueById.get(ev.venueId)?.timezone)
          }}</time>
          {{ venueById.get(ev.venueId) ? ` · ${venueById.get(ev.venueId)!.name}` : '' }}
        </p>
        <span :class="['badge', badge(ev).cls]">{{ badge(ev).text }}</span>
        <RouterLink v-testid="'event-card-link'" :to="`/events/${ev.id}`" class="card-link">
          {{ t('agenda.viewDetail') }}<span class="sr-only">: {{ ev.title }}</span>
        </RouterLink>
      </li>
    </ul>
    <p v-if="agenda.isSuccess.value && events.length === 0" v-testid="'agenda-empty'" role="status">
      {{ t('agenda.noResults') }}
    </p>
    <button
      v-if="agenda.hasNextPage.value"
      v-testid="'agenda-load-more'"
      type="button"
      class="btn btn-secondary"
      :disabled="agenda.isFetchingNextPage.value"
      @click="agenda.fetchNextPage()"
    >
      {{ t('app.loadMore') }}
    </button>
  </section>
</template>
