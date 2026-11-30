<script setup lang="ts">
// Owner's venues (R8): list and create, validated with the spec's VenueCreate schema.
import { useQueryClient } from '@tanstack/vue-query';
import { useForm } from 'vee-validate';
import { computed, ref } from 'vue';
import FormField from '../../components/FormField.vue';
import ProblemAlert from '../../components/ProblemAlert.vue';
import { useAuth } from '../../composables/useAuth';
import { useFeedback } from '../../composables/useFeedback';
import { useLocale } from '../../i18n';
import { api, unwrap } from '../../lib/api/client';
import { specSchema } from '../../lib/forms';
import { timeZones } from '../../lib/time';
import { useVenues } from '../events/data';
import { VenueCreate } from './validators';

interface VenueForm {
  name: string;
  address: string;
  timezone: string;
}
const toBody = (v: VenueForm) => ({
  name: v.name.trim(),
  address: v.address.trim() || null,
  timezone: v.timezone,
});

const { t } = useLocale();
const { org } = useAuth();
const { toast } = useFeedback();
const qc = useQueryClient();
const orgId = computed(() => org.value?.id ?? '');
const venues = useVenues(orgId);
const zones = timeZones();
const open = ref(false);
const error = ref<unknown>(null);
const initialValues: VenueForm = { name: '', address: '', timezone: 'America/Lima' };
const { defineField, errors, handleSubmit, isSubmitting, resetForm } = useForm<VenueForm>({
  validationSchema: specSchema(VenueCreate, toBody),
  initialValues,
});
const [name] = defineField('name');
const [address] = defineField('address');
const [timezone] = defineField('timezone');

const submit = handleSubmit(async (v) => {
  error.value = null;
  try {
    await unwrap(
      api.POST('/api/v1/orgs/{orgId}/venues', { params: { path: { orgId: orgId.value } }, body: toBody(v) }),
    );
    toast(t('manage.saved'));
    resetForm({ values: initialValues });
    open.value = false;
    await qc.invalidateQueries({ queryKey: ['org', orgId.value, 'venues'] });
  } catch (e) {
    error.value = e;
  }
});
</script>

<template>
  <section aria-labelledby="mv-title">
    <div class="row between">
      <h1 id="mv-title">
        {{ t('manage.venuesTitle') }}
      </h1>
      <button v-testid="'new-venue'" type="button" class="btn btn-primary" @click="open = true">
        {{ t('manage.newVenue') }}
      </button>
    </div>
    <form
      v-if="open"
      v-testid="'venue-form'"
      aria-labelledby="venue-form-title"
      class="panel"
      novalidate
      @submit.prevent="submit"
    >
      <h2 id="venue-form-title">
        {{ t('manage.newVenue') }}
      </h2>
      <ProblemAlert v-if="error !== null" :error="error" />
      <FormField v-slot="p" :label="t('manage.fieldName')" :error="errors.name">
        <input v-bind="p" v-model="name" v-testid="'venue-field-name'" />
      </FormField>
      <FormField v-slot="p" :label="t('manage.fieldAddress')" :error="errors.address">
        <input v-bind="p" v-model="address" v-testid="'venue-field-address'" />
      </FormField>
      <FormField v-slot="p" :label="t('manage.fieldTimeZone')" :error="errors.timezone">
        <select v-bind="p" v-model="timezone" v-testid="'venue-field-timezone'">
          <option v-for="z in zones" :key="z" :value="z">
            {{ z }}
          </option>
        </select>
      </FormField>
      <div class="row">
        <button v-testid="'venue-form-submit'" type="submit" class="btn btn-primary" :disabled="isSubmitting">
          {{ t('app.save') }}
        </button>
        <button type="button" class="btn btn-ghost" @click="open = false">
          {{ t('app.cancel') }}
        </button>
      </div>
    </form>
    <ProblemAlert v-if="venues.isError.value" :error="venues.error.value" />
    <div class="table-wrap">
      <table v-testid="'venues-table'" class="table">
        <caption>
          {{
            t('manage.venuesCaption', { org: org?.name ?? '' })
          }}
        </caption>
        <thead>
          <tr>
            <th scope="col">
              {{ t('manage.fieldName') }}
            </th>
            <th scope="col">
              {{ t('manage.fieldAddress') }}
            </th>
            <th scope="col">
              {{ t('manage.fieldTimeZone') }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="v in venues.data.value ?? []" :key="v.id" v-testid="'venue-row'" :data-venue-id="v.id">
            <td>{{ v.name }}</td>
            <td>{{ v.address ?? '—' }}</td>
            <td>{{ v.timezone }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
