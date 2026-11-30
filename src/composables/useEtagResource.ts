// A GET resource revalidated with If-None-Match (R4): a 304 keeps the cached object as it is, so
// nothing downstream re-renders; the ETag also feeds If-Match on writes (R8).
import { useQuery, useQueryClient, type QueryKey } from '@tanstack/vue-query';
import { computed, toValue, type MaybeRefOrGetter } from 'vue';
import { apiFetch } from '../lib/api/client';
import { toProblem } from '../lib/problems';

export interface Tagged<T> {
  data: T;
  etag: string | null;
}

/** Fetches `path` with the previous ETag; returns `previous` unchanged on 304. */
export async function fetchTagged<T>(path: string, previous?: Tagged<T>): Promise<Tagged<T>> {
  const headers = new Headers({ Accept: 'application/json' });
  if (previous?.etag) headers.set('If-None-Match', previous.etag);
  const res = await apiFetch(new Request(path, { headers }));
  if (res.status === 304 && previous) return previous;
  if (!res.ok) throw await toProblem(res);
  return { data: (await res.json()) as T, etag: res.headers.get('ETag') };
}

export function useEtagResource<T>(
  key: MaybeRefOrGetter<QueryKey>,
  path: MaybeRefOrGetter<string>,
  enabled: MaybeRefOrGetter<boolean> = true,
) {
  const qc = useQueryClient();
  return useQuery({
    queryKey: computed(() => toValue(key)),
    queryFn: () => fetchTagged<T>(toValue(path), qc.getQueryData<Tagged<T>>(toValue(key))),
    enabled: () => toValue(enabled),
  });
}
