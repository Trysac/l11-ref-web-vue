// Booking rules shared by the event detail and its dialog (R4, R5).
import type { components } from '../../lib/api/schema';
import { qaBug } from '../../lib/qaBugs';
import type { AforoEvent, Availability } from './data';

export type Booking = components['schemas']['Booking'];
export type BookingMode = 'book' | 'waitlist' | 'none';

/** Which action the detail offers (contract: book-button, waitlist-button, not-bookable). */
export function bookingMode(av: Availability, event: AforoEvent, now: number): BookingMode {
  const bookable = av.status === 'published' || (qaBug('B11') && av.status === 'draft');
  if (!bookable || Date.parse(event.start) <= now) return 'none';
  if (av.seatsAvailable > 0) return 'book';
  if (av.waitlistEnabled && av.waitlistTaken < av.waitlistCapacity) return 'waitlist';
  return 'none';
}

/** Waitlist position as shown to the member (B13 adds one in the QA build). */
export const shownPosition = (b: Booking) =>
  b.waitlistPosition === null || b.waitlistPosition === undefined
    ? ''
    : b.waitlistPosition + (qaBug('B13') ? 1 : 0);

/** A failure the same Idempotency-Key may safely retry (5xx, network, first attempt in progress). */
export class RetryableError extends Error {
  constructor(readonly outcome: string) {
    super(outcome);
  }
}
