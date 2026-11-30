<script setup lang="ts">
// Sign-in (R1). `next` is followed only when it is a same-origin path (B-open-redirect guard).
import { ref } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import FormField from '../../components/FormField.vue';
import ProblemAlert from '../../components/ProblemAlert.vue';
import { useAuth } from '../../composables/useAuth';
import { useSpecForm } from '../../composables/useSpecForm';
import { useLocale } from '../../i18n';
import { api, unwrap } from '../../lib/api/client';
import { isLocalPath } from './redirect';
import { LoginRequest } from './validators';

const { t } = useLocale();
const { signIn } = useAuth();
const route = useRoute();
const router = useRouter();
const error = ref<unknown>(null);
const form = useSpecForm(LoginRequest, { email: '', password: '' }, (v) => v);

const submit = form.onSubmit(async (body) => {
  error.value = null;
  try {
    signIn(await unwrap(api.POST('/api/v1/auth/login', { body })));
    const next = typeof route.query.next === 'string' ? route.query.next : '';
    await router.push(next && isLocalPath(next) ? next : '/agenda');
  } catch (e) {
    error.value = e;
  }
});
</script>

<template>
  <section class="auth-card">
    <form v-testid="'login-form'" aria-labelledby="login-title" novalidate @submit.prevent="submit">
      <h1 id="login-title">
        {{ t('auth.loginTitle') }}
      </h1>
      <ProblemAlert v-if="error !== null" :error="error" />
      <FormField v-slot="p" :label="t('auth.email')" :error="form.errors.value.email">
        <input
          v-bind="p"
          v-model="form.values.email"
          v-testid="'login-email'"
          name="email"
          type="email"
          autocomplete="username"
        />
      </FormField>
      <FormField v-slot="p" :label="t('auth.password')" :error="form.errors.value.password">
        <input
          v-bind="p"
          v-model="form.values.password"
          v-testid="'login-password'"
          name="password"
          type="password"
          autocomplete="current-password"
        />
      </FormField>
      <button
        v-testid="'login-submit'"
        type="submit"
        class="btn btn-primary"
        :disabled="form.submitting.value"
      >
        {{ t('auth.submitLogin') }}
      </button>
      <p>
        <RouterLink v-testid="'to-register'" to="/register">{{ t('auth.toRegister') }}</RouterLink>
      </p>
    </form>
  </section>
</template>
