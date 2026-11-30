<script setup lang="ts">
// Event detail (R4, R5): availability polled every 10 s with If-None-Match while the tab is visible,
// and the booking dialog with one Idempotency-Key per intent.
import { useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed, onScopeDispose, ref } from 'vue';
import { useRoute } from 'vue-router';
import ProblemAlert from '../../components/ProblemAlert.vue';
import { useAuth } from '../../composables/useAuth';
import { usePolling } from '../../composables/usePolling';
import { translate, useLocale } from '../../i18n';
import { qaBug } from '../../lib/qaBugs';
import BookingDialog from './BookingDialog.vue';
import { bookingMode } from './booking';
import { AVAILABILITY_POLL_MS, fetchAvailability, useEvent, useVenues, type AvailabilityState } from './data';

const { t, formatDateTime } = useLocale();
const { org } = useAuth();
const route = useRoute();
const qc = useQueryClient();
const orgId = computed(() => org.value?.id);
const eventId = computed(() => String(route.params.eventId ?? ''));

// Wall clock refreshed every 30 s, so "already started" stays current without impure renders.
const now = ref(Date.now());
const clock = setInterval(() => (now.value = Date.now()), 30_000);
onScopeDispose(() => clearInterval(clock));

const eventQ = useEvent(orgId, eventId);
const venues = useVenues(orgId);
const avKey = computed(() => ['org', orgId.value, 'availability', eventId.value] as const);
const avQ = useQuery({
  queryKey: avKey,
  enabled: () => Boolean(orgId.value) && eventQ.isSuccess.value,
  queryFn: () =>
    fetchAvailability(orgId.value ?? '', eventId.value, qc.getQueryData<AvailabilityState>(avKey.value)),
  refetchOnWindowFocus: false,
  retry: false,
});
usePolling(
  () => void avQ.refetch(),
  AVAILABILITY_POLL_MS,
  () => Boolean(orgId.value) && eventQ.isSuccess.value,
);

const event = computed(() => eventQ.data.value?.event);
const venue = computed(() => venues.data.value?.find((v) => v.id === event.value?.venueId));
const av = computed(() => avQ.data.value?.data);
const mode = computed(() =>
  av.value && event.value ? bookingMode(av.value, event.value, now.value) : 'none',
);
const seats = ref(1);
const dialogOpen = ref(false);
const b17 = qaBug('B17') ? { 'aria-labelledby': 'qa-b17-empty' } : {};
const bookLabel = computed(() => (qaBug('B19') ? translate('en', 'event.book') : t('event.book')));

function onSeats(e: Event) {
  seats.value = Math.min(6, Math.max(1, Number((e.target as HTMLInputElement).value) || 1));
}
function onBooked() {
  void qc.invalidateQueries({ queryKey: avKey.value });
  void qc.invalidateQueries({ queryKey: ['org', orgId.value, 'my-bookings'] });
  void qc.invalidateQueries({ queryKey: ['org', orgId.value, 'events'] }); // agenda seat counts
}
</script>

<template>
  <ProblemAlert v-if="eventQ.isError.value" :error="eventQ.error.value" />
  <p v-else-if="!event" aria-busy="true">
    {{ t('app.loading') }}
  </p>
  <article v-else aria-labelledby="event-title-h">
    <h1 id="event-title-h" v-testid="'event-title'">
      {{ event.title }}
    </h1>
    <dl class="facts">
      <div>
        <dt>{{ t('event.when') }}</dt>
        <dd>
          <time v-testid="'event-when'" :datetime="event.start">
            {{ formatDateTime(event.start, qaBug('B16') ? 'UTC' : venue?.timezone) }}
          </time>
          <span v-if="venue" class="muted"> · {{ t('event.timeZone', { tz: venue.timezone }) }}</span>
        </dd>
      </div>
      <div>
        <dt>{{ t('event.where') }}</dt>
        <dd>
          <p v-testid="'event-venue'">
            {{ venue ? `${venue.name}${venue.address ? ` — ${venue.address}` : ''}` : '…' }}
          </p>
        </dd>
      </div>
    </dl>
    <p v-if="event.description">
      {{ event.description }}
    </p>
    <ProblemAlert v-if="avQ.isError.value" :error="avQ.error.value" />
    <section
      v-testid="'availability'"
      aria-labelledby="availability-h"
      aria-live="polite"
      :data-seats-available="av?.seatsAvailable ?? ''"
      :data-seats-taken="av?.seatsTaken ?? ''"
      :data-capacity="av?.capacity ?? ''"
      :data-waitlist-taken="av?.waitlistTaken ?? ''"
      class="panel"
    >
      <h2 id="availability-h">
        {{ t('event.availabilityLabel') }}
      </h2>
      <template v-if="av">
        <p class="big">
          {{ t('event.available', { count: av.seatsAvailable, capacity: av.capacity }) }}
        </p>
        <p v-if="av.waitlistEnabled">
          {{ t('event.waitlistCount', { count: av.waitlistTaken }) }}
        </p>
        <p class="hint">
          {{ t('event.autoRefresh') }}
        </p>
      </template>
      <p v-else>
        {{ t('app.loading') }}
      </p>
    </section>
    <div v-if="org" class="booking-bar">
      <label>
        {{ t('event.capacity') }}
        <input v-testid="'seats-input'" type="number" min="1" max="6" :value="seats" @change="onSeats" />
      </label>
      <button
        v-if="mode === 'waitlist'"
        v-testid="'waitlist-button'"
        type="button"
        class="btn btn-secondary"
        @click="dialogOpen = true"
      >
        {{ t('event.joinWaitlist') }}
      </button>
      <button
        v-else
        v-testid="'book-button'"
        type="button"
        class="btn btn-primary"
        :disabled="mode !== 'book'"
        v-bind="b17"
        @click="dialogOpen = true"
      >
        {{ bookLabel }}<span v-if="qaBug('B17')" id="qa-b17-empty" hidden />
      </button>
      <p v-if="mode === 'none' && av" v-testid="'not-bookable'" role="status">
        {{ t('event.notBookable') }}
      </p>
    </div>
    <BookingDialog
      v-if="dialogOpen && org"
      :org-id="org.id"
      :event="event"
      :seats="seats"
      @close="dialogOpen = false"
      @booked="onBooked"
    />
  </article>
</template>
