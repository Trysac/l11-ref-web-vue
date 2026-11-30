import { useQuery } from '@tanstack/vue-query';
import { computed, toValue, type MaybeRefOrGetter } from 'vue';
import { api, unwrap } from '../../lib/api/client';
import type { components } from '../../lib/api/schema';
import { fetchAll } from '../events/data';

export type EventType = components['schemas']['WebhookEventType'];
export const EVENT_TYPES: EventType[] = [
  'booking.confirmed',
  'booking.waitlisted',
  'booking.promoted',
  'booking.cancelled',
  'booking.checked_in',
  'event.updated',
  'event.cancelled',
];

/** API delivery status → catalog key under webhooks.deliveryStatus. */
export const STATUS_KEY: Record<string, string> = {
  pending: 'pending',
  succeeded: 'delivered',
  failed: 'failed',
};

export function useWebhooks(orgId: MaybeRefOrGetter<string | undefined>) {
  return useQuery({
    queryKey: computed(() => ['org', toValue(orgId), 'webhooks'] as const),
    enabled: () => Boolean(toValue(orgId)),
    queryFn: () =>
      fetchAll((cursor) =>
        unwrap(
          api.GET('/api/v1/orgs/{orgId}/webhooks', {
            params: {
              path: { orgId: toValue(orgId) ?? '' },
              query: { limit: 100, ...(cursor ? { cursor } : {}) },
            },
          }),
        ),
      ),
  });
}
