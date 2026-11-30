# ADR-0003: Session tokens in a memory store, mirrored per tab (deviation from the card)

- Status: accepted (revisable-por-miguel)
- Date: 2026-11-30
- Deciders: lead engineer (agent), on behalf of the owner

## Context and problem statement

The L11 card says tokens live only in memory, in `src/stores/session.ts`. The common card (R1-comun)
requires the shared `@aforo/e2e` suite to pass unchanged, and its scenarios use `page.goto` and
`page.reload` after signing in (E2E-022 reloads in a loop). A memory-only session is lost on every
full navigation, so those scenarios cannot pass. Rotating the refresh token on each reload also hits
`refresh-reused` when two reloads overlap (found in L09, its ADR-0008). Precedence: the common card
outranks the piece card.

## Decision drivers

- All 56 shared runs pass with the suite unchanged.
- Tokens never in `localStorage`, IndexedDB or cookies.
- No more exposure than L09 and L10.

## Considered options

1. Memory only, as the card says (fails the shared suite)
2. Memory store as the source of truth, mirrored to `sessionStorage` per tab through one adapter
3. `HttpOnly` refresh cookie (not offered by spec 2.x)

## Decision

Option 2. The Pinia `session` store holds the tokens in memory and is the only reader for requests.
`src/lib/session-persist.ts` is the single module allowed to touch `sessionStorage` for tokens; it
hydrates the store at start-up and mirrors changes. A reload reuses a still-valid access token and
does not rotate. Refresh is single-flight, guarded by a Web Lock (`aforo-refresh`) and a
`BroadcastChannel` (`aforo-session`), as in L09. `scripts/check-security.mjs` fails if
`src/stores/session.ts` touches web storage or cookies, or if any other file stores a token.

## Consequences

- Good: reloads keep the session; the shared suite runs unchanged.
- Bad: an injected script could read the mirrored tokens; strict CSP, no `v-html` and no runtime code
  generation are the mitigations.
- Miguel decides between this deviation and a spec change (an `HttpOnly` refresh cookie); tracked as
  needs-miguel.

## Validation

`src/stores/session.test.ts`, `src/lib/session-persist.test.ts`, the security scan, shared scenarios
E2E-001 and E2E-022.
