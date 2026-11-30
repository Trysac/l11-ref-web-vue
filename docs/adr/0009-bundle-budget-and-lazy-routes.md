# ADR-0009: Initial JS budget (75 KB target, 125 KB ceiling) and lazy routes

- Status: accepted
- Date: 2026-11-30
- Deciders: lead engineer (agent), on behalf of the owner

## Context and problem statement

The card sets an initial JS target of 75 KB gzip, the smallest of the family, and allows
`manualChunks` only when a measurement justifies it. The common budget (R1-comun) asks for
Lighthouse mobile performance ≥ 90 and accessibility = 100, and no serious axe violations.

## Decision drivers

- Fast first paint on mobile.
- A budget enforced by a script, not by review.

## Considered options

1. One bundle
2. A vendor chunk (Vue, Router, Pinia, Query) and one lazy chunk per route

## Decision

Option 2. `vite.config.ts` splits a long-lived vendor chunk; every route component is a dynamic
import; `scripts/bundle-budget.mjs` sums the gzip size of the entry and its modulepreloads, reports
`meetsTarget` against 75 KB and fails above the 125 KB ceiling (the L09 gate). Vue's Options API,
devtools hooks and vue-i18n's legacy API and full install are compiled out, and vue-i18n uses its
runtime-only build with the CSP-safe compiler in `src/i18n`. The webhook list and its deliveries
share one lazy chunk (`webhook-pages.ts`), cached after the first load, so the deliveries link
commits its URL in microtasks (E2E-022).

Measured on 2026-11-30: initial JS 79.7 KB gzip (target missed by 4.7 KB), largest route chunk
21.3 KB, Lighthouse mobile 99–100 performance and 100 accessibility. vue-i18n and its `@intlify`
dependencies weigh about 27 KB of the entry; the card requires vue-i18n, so the gap stays.
L09 measures 116.6 KB and L10 124.2 KB, so L11 is still the smallest of the family.
Revisable by Miguel: accept 80 KB, or drop vue-i18n for the plain `translate` helper (about
−25 KB, contradicts the card).

## Consequences

- Good: forms, the table and the virtualiser load only on their routes.
- Bad: the first visit to a route costs one extra request.
- Bad: the 75 KB target is not met; only the 125 KB ceiling is enforced.

## Validation

`make load` (bundle check and Lighthouse in light and dark).
