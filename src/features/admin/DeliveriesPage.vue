<script setup lang="ts">
// Deliveries of one webhook (R9), newest first, with redeliver.
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import ProblemAlert from '../../components/ProblemAlert.vue';
import { useAuth } from '../../composables/useAuth';
import { useFeedback } from '../../composables/useFeedback';
import { useLocale } from '../../i18n';
import { api, unwrap } from '../../lib/api/client';
import { toProblem } from '../../lib/problems';
import { fetchAll } from '../events/data';
import { STATUS_KEY, useWebhooks } from './webhooks';

const { t, formatDateTime } = useLocale();
const { org } = useAuth();
const { toast } = useFeedback();
const qc = useQueryClient();
const route = useRoute();
const orgId = computed(() => org.value?.id ?? '');
const webhookId = computed(() => String(route.params.webhookId ?? ''));
const hooks = useWebhooks(orgId);
const hook = computed(() => hooks.data.value?.find((h) => h.id === webhookId.value));
const key = computed(() => ['org', orgId.value, 'deliveries', webhookId.value] as const);
const deliveries = useQuery({
  queryKey: key,
  enabled: () => Boolean(orgId.value && webhookId.value),
  queryFn: () =>
    fetchAll((cursor) =>
      unwrap(
        api.GET('/api/v1/orgs/{orgId}/webhooks/{webhookId}/deliveries', {
          params: {
            path: { orgId: orgId.value, webhookId: webhookId.value },
            query: { limit: 100, ...(cursor ? { cursor } : {}) },
          },
        }),
      ),
    ),
});
const redeliver = useMutation({
  mutationFn: async (deliveryId: string) => {
    const r = await api.POST('/api/v1/orgs/{orgId}/webhooks/{webhookId}/deliveries/{deliveryId}/redeliver', {
      params: { path: { orgId: orgId.value, webhookId: webhookId.value, deliveryId } },
    });
    if (!r.response.ok) throw await toProblem(r.response);
  },
  onSuccess: () => {
    toast(t('webhooks.redeliver'));
    void qc.invalidateQueries({ queryKey: key.value });
  },
});
const rows = computed(() =>
  [...(deliveries.data.value ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
);
const problem = computed(() => deliveries.error.value ?? redeliver.error.value ?? null);
</script>

<template>
  <section aria-labelledby="dl-title">
    <p>
      <RouterLink to="/webhooks">← {{ t('webhooks.title') }}</RouterLink>
    </p>
    <h1 id="dl-title">
      {{ t('webhooks.deliveriesTitle') }}
    </h1>
    <ProblemAlert v-if="problem" :error="problem" />
    <div class="table-wrap">
      <table v-testid="'deliveries-table'" class="table">
        <caption>
          {{
            t('webhooks.deliveriesCaption', { url: hook?.url ?? '' })
          }}
        </caption>
        <thead>
          <tr>
            <th scope="col">
              {{ t('webhooks.colEvent') }}
            </th>
            <th scope="col">
              {{ t('webhooks.colStatus') }}
            </th>
            <th scope="col">
              {{ t('webhooks.colAttempts') }}
            </th>
            <th scope="col">
              {{ t('webhooks.colLastAttempt') }}
            </th>
            <th scope="col">
              {{ t('webhooks.colResponse') }}
            </th>
            <th scope="col">
              {{ t('myBookings.colActions') }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="d in rows"
            :key="d.id"
            v-testid="'delivery-row'"
            :data-delivery-id="d.id"
            :data-status="d.status"
            :data-event-type="d.eventType"
            :data-attempts="d.attempts"
          >
            <td class="mono">
              {{ d.eventType }}
            </td>
            <td>{{ t(`webhooks.deliveryStatus.${STATUS_KEY[d.status] ?? 'pending'}`) }}</td>
            <td>{{ d.attempts }}</td>
            <td>{{ d.lastAttemptAt ? formatDateTime(d.lastAttemptAt) : '—' }}</td>
            <td>{{ d.responseStatus ?? '—' }}</td>
            <td>
              <button
                v-testid="'delivery-redeliver'"
                type="button"
                class="btn btn-secondary"
                :disabled="redeliver.isPending.value"
                @click="redeliver.mutate(d.id)"
              >
                {{ t('webhooks.redeliver') }}
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
