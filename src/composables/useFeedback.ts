// Shell feedback (contract: toast, confirm-dialog): one reactive state shared by the app shell,
// which renders it, and by any screen, which calls toast() or confirm().
import { reactive } from 'vue';

export interface ConfirmOptions {
  title: string;
  body?: string;
  accept: string;
}
interface FeedbackState {
  message: string | null;
  confirm: (ConfirmOptions & { resolve: (ok: boolean) => void }) | null;
}

export const feedbackState = reactive<FeedbackState>({ message: null, confirm: null });
let timer: ReturnType<typeof setTimeout> | undefined;

export function useFeedback() {
  return {
    toast(message: string) {
      feedbackState.message = message;
      clearTimeout(timer);
      timer = setTimeout(() => (feedbackState.message = null), 4000);
    },
    confirm(opts: ConfirmOptions): Promise<boolean> {
      return new Promise((resolve) => {
        feedbackState.confirm?.resolve(false);
        feedbackState.confirm = { ...opts, resolve };
      });
    },
  };
}
