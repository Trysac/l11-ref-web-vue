// Event, venue and availability queries shared by the agenda, detail, staff and manage screens.
// Every key starts ['org', orgId, …] so an org switch drops the old org's cache (R2).
import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/vue-query';
import { computed, toValue, type MaybeRefOrGetter } from 'vue';
import { api, unwrap } from '../../lib/api/client';
import type { components } from '../../lib/api/schema';
import { toProblem } from '../../lib/problems';
import { qaBug } from '../../lib/qaBugs';
import { fetchTagged, type Tagged } from '../../composables/useEtagResource';

export type AforoEvent = components['schemas']['Event'];
export type Venue = components['schemas']['Venue'];
export type Availability = components['schemas']['Availability'];

export interface AgendaFilters {
  q?: string;
  venueId?: string;
  from?: string;
  to?: string;
}

type OrgId = MaybeRefOrGetter<string | undefined>;

/** `filter-from`/`filter-to` hold calendar days; the API takes instants (to is exclusive). */
export function toQuery(f: AgendaFilters) {
  const nextDay = (d: string) =>
    new Date(Date.parse(`${d}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
  return {
    ...(f.q ? { q: f.q } : {}),
    ...(f.venueId ? { venueId: f.venueId } : {}),
    ...(f.from ? { from: `${f.from}T00:00:00Z` } : {}),
    ...(f.to ? { to: `${nextDay(f.to)}T00:00:00Z` } : {}),
  };
}

export const PAGE_SIZE = 20;

export function useAgenda(orgId: OrgId, filters: MaybeRefOrGetter<AgendaFilters>) {
  return useInfiniteQuery({
    queryKey: computed(() => ['org', toValue(orgId), 'events', toValue(filters)] as const),
    enabled: () => Boolean(toValue(orgId)),
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      unwrap(
        api.GET('/api/v1/orgs/{orgId}/events', {
          params: {
            path: { orgId: toValue(orgId) ?? '' },
            query: {
              limit: PAGE_SIZE,
              ...toQuery(toValue(filters)),
              ...(pageParam ? { cursor: pageParam } : {}),
            },
          },
        }),
      ),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    // Keep the list while filters change, never across an organization switch (stale other-org rows).
    placeholderData: (prev, prevQuery) =>
      prevQuery?.queryKey[1] === toValue(orgId) ? keepPreviousData(prev) : undefined,
  });
}

/** Every page of a list endpoint (staff and manage screens show whole tables). */
export async function fetchAll<T>(
  page: (cursor?: string) => Promise<{ data: T[]; nextCursor?: string | null }>,
): Promise<T[]> {
  const out: T[] = [];
  let cursor: string | undefined;
  for (let i = 0; i < 50; i++) {
    const p = await page(cursor);
    out.push(...p.data);
    if (!p.nextCursor) break;
    cursor = p.nextCursor;
  }
  return out;
}

export function useVenues(orgId: OrgId) {
  return useQuery({
    queryKey: computed(() => ['org', toValue(orgId), 'venues'] as const),
    enabled: () => Boolean(toValue(orgId)),
    staleTime: 60_000,
    queryFn: () =>
      fetchAll((cursor) =>
        unwrap(
          api.GET('/api/v1/orgs/{orgId}/venues', {
            params: {
              path: { orgId: toValue(orgId) ?? '' },
              query: { limit: 100, ...(cursor ? { cursor } : {}) },
            },
          }),
        ),
      ),
  });
}

export function useAllEvents(orgId: OrgId) {
  return useQuery({
    queryKey: computed(() => ['org', toValue(orgId), 'events-all'] as const),
    enabled: () => Boolean(toValue(orgId)),
    queryFn: () =>
      fetchAll((cursor) =>
        unwrap(
          api.GET('/api/v1/orgs/{orgId}/events', {
            params: {
              path: { orgId: toValue(orgId) ?? '' },
              query: { limit: 100, ...(cursor ? { cursor } : {}) },
            },
          }),
        ),
      ),
  });
}

export function useEvent(orgId: OrgId, eventId: MaybeRefOrGetter<string>) {
  return useQuery({
    queryKey: computed(() => ['org', toValue(orgId), 'event', toValue(eventId)] as const),
    enabled: () => Boolean(toValue(orgId)),
    retry: false,
    queryFn: async () => {
      const { data, response } = await api.GET('/api/v1/orgs/{orgId}/events/{eventId}', {
        params: { path: { orgId: toValue(orgId) ?? '', eventId: toValue(eventId) } },
      });
      if (!response.ok) throw await toProblem(response);
      return { event: data as AforoEvent, etag: response.headers.get('ETag') };
    },
  });
}

export type AvailabilityState = Tagged<Availability>;

/**
 * Availability with conditional polling (R4): every 10 s the client sends If-None-Match with the
 * last strong ETag; a 304 returns the previous object unchanged, so nothing re-renders.
 */
export async function fetchAvailability(
  orgId: string,
  eventId: string,
  previous: AvailabilityState | undefined,
): Promise<AvailabilityState> {
  // B12 (QA build only): once loaded, later answers are ignored, so seats-left never refreshes.
  if (qaBug('B12') && previous) return previous;
  return fetchTagged<Availability>(
    `/api/v1/orgs/${encodeURIComponent(orgId)}/events/${encodeURIComponent(eventId)}/availability`,
    previous,
  );
}

export const AVAILABILITY_POLL_MS = 10_000;
