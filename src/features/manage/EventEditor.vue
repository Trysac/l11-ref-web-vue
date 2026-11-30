<script setup lang="ts">
// Create/edit event form (R8): VeeValidate over the spec's EventCreate schema, local wall time in
// the venue's zone converted to UTC, and If-Match on edit. A 412 shows what changed on the server
// and lets the owner discard their edits or overwrite with what the form holds now.
import { useForm } from 'vee-validate';
import { computed, ref } from 'vue';
import FormField from '../../components/FormField.vue';
import ProblemAlert from '../../components/ProblemAlert.vue';
import { useFeedback } from '../../composables/useFeedback';
import { useLocale } from '../../i18n';
import { api, unwrap } from '../../lib/api/client';
import { specSchema } from '../../lib/forms';
import { toProblem } from '../../lib/problems';
import { qaBug } from '../../lib/qaBugs';
import { utcToZonedLocal, zonedLocalToUtc } from '../../lib/time';
import type { AforoEvent, Venue } from '../events/data';
import { EventCreate } from './validators';

interface EventForm {
  title: string;
  venueId: string;
  start: string;
  end: string;
  capacity: string;
  waitlistEnabled: boolean;
  cancellationHours: string;
}

const props = defineProps<{
  orgId: string;
  venues: Venue[];
  editing: { event: AforoEvent; etag: string } | null;
}>();
const emit = defineEmits<{ done: [created?: AforoEvent] }>();
const { t } = useLocale();
const { toast } = useFeedback();

const tz = computed(() => props.venues.find((v) => v.id === props.editing?.event.venueId)?.timezone ?? 'UTC');
function toBody(v: EventForm) {
  const zone = props.venues.find((x) => x.id === v.venueId)?.timezone ?? 'UTC';
  return {
    venueId: v.venueId,
    title: v.title.trim(),
    start: zonedLocalToUtc(v.start, zone),
    end: zonedLocalToUtc(v.end, zone),
    capacity: Number(v.capacity),
    waitlistEnabled: v.waitlistEnabled,
    cancellationWindowMinutes: Math.round(Number(v.cancellationHours) * 60),
  };
}
type Body = ReturnType<typeof toBody>;
const formValues = (e: AforoEvent): EventForm => ({
  title: e.title,
  venueId: e.venueId,
  start: utcToZonedLocal(e.start, tz.value),
  end: utcToZonedLocal(e.end, tz.value),
  capacity: String(e.capacity),
  waitlistEnabled: e.waitlistEnabled,
  cancellationHours: String(e.cancellationWindowMinutes / 60),
});

const { defineField, errors, handleSubmit, isSubmitting, resetForm } = useForm<EventForm>({
  validationSchema: specSchema<EventForm, Body>(EventCreate, toBody, {
    cancellationWindowMinutes: 'cancellationHours',
  }),
  initialValues: props.editing
    ? formValues(props.editing.event)
    : {
        title: '',
        venueId: props.venues[0]?.id ?? '',
        start: '',
        end: '',
        capacity: '20',
        waitlistEnabled: false,
        cancellationHours: '2',
      },
});
const [title] = defineField('title');
const [venueId] = defineField('venueId');
const [start] = defineField('start');
const [end] = defineField('end');
const [capacity] = defineField('capacity');
const [cancellationHours] = defineField('cancellationHours');
const [waitlistEnabled] = defineField('waitlistEnabled');

const error = ref<unknown>(null);
const conflict = ref<{ mine: Body; theirs: AforoEvent } | null>(null);
// The version this form edits: starts with the loaded ETag, moves to the server's after a 412.
const etag = ref<string | null>(props.editing?.etag ?? null);
const CONFLICT_FIELDS = ['title', 'start', 'end', 'capacity', 'waitlistEnabled'] as const;
const changed = computed(() =>
  conflict.value
    ? CONFLICT_FIELDS.filter((k) => String(conflict.value!.mine[k]) !== String(conflict.value!.theirs[k]))
    : [],
);

async function save(body: Body) {
  error.value = null;
  let created: AforoEvent | undefined;
  try {
    if (!props.editing) {
      created = (await unwrap(
        api.POST('/api/v1/orgs/{orgId}/events', { params: { path: { orgId: props.orgId } }, body }),
      )) as AforoEvent;
    } else {
      const { venueId: _venue, ...patch } = body;
      void _venue;
      const id = props.editing.event.id;
      const { response } = await api.PATCH('/api/v1/orgs/{orgId}/events/{eventId}', {
        params: {
          path: { orgId: props.orgId, eventId: id },
          header: { 'If-Match': etag.value ?? props.editing.etag },
        },
        body: patch,
      });
      // B14 (QA build only): a 412 falls through to a generic error, no conflict view.
      if (response.status === 412 && !qaBug('B14')) {
        const fresh = await api.GET('/api/v1/orgs/{orgId}/events/{eventId}', {
          params: { path: { orgId: props.orgId, eventId: id } },
        });
        if (!fresh.response.ok || !fresh.data) throw await toProblem(fresh.response);
        // Later submits (main form or "save" here) target the version just shown: no 412 loop.
        etag.value = fresh.response.headers.get('ETag');
        conflict.value = { mine: body, theirs: fresh.data as AforoEvent };
        return;
      }
      if (!response.ok) throw await toProblem(response);
    }
    conflict.value = null;
    toast(t('manage.saved'));
    emit('done', created);
  } catch (e) {
    error.value = e;
  }
}

const submit = handleSubmit((v) => save(toBody(v)));
function discardMine() {
  if (!conflict.value) return;
  resetForm({ values: formValues(conflict.value.theirs) });
  conflict.value = null;
}
</script>

<template>
  <form
    v-testid="'event-form'"
    aria-labelledby="event-form-title"
    class="panel"
    novalidate
    @submit.prevent="submit"
  >
    <h2 id="event-form-title">
      {{ editing ? `${t('app.edit')}: ${editing.event.title}` : t('manage.newEvent') }}
    </h2>
    <ProblemAlert v-if="error !== null" :error="error" />
    <div v-if="conflict" class="alert alert-warn" role="alert">
      <p>{{ t('manage.conflict') }}</p>
      <table class="table compact">
        <tbody>
          <tr v-for="k in changed" :key="k">
            <th scope="row">
              {{ k }}
            </th>
            <td>{{ String(conflict.theirs[k]) }}</td>
            <td>{{ String(conflict.mine[k]) }}</td>
          </tr>
        </tbody>
      </table>
      <div class="row">
        <!-- Discard my edits and load the server's version into the form. -->
        <button type="button" class="btn btn-ghost" @click="discardMine">
          {{ t('app.cancel') }}
        </button>
        <!-- Overwrite with what the form holds now (edits made after the 412 included). -->
        <button type="button" class="btn btn-danger" @click="submit">
          {{ t('app.save') }}
        </button>
      </div>
    </div>
    <FormField v-slot="p" :label="t('manage.fieldTitle')" :error="errors.title">
      <input v-bind="p" v-model="title" v-testid="'event-field-title'" />
    </FormField>
    <FormField v-slot="p" :label="t('manage.fieldVenue')" :error="errors.venueId">
      <select v-bind="p" v-model="venueId" v-testid="'event-field-venue'" :disabled="Boolean(editing)">
        <option v-for="v in venues" :key="v.id" :value="v.id">
          {{ v.name }}
        </option>
      </select>
    </FormField>
    <div class="grid-2">
      <FormField v-slot="p" :label="t('manage.fieldStartsAt')" :error="errors.start">
        <input v-bind="p" v-model="start" v-testid="'event-field-start'" type="datetime-local" />
      </FormField>
      <FormField v-slot="p" :label="t('manage.fieldEndsAt')" :error="errors.end">
        <input v-bind="p" v-model="end" v-testid="'event-field-end'" type="datetime-local" />
      </FormField>
    </div>
    <FormField v-slot="p" :label="t('manage.fieldCapacity')" :error="errors.capacity">
      <input
        v-bind="p"
        v-model="capacity"
        v-testid="'event-field-capacity'"
        type="number"
        min="1"
        max="10000"
      />
    </FormField>
    <FormField v-slot="p" :label="t('manage.fieldCancellationWindow')" :error="errors.cancellationHours">
      <input v-bind="p" v-model="cancellationHours" type="number" min="0" max="168" step="0.5" />
    </FormField>
    <label class="check">
      <input v-model="waitlistEnabled" v-testid="'event-field-waitlist'" type="checkbox" />
      {{ t('manage.fieldWaitlist') }}
    </label>
    <div class="row">
      <button v-testid="'event-form-submit'" type="submit" class="btn btn-primary" :disabled="isSubmitting">
        {{ t('app.save') }}
      </button>
      <button type="button" class="btn btn-ghost" @click="emit('done')">
        {{ t('app.cancel') }}
      </button>
    </div>
  </form>
</template>
