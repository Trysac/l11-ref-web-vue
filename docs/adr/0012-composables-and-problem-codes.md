# ADR-0012: Four composables for HTTP behaviour and RFC 9457 problem codes

- Status: accepted
- Date: 2026-11-30
- Deciders: lead engineer (agent), on behalf of the owner

## Context and problem statement

Idempotent bookings, ETag reads, polling and error copy repeat across screens. L09 solves them with
hooks; the card names the Vue equivalents.

## Decision drivers

- One implementation per behaviour, tested once.

## Considered options

1. Inline logic in each feature
2. `useIdempotentMutation`, `useEtagResource`, `usePolling` and `useProblem` in `src/composables`

## Decision

Option 2. `useIdempotentMutation` keeps one `Idempotency-Key` per intent and reuses it on retry until
success or reset; `useEtagResource` sends `If-None-Match` and keeps data on 304; `usePolling` pauses
while `document.visibilityState` is `hidden`; `useProblem` maps the problem `code` to i18n copy and
field errors, falling back to the HTTP status.

## Consequences

- Good: features stay declarative; these files carry 90 % coverage or more.
- Bad: none significant.

## Validation

`src/composables/*.test.ts`; the shared booking and availability scenarios.
