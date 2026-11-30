<script setup lang="ts">
// The member's bookings in the active organization, with cancel behind a confirm dialog (R6).
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import ProblemAlert from '../../components/ProblemAlert.vue';
import { useAuth } from '../../composables/useAuth';
import { useFeedback } from '../../composables/useFeedback';
import { useLocale } from '../../i18n';
import { api, unwrap } from '../../lib/api/client';
import type { components } from '../../lib/api/schema';
import { fetchAll, useAllEvents } from '../events/data';

type Booking = components['schemas']['Booking'];
const ACTIVE = new Set(['confirmed', 'waitlisted']);

const { t, formatDateTime } = useLocale();
const { org } = useAuth();
const { confirm, toast } = useFeedback();
const qc = useQueryClient();
const orgId = computed(() => org.value?.id);
const key = computed(() => ['org', orgId.value, 'my-bookings'] as const);

const bookings = useQuery({
  queryKey: key,
  enabled: () => Boolean(orgId.value),
  queryFn: () =>
    fetchAll((cursor) =>
      unwrap(
        api.GET('/api/v1/orgs/{orgId}/me/bookings', {
          params: {
            path: { orgId: orgId.value ?? '' },
            query: { limit: 100, ...(cursor ? { cursor } : {}) },
          },
        }),
      ),
    ),
});
const events = useAllEvents(orgId);
const eventById = computed(() => new Map((events.data.value ?? []).map((e) => [e.id, e])));
const rows = computed(() =>
  [...(bookings.data.value ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
);

const cancel = useMutation({
  mutationFn: (b: Booking) =>
    unwrap(
      api.POST('/api/v1/orgs/{orgId}/bookings/{bookingId}/cancel', {
        params: { path: { orgId: orgId.value ?? '', bookingId: b.id } },
      }),
    ),
  onSuccess: (updated) => {
    qc.setQueryData<Booking[]>(key.value, (list) => list?.map((b) => (b.id === updated.id ? updated : b)));
    // Seat counts changed: availability, agenda and detail of this organization.
    void qc.invalidateQueries({
      queryKey: ['org', orgId.value],
      predicate: (q) => q.queryKey[2] !== 'my-bookings',
    });
    toast(t('myBookings.cancelled'));
  },
});

async function onCancel(b: Booking) {
  if (await confirm({ title: t('myBookings.cancelConfirm'), accept: t('myBookings.cancel') }))
    cancel.mutate(b);
}
</script>

<template>
  <section aria-labelledby="mb-title">
    <h1 id="mb-title">
      {{ t('myBookings.title') }}
    </h1>
    <ProblemAlert v-if="bookings.isError.value" :error="bookings.error.value" />
    <ProblemAlert v-if="cancel.isError.value" :error="cancel.error.value" />
    <p v-if="bookings.isSuccess.value && rows.length === 0" v-testid="'my-bookings-empty'" role="status">
      {{ t('myBookings.empty') }}
    </p>
    <div v-else class="table-wrap">
      <table v-testid="'my-bookings-table'" class="table">
        <caption>
          {{
            t('myBookings.tableCaption')
          }}
        </caption>
        <thead>
          <tr>
            <th scope="col">
              {{ t('myBookings.colEvent') }}
            </th>
            <th scope="col">
              {{ t('myBookings.colDate') }}
            </th>
            <th scope="col">
              {{ t('myBookings.colStatus') }}
            </th>
            <th scope="col">
              {{ t('myBookings.colActions') }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="b in rows"
            :key="b.id"
            v-testid="'booking-row'"
            :data-booking-id="b.id"
            :data-event-id="b.eventId"
            :data-status="b.status"
          >
            <td>
              <RouterLink :to="`/events/${b.eventId}`">{{
                eventById.get(b.eventId)?.title ?? b.eventId
              }}</RouterLink>
            </td>
            <td>
              <time v-if="eventById.get(b.eventId)" :datetime="eventById.get(b.eventId)!.start">
                {{ formatDateTime(eventById.get(b.eventId)!.start) }}
              </time>
              <template v-else> — </template>
            </td>
            <td>{{ t(`booking.status.${b.status}`) }}</td>
            <td>
              <button
                v-if="ACTIVE.has(b.status)"
                v-testid="'booking-cancel'"
                type="button"
                class="btn btn-ghost"
                :aria-label="`${t('myBookings.cancel')}: ${eventById.get(b.eventId)?.title ?? b.eventId}`"
                @click="onCancel(b)"
              >
                {{ t('myBookings.cancel') }}
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
