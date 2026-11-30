# ADR-0011: npm with exact pins and monthly Renovate (instead of pnpm)

- Status: accepted (revisable-por-miguel)
- Date: 2026-11-30
- Deciders: lead engineer (agent), on behalf of the owner

## Context and problem statement

The portfolio profile names pnpm; L09 and L10 use npm with exact pins. The three twins should share
tooling so their gates compare.

## Decision drivers

- The same package manager as the twins.
- Reproducible installs.

## Considered options

1. pnpm
2. npm with exact pins (`save-exact`), a committed lockfile and monthly Renovate

## Decision

Option 2. `renovate.json` groups updates monthly; installing the Renovate app is needs-miguel.

## Consequences

- Good: the same commands across L09, L10 and L11.
- Bad: differs from the profile default (pnpm).

## Validation

`npm ci` in `make ci`.
