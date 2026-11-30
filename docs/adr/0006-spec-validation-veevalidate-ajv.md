# ADR-0006: Form validation with VeeValidate and the spec JSON Schemas (Ajv standalone)

- Status: accepted
- Date: 2026-11-30
- Deciders: lead engineer (agent), on behalf of the owner

## Context and problem statement

Forms must reject what the API rejects. The spec ships JSON Schemas; Ajv compiles them, but runtime
compilation needs `new Function`, which the CSP forbids.

## Decision drivers

- No `unsafe-eval`.
- One source of rules: the spec.
- Card budget: switch to manual validation if VeeValidate + Ajv exceed 12 KB gzip.

## Considered options

1. Hand-written rules per form
2. VeeValidate with Ajv standalone validators generated at build time

## Decision

Option 2. The spec sync writes `src/lib/validators.gen.js` (7 validators) as Ajv standalone code; a
small adapter turns Ajv errors into VeeValidate field errors. Forms load lazily with their route, so
the cost stays out of the initial chunk. If the measured route cost exceeds 12 KB gzip, the forms
fall back to manual checks over the same generated validators.

## Consequences

- Good: no eval; rules follow the spec on every sync.
- Bad: a generated file in the repo (checked by `npm run spec:sync -- --check`).

## Validation

Security scan (no eval in generated code); form tests; the bundle report in `make load`.
