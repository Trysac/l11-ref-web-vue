<script setup lang="ts">
// Booking confirmation (R5): one Idempotency-Key per dialog, reused by every retry, shown with the
// attempts so the member can see why a retry never books twice.
import { onMounted, ref } from 'vue';
import ProblemAlert from '../../components/ProblemAlert.vue';
import { useIdempotentMutation } from '../../composables/useIdempotentMutation';
import { useLocale } from '../../i18n';
import { api } from '../../lib/api/client';
import { NetworkError, ProblemError, toProblem } from '../../lib/problems';
import { qaBug } from '../../lib/qaBugs';
import { RetryableError, shownPosition, type Booking } from './booking';
import type { AforoEvent } from './data';

const props = defineProps<{ orgId: string; event: AforoEvent; seats: number }>();
const emit = defineEmits<{ close: []; booked: [] }>();
const { t } = useLocale();
const dialog = ref<HTMLDialogElement | null>(null);

type State =
  | { kind: 'idle' | 'sending' | 'retry' }
  | { kind: 'done'; booking: Booking }
  | { kind: 'problem'; error: unknown };
const state = ref<State>({ kind: 'idle' });
const attempts = ref<{ at: string; outcome: string }[]>([]);
const shownKey = ref('');

const booking = useIdempotentMutation(async (seats: number, key: string): Promise<Booking> => {
  shownKey.value = key;
  const { data, response } = await api.POST('/api/v1/orgs/{orgId}/events/{eventId}/bookings', {
    params: { path: { orgId: props.orgId, eventId: props.event.id }, header: { 'Idempotency-Key': key } },
    body: { seats },
  });
  if (response.status >= 500) throw new RetryableError(`HTTP ${response.status}`);
  if (!response.ok) {
    const problem = await toProblem(response);
    // The first attempt with this key is still running server-side: retrying is safe (RN-05).
    if (problem.code === 'idempotency-in-progress') throw new RetryableError(`HTTP ${response.status}`);
    throw problem;
  }
  return data as Booking;
});

onMounted(() => {
  if (dialog.value && !dialog.value.open) dialog.value.showModal();
});

async function send() {
  if (qaBug('B15')) booking.newIntent(); // B15 (QA build only): a new key per click
  state.value = { kind: 'sending' };
  const at = new Date().toISOString();
  try {
    const b = await booking.mutateAsync(props.seats);
    attempts.value.push({ at, outcome: 'HTTP 201' });
    state.value = { kind: 'done', booking: b };
    emit('booked');
  } catch (e) {
    if (!(e instanceof ProblemError)) {
      const outcome =
        e instanceof RetryableError ? e.outcome : e instanceof NetworkError ? 'network error' : 'error';
      attempts.value.push({ at, outcome });
      state.value = { kind: 'retry' };
      return;
    }
    attempts.value.push({ at, outcome: `HTTP ${e.status}` });
    state.value = { kind: 'problem', error: e };
    if (qaBug('B18')) (document.activeElement as HTMLElement | null)?.blur(); // B18: focus lost
  }
}

function close() {
  dialog.value?.close();
  emit('close');
}
</script>

<template>
  <dialog
    ref="dialog"
    v-testid="'booking-dialog'"
    aria-labelledby="booking-title"
    aria-describedby="booking-body"
    class="dialog"
    @cancel.prevent="close"
  >
    <h2 id="booking-title">
      {{ t('booking.confirmTitle') }}
    </h2>
    <p id="booking-body">
      {{ t('booking.confirmBody', { event: event.title }) }}
    </p>
    <p class="hint">
      {{ t('booking.retrySafe') }}
    </p>
    <ProblemAlert v-if="state.kind === 'problem'" :error="state.error" />
    <div
      v-if="state.kind === 'done'"
      v-testid="'booking-result'"
      role="status"
      :data-booking-id="state.booking.id"
      :data-booking-status="state.booking.status"
      class="alert alert-success"
    >
      <p>
        {{
          state.booking.status === 'waitlisted'
            ? t('booking.waitlisted', { position: shownPosition(state.booking) })
            : t('booking.confirmed')
        }}
      </p>
      <p class="muted">
        {{ t('booking.reference') }}: <code>{{ state.booking.id }}</code>
      </p>
    </div>
    <div v-else class="row end">
      <button type="button" class="btn btn-ghost" @click="close">
        {{ t('app.cancel') }}
      </button>
      <button
        v-if="state.kind === 'retry'"
        v-testid="'booking-retry'"
        type="button"
        class="btn btn-primary"
        @click="send"
      >
        {{ t('app.retry') }}
      </button>
      <button
        v-else
        v-testid="'booking-confirm'"
        type="button"
        class="btn btn-primary"
        :disabled="state.kind === 'sending' && !qaBug('B15')"
        @click="send"
      >
        {{ t('booking.confirm') }}
      </button>
    </div>
    <details v-if="attempts.length > 0" class="what-happened" :open="state.kind === 'retry'">
      <summary>Idempotency-Key</summary>
      <p>
        <code>{{ shownKey }}</code>
      </p>
      <ol>
        <li v-for="(a, i) in attempts" :key="i">
          <time :datetime="a.at">{{ a.at.slice(11, 19) }}</time> — {{ a.outcome }}
        </li>
      </ol>
    </details>
    <div v-if="state.kind === 'done'" class="row end">
      <button type="button" class="btn btn-primary" @click="close">
        {{ t('app.close') }}
      </button>
    </div>
  </dialog>
</template>
