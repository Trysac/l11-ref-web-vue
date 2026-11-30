<script setup lang="ts">
// Label + control + message wired with aria-invalid/aria-describedby. The control comes through
// the default slot, which receives the attributes to bind.
import { computed, useId } from 'vue';
import { useLocale } from '../i18n';

const props = defineProps<{ label: string; error?: string | undefined; hint?: string }>();
const { t } = useLocale();
const id = useId();
const msgId = `${id}-msg`;
const attrs = computed(() => ({
  id,
  ...(props.error ? { 'aria-invalid': true as const } : {}),
  ...(props.error || props.hint ? { 'aria-describedby': msgId } : {}),
}));
</script>

<template>
  <div class="field">
    <label :for="id">{{ label }}</label>
    <slot v-bind="attrs" />
    <p v-if="error || hint" :id="msgId" :class="error ? 'field-error' : 'hint'">
      {{ error ? t(error) : hint }}
    </p>
  </div>
</template>
