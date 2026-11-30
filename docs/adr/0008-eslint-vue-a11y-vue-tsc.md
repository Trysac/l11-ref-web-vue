# ADR-0008: ESLint with eslint-plugin-vue and vuejs-accessibility, vue-tsc and Prettier

- Status: accepted
- Date: 2026-11-30
- Deciders: lead engineer (agent), on behalf of the owner

## Context and problem statement

L09 uses oxlint, which does not lint Vue templates, and templates carry most accessibility and
raw-HTML risks.

## Decision drivers

- Template-aware lint and accessibility rules.
- Strict types inside single-file components.

## Considered options

1. oxlint + vue-tsc
2. ESLint flat config with eslint-plugin-vue, eslint-plugin-vuejs-accessibility and typescript-eslint;
   vue-tsc; Prettier

## Decision

Option 2. `vue/no-v-html` is an error, `eval` and `new Function` are banned, `pinia` is banned in
features (ADR-0002), and lint runs with `--max-warnings 0`.

## Consequences

- Good: template accessibility checks before axe runs.
- Bad: ESLint is slower than oxlint (seconds, well inside the 10-minute budget).

## Validation

`npm run lint` and `npm run typecheck` in `make ci`.
