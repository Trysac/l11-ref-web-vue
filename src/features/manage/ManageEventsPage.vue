<script setup lang="ts">
// Owner's event table (R8): create, edit (If-Match + 412 view), publish and cancel.
import { useMutation, useQueryClient } from '@tanstack/vue-query';
import { computed, ref } from 'vue';
import ProblemAlert from '../../components/ProblemAlert.vue';
import { useAuth } from '../../composables/useAuth';
import { useFeedback } from '../../composables/useFeedback';
import { useLocale } from '../../i18n';
import { api, unwrap } from '../../lib/api/client';
import { toProblem } from '../../lib/problems';
import { useAllEvents, useVenues, type AforoEvent } from '../events/data';
import EventEditor from './EventEditor.vue';

const { t, formatDateTime } = useLocale();
const { org } = useAuth();
const { confirm, toast } = useFeedback();
const qc = useQueryClient();
const orgId = computed(() => org.value?.id ?? '');
const events = useAllEvents(orgId);
const venues = useVenues(orgId);
const form = ref<null | 'new' | { event: AforoEvent; etag: string }>(null);
const loadError = ref<unknown>(null);
// Owner changes show up everywhere in the organization: this table, the agenda, any open detail.
const refresh = () => void qc.invalidateQueries({ queryKey: ['org', orgId.value] });

const publish = useMutation({
  mutationFn: (e: AforoEvent) =>
    unwrap(
      api.POST('/api/v1/orgs/{orgId}/events/{eventId}/publish', {
        params: { path: { orgId: orgId.value, eventId: e.id } },
      }),
    ),
  onSuccess: () => {
    toast(t('manage.published'));
    refresh();
  },
});
const cancel = useMutation({
  mutationFn: (e: AforoEvent) =>
    unwrap(
      api.POST('/api/v1/orgs/{orgId}/events/{eventId}/cancel', {
        params: { path: { orgId: orgId.value, eventId: e.id } },
      }),
    ),
  onSuccess: () => {
    toast(t('manage.eventCancelled'));
    refresh();
  },
});

async function edit(e: AforoEvent) {
  loadError.value = null;
  const { data, response } = await api.GET('/api/v1/orgs/{orgId}/events/{eventId}', {
    params: { path: { orgId: orgId.value, eventId: e.id } },
  });
  if (!response.ok || !data) {
    loadError.value = await toProblem(response);
    return;
  }
  form.value = { event: data as AforoEvent, etag: response.headers.get('ETag') ?? '' };
}
async function onCancel(e: AforoEvent) {
  if (await confirm({ title: t('manage.cancelEventConfirm'), accept: t('manage.cancelEvent') }))
    cancel.mutate(e);
}
function onDone(created?: AforoEvent) {
  form.value = null;
  // Show the new row now; the refetch below then replaces the list with the server's.
  if (created)
    qc.setQueryData<AforoEvent[]>(['org', orgId.value, 'events-all'], (list) => [...(list ?? []), created]);
  refresh();
}

const venueName = computed(() => new Map((venues.data.value ?? []).map((v) => [v.id, v.name])));
const rows = computed(() => [...(events.data.value ?? [])].sort((a, b) => a.start.localeCompare(b.start)));
const editable = (e: AforoEvent) => e.status === 'draft' || e.status === 'published';
const problem = computed(
  () => events.error.value ?? publish.error.value ?? cancel.error.value ?? loadError.value ?? null,
);
</script>

<template>
  <section aria-labelledby="me-title">
    <div class="row between">
      <h1 id="me-title">
        {{ t('manage.eventsTitle') }}
      </h1>
      <button v-testid="'new-event'" type="button" class="btn btn-primary" @click="form = 'new'">
        {{ t('manage.newEvent') }}
      </button>
    </div>
    <EventEditor
      v-if="form && venues.data.value"
      :key="form === 'new' ? 'new' : form.event.id"
      :org-id="orgId"
      :venues="venues.data.value"
      :editing="form === 'new' ? null : form"
      @done="onDone"
    />
    <ProblemAlert v-if="problem" :error="problem" />
    <div class="table-wrap">
      <table v-testid="'events-table'" class="table">
        <caption>
          {{
            t('manage.eventsCaption', { org: org?.name ?? '' })
          }}
        </caption>
        <thead>
          <tr>
            <th scope="col">
              {{ t('manage.fieldTitle') }}
            </th>
            <th scope="col">
              {{ t('manage.fieldStartsAt') }}
            </th>
            <th scope="col">
              {{ t('manage.fieldVenue') }}
            </th>
            <th scope="col">
              {{ t('manage.fieldCapacity') }}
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
            v-for="e in rows"
            :key="e.id"
            v-testid="'event-row'"
            :data-event-id="e.id"
            :data-status="e.status"
          >
            <td>{{ e.title }}</td>
            <td>
              <time :datetime="e.start">{{ formatDateTime(e.start) }}</time>
            </td>
            <td>{{ venueName.get(e.venueId) ?? '—' }}</td>
            <td>{{ e.seatsTaken }}/{{ e.capacity }}</td>
            <td>
              {{
                e.status === 'published'
                  ? t('agenda.seatsLeft', { count: e.capacity - e.seatsTaken })
                  : t(`agenda.${e.status}`)
              }}
            </td>
            <td class="actions">
              <button v-if="editable(e)" type="button" class="btn btn-ghost" @click="edit(e)">
                {{ t('app.edit') }}
              </button>
              <button
                v-if="e.status === 'draft'"
                v-testid="'event-publish'"
                type="button"
                class="btn btn-secondary"
                @click="publish.mutate(e)"
              >
                {{ t('manage.publish') }}
              </button>
              <button
                v-if="editable(e)"
                v-testid="'event-cancel'"
                type="button"
                class="btn btn-danger"
                @click="onCancel(e)"
              >
                {{ t('manage.cancelEvent') }}
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
