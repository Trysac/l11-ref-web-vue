<script setup lang="ts">
// Staff panel (R7): pick an event, search attendees, check them in, download the CSV the API produced.
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import ProblemAlert from '../../components/ProblemAlert.vue';
import { useAuth } from '../../composables/useAuth';
import { useFeedback } from '../../composables/useFeedback';
import { useLocale } from '../../i18n';
import { api, apiFetch, unwrap } from '../../lib/api/client';
import type { components } from '../../lib/api/schema';
import { toProblem } from '../../lib/problems';
import { fetchAll, useAllEvents } from '../events/data';
import AttendeesTable from './AttendeesTable.vue';
import type { AttendeeRow } from './attendees';

type Booking = components['schemas']['Booking'];

const { t, formatDateTime } = useLocale();
const { org } = useAuth();
const { toast } = useFeedback();
const qc = useQueryClient();
const route = useRoute();
const router = useRouter();
const orgId = computed(() => org.value?.id);
const eventId = computed(() => (typeof route.query.event === 'string' ? route.query.event : ''));
const events = useAllEvents(orgId);
const event = computed(() => events.data.value?.find((e) => e.id === eventId.value));
const query = ref('');

const members = useQuery({
  queryKey: computed(() => ['org', orgId.value, 'members'] as const),
  enabled: () => Boolean(orgId.value),
  staleTime: 60_000,
  queryFn: () =>
    fetchAll((cursor) =>
      unwrap(
        api.GET('/api/v1/orgs/{orgId}/members', {
          params: {
            path: { orgId: orgId.value ?? '' },
            query: { limit: 100, ...(cursor ? { cursor } : {}) },
          },
        }),
      ),
    ),
});
const bookingsKey = computed(() => ['org', orgId.value, 'event-bookings', eventId.value] as const);
const bookings = useQuery({
  queryKey: bookingsKey,
  enabled: () => Boolean(orgId.value && eventId.value),
  queryFn: () =>
    fetchAll((cursor) =>
      unwrap(
        api.GET('/api/v1/orgs/{orgId}/events/{eventId}/bookings', {
          params: {
            path: { orgId: orgId.value ?? '', eventId: eventId.value },
            query: { limit: 100, ...(cursor ? { cursor } : {}) },
          },
        }),
      ),
    ),
});

// The CSV is fetched with the session's credentials and offered as a blob link, so the browser
// downloads exactly what the API produced (RN-13 neutralisation included).
const csv = useQuery({
  queryKey: computed(() => ['org', orgId.value, 'csv', eventId.value, bookings.dataUpdatedAt.value] as const),
  enabled: () => Boolean(orgId.value && eventId.value),
  queryFn: async () => {
    const res = await apiFetch(
      new Request(
        `/api/v1/orgs/${encodeURIComponent(orgId.value ?? '')}/events/${encodeURIComponent(eventId.value)}/bookings.csv`,
        { headers: { Accept: 'text/csv' } },
      ),
    );
    if (!res.ok) throw await toProblem(res);
    // Force the type: whatever the server says, this link only ever downloads CSV text.
    return URL.createObjectURL(new Blob([await res.blob()], { type: 'text/csv;charset=utf-8' }));
  },
});
watch(
  () => csv.data.value,
  (_now, before) => {
    if (before) URL.revokeObjectURL(before);
  },
);

const checkIn = useMutation({
  mutationFn: (b: Booking) =>
    unwrap(
      api.POST('/api/v1/orgs/{orgId}/bookings/{bookingId}/check-in', {
        params: { path: { orgId: orgId.value ?? '', bookingId: b.id } },
      }),
    ),
  onSuccess: (updated) =>
    qc.setQueryData<Booking[]>(bookingsKey.value, (list) =>
      list?.map((b) => (b.id === updated.id ? updated : b)),
    ),
});

const memberById = computed(() => new Map((members.data.value ?? []).map((m) => [m.userId, m])));
const attendees = computed(() => (bookings.data.value ?? []).filter((b) => b.status !== 'cancelled'));
const bookingById = computed(() => new Map(attendees.value.map((b) => [b.id, b])));
const total = computed(
  () => attendees.value.filter((b) => b.status === 'confirmed' || b.status === 'checked_in').length,
);
const checked = computed(() => attendees.value.filter((b) => b.status === 'checked_in').length);
const rows = computed<AttendeeRow[]>(() => {
  const q = query.value.toLowerCase();
  return attendees.value
    .filter((b) => {
      if (!q) return true;
      const m = memberById.value.get(b.userId);
      return `${m?.displayName ?? ''} ${m?.email ?? ''}`.toLowerCase().includes(q);
    })
    .map((b) => {
      const m = memberById.value.get(b.userId);
      return {
        id: b.id,
        userId: b.userId,
        name: m?.displayName ?? b.userId,
        email: m?.email ?? '—',
        status: b.status,
        statusLabel: t(`booking.status.${b.status}`),
        action: b.checkedInAt ? t('staff.checkedIn', { time: formatDateTime(b.checkedInAt) }) : null,
      };
    });
});

function onEvent(e: Event) {
  const value = (e.target as HTMLSelectElement).value;
  void router.push({ path: '/staff', query: value ? { event: value } : {} });
}

function download(url: string) {
  const a = document.createElement('a');
  a.href = url;
  a.download = `attendees-${eventId.value}.csv`;
  document.body.append(a);
  a.click();
  a.remove();
}

async function onCsv(e: MouseEvent) {
  if (csv.data.value) {
    toast(t('staff.csvReady'));
    return;
  }
  // Clicked before the file was fetched: fetch it, then start the download.
  e.preventDefault();
  const url = (await csv.refetch()).data;
  if (!url) return;
  download(url);
  toast(t('staff.csvReady'));
}
</script>

<template>
  <section aria-labelledby="staff-title">
    <h1 id="staff-title">
      {{ t('staff.title') }}
    </h1>
    <div class="filters">
      <label>
        {{ t('staff.selectEvent') }}
        <select v-testid="'staff-event-select'" :value="eventId" @change="onEvent">
          <option value="">—</option>
          <option v-for="e in events.data.value ?? []" :key="e.id" :value="e.id">{{ e.title }}</option>
        </select>
      </label>
      <label class="grow">
        {{ t('staff.searchAttendee') }}
        <input v-model="query" v-testid="'attendee-search'" type="search" />
      </label>
      <a
        v-if="eventId"
        v-testid="'csv-download'"
        class="btn btn-secondary"
        :href="csv.data.value ?? '#'"
        :download="`attendees-${eventId}.csv`"
        :aria-disabled="!csv.data.value"
        @click="onCsv"
      >
        {{ t('staff.downloadCsv') }}
      </a>
    </div>
    <ProblemAlert v-if="bookings.isError.value" :error="bookings.error.value" />
    <ProblemAlert v-if="checkIn.isError.value" :error="checkIn.error.value" />
    <template v-if="eventId">
      <p v-testid="'check-in-summary'" role="status" :data-checked-in="checked" :data-total="total">
        {{ t('staff.summary', { checkedIn: checked, total }) }}
      </p>
      <AttendeesTable :caption="t('staff.attendeesCaption', { event: event?.title ?? '' })" :rows="rows">
        <template #action="{ row }">
          <button
            v-if="row.status === 'confirmed'"
            v-testid="'attendee-check-in'"
            type="button"
            class="btn btn-secondary"
            :aria-label="`${t('staff.checkIn')}: ${row.name}`"
            :disabled="checkIn.isPending.value"
            @click="checkIn.mutate(bookingById.get(row.id)!)"
          >
            {{ t('staff.checkIn') }}
          </button>
          <template v-else>
            {{ row.action ?? '—' }}
          </template>
        </template>
      </AttendeesTable>
    </template>
  </section>
</template>
