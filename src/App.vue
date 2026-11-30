<script setup lang="ts">
import { watchEffect } from 'vue';
import FeedbackHost from './components/FeedbackHost.vue';
import Shell from './components/Shell.vue';
import { useLocale } from './i18n';
import { setLanguageProvider } from './lib/api/client';

// Every request carries Accept-Language from the selected locale (RN-14).
const { locale } = useLocale();
setLanguageProvider(() => locale.value);
watchEffect(() => {
  document.documentElement.lang = locale.value;
});
</script>

<template>
  <Shell />
  <FeedbackHost />
</template>
