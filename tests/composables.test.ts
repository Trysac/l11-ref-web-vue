// Composables of the SPEC interface: polling, ETag resources, idempotent mutations and problems.
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp, effectScope, ref } from 'vue';
import { server } from '../mocks/node';
import { useEtagResource } from '../src/composables/useEtagResource';
import { useIdempotentMutation } from '../src/composables/useIdempotentMutation';
import { usePolling } from '../src/composables/usePolling';
import { useProblem } from '../src/composables/useProblem';
import { ProblemError } from '../src/lib/problems';

let visibility: DocumentVisibilityState = 'visible';
Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibility });
const setVisibility = (v: DocumentVisibilityState) => {
  visibility = v;
  document.dispatchEvent(new Event('visibilitychange'));
};

/** Runs a composable inside a mounted app with a query client. */
function withSetup<T>(fn: () => T) {
  let result!: T;
  const app = createApp({
    setup() {
      result = fn();
      return () => null;
    },
  });
  app.use(VueQueryPlugin, {
    queryClient: new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  });
  app.mount(document.createElement('div'));
  return { result, app };
}

afterEach(() => {
  vi.useRealTimers();
  visibility = 'visible';
});

describe('usePolling', () => {
  it('ticks while visible, pauses while hidden and catches up on return', () => {
    vi.useFakeTimers();
    const fn = vi.fn();
    const scope = effectScope();
    scope.run(() => usePolling(fn, 10_000));
    vi.advanceTimersByTime(20_000);
    expect(fn).toHaveBeenCalledTimes(2);
    setVisibility('hidden');
    vi.advanceTimersByTime(60_000);
    expect(fn).toHaveBeenCalledTimes(2);
    setVisibility('visible');
    expect(fn).toHaveBeenCalledTimes(3);
    scope.stop();
    vi.advanceTimersByTime(60_000);
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it('does nothing while disabled and starts when enabled', async () => {
    vi.useFakeTimers();
    const fn = vi.fn();
    const on = ref(false);
    const scope = effectScope();
    scope.run(() => usePolling(fn, 1_000, on));
    vi.advanceTimersByTime(5_000);
    expect(fn).not.toHaveBeenCalled();
    on.value = true;
    await Promise.resolve();
    vi.advanceTimersByTime(1_000);
    expect(fn).toHaveBeenCalledTimes(1);
    scope.stop();
  });
});

describe('useEtagResource', () => {
  it('sends If-None-Match and keeps the same data on 304', async () => {
    const seen: (string | null)[] = [];
    server.use(
      http.get('*/etag-demo', ({ request }) => {
        const tag = request.headers.get('If-None-Match');
        seen.push(tag);
        if (tag === '"v1"') return new HttpResponse(null, { status: 304, headers: { ETag: '"v1"' } });
        return HttpResponse.json({ n: 1 }, { headers: { ETag: '"v1"' } });
      }),
    );
    const { result, app } = withSetup(() => useEtagResource<{ n: number }>(['etag-demo'], '/etag-demo'));
    await vi.waitFor(() => expect(result.data.value?.data).toEqual({ n: 1 }));
    const first = result.data.value;
    await result.refetch();
    expect(seen).toEqual([null, '"v1"']);
    expect(result.data.value).toBe(first);
    expect(result.data.value?.etag).toBe('"v1"');
    app.unmount();
  });

  it('turns an error answer into a problem', async () => {
    server.use(
      http.get('*/etag-missing', () =>
        HttpResponse.json(
          { type: 'about:blank', title: 'Not found', status: 404, code: 'not-found' },
          { status: 404 },
        ),
      ),
    );
    const { result, app } = withSetup(() => useEtagResource(['etag-missing'], '/etag-missing'));
    await vi.waitFor(() => expect(result.error.value).toBeInstanceOf(ProblemError));
    app.unmount();
  });
});

describe('useIdempotentMutation', () => {
  it('reuses one key for retries of the same intent and makes a new one per intent', async () => {
    const keys: string[] = [];
    let fail = true;
    const { result, app } = withSetup(() =>
      useIdempotentMutation(async (_: number, key: string) => {
        keys.push(key);
        if (fail) throw new Error('offline');
        return key;
      }),
    );
    await expect(result.mutateAsync(1)).rejects.toThrow('offline');
    fail = false;
    await result.mutateAsync(1);
    expect(keys[0]).toBe(keys[1]);
    expect(keys[0]).toMatch(/^[0-9a-f-]{36}$/);
    await result.mutateAsync(1);
    expect(keys[2]).not.toBe(keys[1]);
    fail = true;
    await expect(result.mutateAsync(1)).rejects.toThrow('offline');
    result.newIntent();
    fail = false;
    await result.mutateAsync(1);
    expect(keys[4]).not.toBe(keys[3]);
    app.unmount();
  });
});

describe('useProblem', () => {
  it('maps a problem to its code, copy key and field errors', () => {
    const err = ref<unknown>(
      new ProblemError({
        type: 'x',
        title: 'Invalid',
        status: 422,
        code: 'validation-failed',
        errors: [{ field: 'seats', message: 'too many' }],
      }),
    );
    const p = useProblem(err);
    expect(p.value).toMatchObject({ code: 'validation-failed', key: 'problem.validation-failed' });
    expect(p.value?.fields).toEqual({ seats: 'problem.validation-failed' });
    err.value = new Error('boom');
    expect(p.value).toMatchObject({ code: 'generic', key: 'problem.generic' });
    err.value = null;
    expect(p.value).toBeNull();
  });
});
