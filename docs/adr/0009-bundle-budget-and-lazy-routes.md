# ADR-0009: Initial JS budget of 75 KB gzip and lazy routes

- Status: accepted
- Date: 2026-11-30
- Deciders: lead engineer (agent), on behalf of the owner

## Context and problem statement

The card caps initial JS at 75 KB gzip and asks for Lighthouse 95 or more in light and dark.

## Decision drivers

- Fast first paint on mobile.
- A budget enforced by a script, not by review.

## Considered options

1. One bundle
2. A vendor chunk (Vue, Router, Pinia, Query) and one lazy chunk per route

## Decision

Option 2. `vite.config.ts` splits a long-lived vendor chunk; every route component is a dynamic
import; `scripts/check-bundle.mjs` sums the gzip size of the entry and its static imports and fails
above 75 KB.

## Consequences

- Good: forms, the table and the virtualiser load only on their routes.
- Bad: the first visit to a route costs one extra request.

## Validation

`make load` (bundle check and Lighthouse in light and dark).
