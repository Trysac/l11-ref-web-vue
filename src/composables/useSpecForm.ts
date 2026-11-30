// Minimal form over a spec validator for the first-paint auth pages: no VeeValidate in the entry
// chunk (ADR-0009); the validator itself loads on first use.
import { reactive, ref } from 'vue';
import { toFieldErrors, type LazyValidator } from '../lib/forms';

export function useSpecForm<T extends Record<string, string>, B>(
  validator: LazyValidator,
  initial: T,
  toBody: (v: T) => B,
) {
  const values = reactive({ ...initial }) as T;
  const errors = ref<Record<string, string>>({});
  const submitting = ref(false);
  const onSubmit = (send: (body: B) => Promise<void>) => async () => {
    const body = toBody({ ...values });
    const validate = await validator.load();
    if (!validate(body)) {
      errors.value = toFieldErrors(validate.errors ?? []);
      return;
    }
    errors.value = {};
    submitting.value = true;
    try {
      await send(body);
    } finally {
      submitting.value = false;
    }
  };
  return { values, errors, submitting, onSubmit };
}
