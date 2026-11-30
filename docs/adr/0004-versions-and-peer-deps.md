# ADR-0004: Latest stable versions and peer-dependency handling

- Status: accepted (revisable-por-miguel)
- Date: 2026-11-30
- Deciders: lead engineer (agent), on behalf of the owner

## Context and problem statement

The card lists Vue 3.5, Vue Router 4, Pinia 3 and TypeScript 5. The wave-2 rule asks for the latest
stable version of each tool at build time; some releases do not yet agree on peer ranges.

## Decision drivers

- Latest stable versions (wave-2 rule), exact pins.
- A clean `npm ci` on a fresh machine.

## Considered options

1. The versions in the card
2. Latest stable, with the minimum workarounds documented here

## Decision

Option 2.

| Area    | Package                                                                                             |
| ------- | --------------------------------------------------------------------------------------------------- |
| UI      | Vue 3.5.46, Vue Router 5.5.3, Pinia 4.1.0, vue-i18n 11.4.24                                         |
| Data    | @tanstack/vue-query 5.108.4, @tanstack/vue-table 9.3.1, @tanstack/vue-virtual 3.13.56               |
| API     | openapi-fetch 0.17.0, openapi-typescript 7.13.0                                                     |
| Forms   | vee-validate 4.15.1, Ajv 8.20.0, ajv-formats 3.0.1                                                  |
| Mock    | MSW 3.0.8                                                                                           |
| Build   | Vite 8.4.0, @vitejs/plugin-vue 6.0.11, TypeScript 6.0.3, vue-tsc 3.3.14                             |
| Tests   | Vitest 5.1.2, jsdom 31.0.1, Testing Library, Playwright 1.65.1, axe-core                            |
| Quality | ESLint 10.16.0, eslint-plugin-vue 10.13.0, eslint-plugin-vuejs-accessibility 2.6.3, Prettier 3.10.1 |

Workarounds:

- TypeScript stays at 6.0.3, not 7: typescript-eslint 8.74 requires `<6.1.0`.
- `.npmrc` sets `legacy-peer-deps=true`: openapi-typescript declares a TypeScript `^5` peer, and some
  Vue plugins still declare older peers.
- MSW 3 uses `onUnhandledFrame` instead of `onUnhandledRequest`.

## Consequences

- Good: current tooling, same baselines as L09 and L10.
- Bad: Router 5 and Pinia 4 differ from the card; Miguel may ask to pin the card's majors.
- Bad: `legacy-peer-deps` also hides future genuine peer conflicts.

## Validation

`npm ci` followed by `make ci` on a clean checkout; `npm audit --omit=dev` and the licence check in
the gate.
