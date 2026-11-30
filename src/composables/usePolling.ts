// Runs fn every `ms` while the tab is visible (R4). Hidden tabs do not poll; on return the data is
// refreshed at once and the interval restarts. Stops with the owning component or scope.
import { onScopeDispose, toValue, watch, type MaybeRefOrGetter } from 'vue';

export function usePolling(fn: () => unknown, ms: number, enabled: MaybeRefOrGetter<boolean> = true) {
  let timer: ReturnType<typeof setInterval> | undefined;
  const stop = () => {
    clearInterval(timer);
    timer = undefined;
  };
  const start = () => {
    stop();
    if (toValue(enabled) && document.visibilityState !== 'hidden') timer = setInterval(fn, ms);
  };
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') return stop();
    if (!toValue(enabled)) return;
    fn();
    start();
  };
  document.addEventListener('visibilitychange', onVisibility);
  watch(() => toValue(enabled), start, { immediate: true });
  onScopeDispose(() => {
    stop();
    document.removeEventListener('visibilitychange', onVisibility);
  });
}
