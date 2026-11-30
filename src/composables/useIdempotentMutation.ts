// A mutation with one Idempotency-Key per user intent (R5): a retry of the same intent reuses the
// key, so the API answers the first result instead of booking twice; success or newIntent() ends it.
import { useMutation } from '@tanstack/vue-query';

export function useIdempotentMutation<V, R>(fn: (vars: V, key: string) => Promise<R>) {
  let key: string | null = null;
  const mutation = useMutation({
    mutationFn: (vars: V) => fn(vars, (key ??= crypto.randomUUID())),
    onSuccess: () => {
      key = null;
    },
  });
  return {
    ...mutation,
    /** Forget the pending key: the next attempt is a new intent (the user changed the request). */
    newIntent: () => {
      key = null;
    },
  };
}
