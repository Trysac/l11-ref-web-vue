# ADR-0005: Stateful MSW demo and a same-origin proxy

- Status: accepted
- Date: 2026-11-30
- Deciders: lead engineer (agent), on behalf of the owner

## Context and problem statement

The public demo must run without a backend, and the API does not enable CORS (spec §security), so a
browser on another origin cannot call it directly.

## Decision drivers

- A static demo on Cloudflare Pages.
- The same code path for the demo and a real backend.

## Considered options

1. Stateless fixtures
2. Stateful MSW handlers seeded from `spec/seed-v1.json` (as L09)
3. A hosted demo backend

## Decision

Option 2 for `VITE_AFORO_BACKEND=mock` (the default). For `proxy`, the app calls its own origin and the
Vite dev/preview server forwards `/api`, `/.well-known`, `/healthz` and `/readyz` to `AFORO_API_URL`,
validated by `isAllowedBackendUrl` (only `http://localhost`, `http://127.0.0.1` or `https://`).

## Consequences

- Good: the demo works offline; no CORS exception in the API.
- Bad: the MSW handlers are a second implementation of the rules and can drift; the shared suite runs
  against the oracle, not MSW, to catch that.

## Validation

`mocks/*.test.ts`; `make e2e` against the oracle on 127.0.0.1:21180.
