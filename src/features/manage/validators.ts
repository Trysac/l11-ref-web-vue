// Spec validators for the owner forms, loaded with the owner screens only (ADR-0006).
import { lazyValidator } from '../../lib/forms';

const validators = () => import('../../lib/validators.gen');
export const EventCreate = lazyValidator(() => validators().then((m) => m.EventCreate));
export const VenueCreate = lazyValidator(() => validators().then((m) => m.VenueCreate));
export const WebhookSubscriptionCreate = lazyValidator(() =>
  validators().then((m) => m.WebhookSubscriptionCreate),
);
