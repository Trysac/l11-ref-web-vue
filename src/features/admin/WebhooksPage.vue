<script setup lang="ts">
// Webhook subscriptions (R9): list and create. The signing secret lives only in this component's
// memory: shown once, never stored.
import { useQueryClient } from '@tanstack/vue-query';
import { useForm } from 'vee-validate';
import { computed, ref } from 'vue';
import { RouterLink } from 'vue-router';
import FormField from '../../components/FormField.vue';
import ProblemAlert from '../../components/ProblemAlert.vue';
import { useAuth } from '../../composables/useAuth';
import { useLocale } from '../../i18n';
import { api, unwrap } from '../../lib/api/client';
import { specSchema } from '../../lib/forms';
import { WebhookSubscriptionCreate } from '../manage/validators';
import { EVENT_TYPES, useWebhooks, type EventType } from './webhooks';

interface WebhookForm {
  url: string;
  events: EventType[];
}
const toBody = (v: WebhookForm) => ({ url: v.url.trim(), events: v.events });

const { t } = useLocale();
const { org } = useAuth();
const qc = useQueryClient();
const orgId = computed(() => org.value?.id);
const hooks = useWebhooks(orgId);
const open = ref(false);
const secret = ref<string | null>(null);
const error = ref<unknown>(null);
const { defineField, errors, handleSubmit, isSubmitting, resetForm } = useForm<WebhookForm>({
  validationSchema: specSchema(WebhookSubscriptionCreate, toBody),
  initialValues: { url: '', events: [] },
});
const [url] = defineField('url');
const [events] = defineField('events');

const submit = handleSubmit(async (v) => {
  error.value = null;
  try {
    const created = (await unwrap(
      api.POST('/api/v1/orgs/{orgId}/webhooks', {
        params: { path: { orgId: orgId.value ?? '' } },
        body: toBody(v),
      }),
    )) as { secret?: string };
    secret.value = created.secret ?? null;
    resetForm({ values: { url: '', events: [] } });
    open.value = false;
    await qc.invalidateQueries({ queryKey: ['org', orgId.value, 'webhooks'] });
  } catch (e) {
    error.value = e;
  }
});
</script>

<template>
  <section aria-labelledby="wh-title">
    <div class="row between">
      <h1 id="wh-title">
        {{ t('webhooks.title') }}
      </h1>
      <button v-testid="'new-webhook'" type="button" class="btn btn-primary" @click="open = true">
        {{ t('webhooks.newSubscription') }}
      </button>
    </div>
    <div v-if="secret" class="alert alert-warn">
      <p>{{ t('webhooks.secretShownOnce') }}</p>
      <p>
        <strong id="wh-secret-label">{{ t('webhooks.secret') }}</strong>:
        <output v-testid="'webhook-secret'" aria-labelledby="wh-secret-label" class="mono">{{
          secret
        }}</output>
      </p>
    </div>
    <form
      v-if="open"
      v-testid="'webhook-form'"
      aria-labelledby="wh-form-title"
      class="panel"
      novalidate
      @submit.prevent="submit"
    >
      <h2 id="wh-form-title">
        {{ t('webhooks.newSubscription') }}
      </h2>
      <ProblemAlert v-if="error !== null" :error="error" />
      <FormField v-slot="p" :label="t('webhooks.fieldUrl')" :error="errors.url">
        <input v-bind="p" v-model="url" v-testid="'webhook-field-url'" type="url" />
      </FormField>
      <fieldset v-testid="'webhook-field-events'" class="field">
        <legend>{{ t('webhooks.fieldEvents') }}</legend>
        <label v-for="et in EVENT_TYPES" :key="et" class="check">
          <input v-model="events" type="checkbox" :value="et" />
          <code>{{ et }}</code>
        </label>
        <p v-if="errors.events" class="field-error">
          {{ t(errors.events) }}
        </p>
      </fieldset>
      <div class="row">
        <button
          v-testid="'webhook-form-submit'"
          type="submit"
          class="btn btn-primary"
          :disabled="isSubmitting"
        >
          {{ t('app.save') }}
        </button>
        <button type="button" class="btn btn-ghost" @click="open = false">
          {{ t('app.cancel') }}
        </button>
      </div>
    </form>
    <ProblemAlert v-if="hooks.isError.value" :error="hooks.error.value" />
    <div class="table-wrap">
      <table v-testid="'webhooks-table'" class="table">
        <caption>
          {{
            t('webhooks.subscriptionsCaption')
          }}
        </caption>
        <thead>
          <tr>
            <th scope="col">
              {{ t('webhooks.fieldUrl') }}
            </th>
            <th scope="col">
              {{ t('webhooks.fieldEvents') }}
            </th>
            <th scope="col">
              {{ t('webhooks.fieldActive') }}
            </th>
            <th scope="col">
              {{ t('webhooks.deliveriesTitle') }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="h in hooks.data.value ?? []"
            :key="h.id"
            v-testid="'webhook-row'"
            :data-webhook-id="h.id"
          >
            <td class="mono">
              {{ h.url }}
            </td>
            <td>{{ h.events.length }}</td>
            <td>{{ h.active ? t('app.yes') : t('app.no') }}</td>
            <td>
              <RouterLink
                v-testid="'webhook-deliveries-link'"
                :to="`/webhooks/${encodeURIComponent(h.id)}/deliveries`"
              >
                {{ t('webhooks.deliveriesTitle') }}
              </RouterLink>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
