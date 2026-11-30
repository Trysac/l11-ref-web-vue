<script setup lang="ts">
// problem+json in the current language (contract: problem-alert).
import { computed } from 'vue';
import { lookup, useLocale } from '../i18n';
import { errorCode } from '../lib/problems';

const props = defineProps<{ error?: unknown; code?: string }>();
const { t, locale } = useLocale();
const c = computed(() => props.code ?? errorCode(props.error));
const key = computed(() =>
  lookup(locale.value, `problem.${c.value}`) ? `problem.${c.value}` : 'problem.generic',
);
</script>

<template>
  <div v-testid="'problem-alert'" role="alert" :data-problem-code="c" class="alert alert-danger">
    {{ t(key) }}
  </div>
</template>
