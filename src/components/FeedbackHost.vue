<script setup lang="ts">
// Renders the shared toast and the confirm alertdialog (contract: toast, confirm-dialog).
import { nextTick, ref, watch } from 'vue';
import { feedbackState } from '../composables/useFeedback';
import { useLocale } from '../i18n';

const { t } = useLocale();
const dialog = ref<HTMLDialogElement | null>(null);
let opener: Element | null = null;

watch(
  () => feedbackState.confirm,
  async (c) => {
    await nextTick();
    const d = dialog.value;
    if (!d) return;
    if (c && !d.open) {
      opener = document.activeElement;
      d.showModal();
    }
    if (!c && d.open) d.close();
  },
);

function settle(ok: boolean) {
  feedbackState.confirm?.resolve(ok);
  feedbackState.confirm = null;
  if (opener instanceof HTMLElement) opener.focus();
}
</script>

<template>
  <div
    v-testid="'toast'"
    role="status"
    aria-live="polite"
    :class="feedbackState.message ? 'toast toast-visible' : 'toast'"
  >
    {{ feedbackState.message }}
  </div>
  <dialog
    ref="dialog"
    v-testid="'confirm-dialog'"
    role="alertdialog"
    aria-labelledby="confirm-title"
    :aria-describedby="feedbackState.confirm?.body ? 'confirm-body' : undefined"
    class="dialog"
    @cancel.prevent="settle(false)"
  >
    <template v-if="feedbackState.confirm">
      <h2 id="confirm-title">
        {{ feedbackState.confirm.title }}
      </h2>
      <p v-if="feedbackState.confirm.body" id="confirm-body">
        {{ feedbackState.confirm.body }}
      </p>
      <div class="row end">
        <button v-testid="'confirm-dismiss'" type="button" class="btn btn-ghost" @click="settle(false)">
          {{ t('app.cancel') }}
        </button>
        <button v-testid="'confirm-accept'" type="button" class="btn btn-danger" @click="settle(true)">
          {{ feedbackState.confirm.accept }}
        </button>
      </div>
    </template>
  </dialog>
</template>
