# ADR-0002: Pinia solo para sesión y preferencias

- Status: accepted
- Date: 2026-11-30
- Deciders: lead engineer (agent), on behalf of the owner

## Context and problem statement

Pinia is the standard Vue store. Using it for server data would duplicate the query cache
(ADR-0001) and invite stale copies.

## Decision drivers

- One source of truth per kind of state.
- Boundaries enforced by lint, not by convention.

## Considered options

1. Pinia for everything
2. Pinia for client state only (session, preferences); TanStack Query for server state

## Decision

Option 2. `src/stores/session.ts` (tokens, user, active organisation) and `src/stores/preferences.ts`
(locale, theme) are the only stores. `eslint.config.js` forbids importing `pinia` from
`src/features/**` (`no-restricted-imports`); features reach the session through composables in
`src/composables`.

## Consequences

- Good: features cannot grow private stores; server data lives in one cache.
- Bad: features reach the session through one composable indirection.

## Validation

`npm run lint` fails on a `pinia` import under `src/features` (checked by `tests/lint-guard.test.ts`).
