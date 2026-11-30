# ADR-0007: Vendored spec, generated types and openapi-fetch

- Status: accepted
- Date: 2026-11-30
- Deciders: lead engineer (agent), on behalf of the owner

## Context and problem statement

The client must follow `r1-aforo-spec` exactly and build offline.

## Decision drivers

- Reproducible builds and typed requests.
- Spec changes arrive deliberately.

## Considered options

1. Hand-written fetch calls and types
2. Vendored `spec/` at a pinned commit, openapi-typescript types and an openapi-fetch client

## Decision

Option 2, as in L09. `scripts/sync-spec.mjs` copies the spec at a commit and records it in
`spec/SOURCE`; `--check` fails when the copy drifts. `src/lib/api/client.ts` wraps openapi-fetch with
middleware for auth, the organisation, ETags and problem parsing.

## Consequences

- Good: compile errors when the spec changes a shape.
- Bad: `spec/` must never be edited by hand.

## Validation

`npm run spec:sync -- --check` and `vue-tsc` in `make ci`.
