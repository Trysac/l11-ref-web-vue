# ADR-0001: TanStack Query también en Vue (server state in @tanstack/vue-query)

- Status: accepted
- Date: 2026-11-30
- Deciders: lead engineer (agent), on behalf of the owner

## Context and problem statement

The client reads and writes a REST API with caching, polling, ETags and retries. Vue offers several
ways to hold server state: ad-hoc `ref`s in composables, Pinia stores, or a query cache. L09 (React)
uses TanStack Query; the card asks L11 to keep it so the twins compare like for like.

## Decision drivers

- Parity with L09 (same cache keys, same invalidation points).
- Polling, `If-None-Match` and request de-duplication without hand-written caches.
- An organisation switch must drop every cached query of the old organisation.

## Considered options

1. Composables with local `ref`s and manual caching
2. Pinia stores per resource
3. @tanstack/vue-query 5

## Decision

Option 3. Query keys start with the organisation id (`['org', orgId, ...]`); switching organisation
removes every `['org']` query. Reads go through `useQuery` wrapped in feature composables; writes
through `useIdempotentMutation` (ADR-0012). Availability uses `useEtagResource` + `usePolling`
(10 s, paused while the tab is hidden).

## Consequences

- Good: same mental model and keys as L09; the README maps each React hook to its Vue composable.
- Good: Vue reactivity drives query keys (`computed` keys refetch on change).
- Bad: one more runtime dependency in the vendor chunk.

## Validation

Feature tests under `src/features/**`; the shared availability and booking scenarios.
