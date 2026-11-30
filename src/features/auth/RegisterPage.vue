<script setup lang="ts">
// Sign-up (R1): the account is created in the language the visitor is using.
import { ref } from 'vue';
import { RouterLink, useRouter } from 'vue-router';
import FormField from '../../components/FormField.vue';
import ProblemAlert from '../../components/ProblemAlert.vue';
import { useAuth } from '../../composables/useAuth';
import { useSpecForm } from '../../composables/useSpecForm';
import { useLocale } from '../../i18n';
import { api, unwrap } from '../../lib/api/client';
import { RegisterRequest } from './validators';

const { t, locale } = useLocale();
const { signIn } = useAuth();
const router = useRouter();
const error = ref<unknown>(null);
const form = useSpecForm(RegisterRequest, { displayName: '', email: '', password: '' }, (v) => ({
  ...v,
  locale: locale.value,
}));

const submit = form.onSubmit(async (body) => {
  error.value = null;
  try {
    signIn(await unwrap(api.POST('/api/v1/auth/register', { body })));
    await router.push('/agenda');
  } catch (e) {
    error.value = e;
  }
});
</script>

<template>
  <section class="auth-card">
    <form v-testid="'register-form'" aria-labelledby="register-title" novalidate @submit.prevent="submit">
      <h1 id="register-title" v-testid="'register-title'">
        {{ t('auth.registerTitle') }}
      </h1>
      <ProblemAlert v-if="error !== null" :error="error" />
      <FormField v-slot="p" :label="t('auth.displayName')" :error="form.errors.value.displayName">
        <input
          v-bind="p"
          v-model="form.values.displayName"
          v-testid="'register-name'"
          name="displayName"
          autocomplete="name"
        />
      </FormField>
      <FormField v-slot="p" :label="t('auth.email')" :error="form.errors.value.email">
        <input
          v-bind="p"
          v-model="form.values.email"
          v-testid="'register-email'"
          name="email"
          type="email"
          autocomplete="email"
        />
      </FormField>
      <FormField
        v-slot="p"
        :label="t('auth.password')"
        :error="form.errors.value.password"
        :hint="t('auth.passwordHint')"
      >
        <input
          v-bind="p"
          v-model="form.values.password"
          v-testid="'register-password'"
          name="password"
          type="password"
          autocomplete="new-password"
        />
      </FormField>
      <button
        v-testid="'register-submit'"
        type="submit"
        class="btn btn-primary"
        :disabled="form.submitting.value"
      >
        {{ t('auth.submitRegister') }}
      </button>
      <p>
        <RouterLink to="/login">{{ t('auth.toLogin') }}</RouterLink>
      </p>
    </form>
  </section>
</template>
