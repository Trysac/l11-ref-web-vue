<script setup lang="ts">
// Audit log (R9). The API filters by resource; the action filter is exact and applied on the
// loaded pages (newest first, up to MAX_PAGES × 100 entries). The filter lives in the URL.
import { useQuery } from '@tanstack/vue-query';
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import ProblemAlert from '../../components/ProblemAlert.vue';
import { useAuth } from '../../composables/useAuth';
import { useLocale } from '../../i18n';
import { api, unwrap } from '../../lib/api/client';
import type { components } from '../../lib/api/schema';

type AuditEntry = components['schemas']['AuditEntry'];
const MAX_PAGES = 10;

const { t, formatDateTime } = useLocale();
const { org } = useAuth();
const route = useRoute();
const router = useRouter();
const orgId = computed(() => org.value?.id ?? '');
const action = computed(() => (typeof route.query.action === 'string' ? route.query.action : ''));
const draft = ref(action.value);
watch(action, (a) => (draft.value = a));

const audit = useQuery({
  queryKey: computed(() => ['org', orgId.value, 'audit'] as const),
  enabled: () => Boolean(orgId.value),
  retry: false,
  queryFn: async () => {
    const out: AuditEntry[] = [];
    let cursor: string | undefined;
    for (let i = 0; i < MAX_PAGES; i++) {
      const page = await unwrap(
        api.GET('/api/v1/orgs/{orgId}/audit', {
          params: { path: { orgId: orgId.value }, query: { limit: 100, ...(cursor ? { cursor } : {}) } },
        }),
      );
      out.push(...page.data);
      if (!page.nextCursor) break;
      cursor = page.nextCursor;
    }
    return out;
  },
});
const rows = computed(() =>
  (audit.data.value ?? []).filter((e) => !action.value || e.action === action.value),
);
// Actions by type in the loaded pages; bars are decorative, counts are text.
const bars = computed(() => {
  const counts = new Map<string, number>();
  for (const e of audit.data.value ?? []) counts.set(e.action, (counts.get(e.action) ?? 0) + 1);
  const max = Math.max(1, ...counts.values());
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([name, count]) => ({ name, count, pct: Math.round((count / max) * 100) }));
});

function onFilter() {
  const a = draft.value.trim();
  void router.push({ path: '/audit', query: a ? { action: a } : {} });
}
</script>

<template>
  <ProblemAlert v-if="audit.isError.value" :error="audit.error.value" />
  <section v-else aria-labelledby="audit-title">
    <h1 id="audit-title">
      {{ t('audit.title') }}
    </h1>
    <form class="filters" role="search" :aria-label="t('audit.filterAction')" @submit.prevent="onFilter">
      <label class="grow">
        {{ t('audit.filterAction') }}
        <input v-model="draft" v-testid="'audit-filter-action'" placeholder="booking.create" />
      </label>
    </form>
    <div class="table-wrap">
      <table v-testid="'audit-table'" class="table">
        <caption>
          {{
            t('audit.tableCaption', { org: org?.name ?? '' })
          }}
        </caption>
        <thead>
          <tr>
            <th scope="col">
              {{ t('audit.colTime') }}
            </th>
            <th scope="col">
              {{ t('audit.colActor') }}
            </th>
            <th scope="col">
              {{ t('audit.colAction') }}
            </th>
            <th scope="col">
              {{ t('audit.colTarget') }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="e in rows"
            :key="e.id"
            v-testid="'audit-row'"
            :data-action="e.action"
            :data-resource-id="e.resourceId"
            :data-actor-id="e.actorId ?? ''"
          >
            <td>
              <time :datetime="e.at">{{ formatDateTime(e.at) }}</time>
            </td>
            <td class="mono">
              {{ e.actorId ?? 'system' }}
            </td>
            <td class="mono">
              {{ e.action }}
            </td>
            <td class="mono">{{ e.resourceType }}/{{ e.resourceId }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <figure class="panel audit-chart" aria-labelledby="audit-chart-caption">
      <figcaption id="audit-chart-caption">
        {{ t('audit.colAction') }}
      </figcaption>
      <ul>
        <li v-for="b in bars" :key="b.name">
          <span class="mono">{{ b.name }}</span>
          <span class="bar" aria-hidden="true" :style="{ inlineSize: `${b.pct}%` }" />
          <span>{{ b.count }}</span>
        </li>
      </ul>
    </figure>
  </section>
</template>
