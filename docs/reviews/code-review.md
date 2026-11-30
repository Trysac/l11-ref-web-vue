# Code review: Aforo Web · Vue (L11)

- **Date:** 2026-11-30
- **Reviewer:** the building session, inline (no subagent budget left; stated, not hidden).
- **Scope:** hand-written code in `src/`, `mocks/`, `scripts/` and `tests/` at `e44b368`. Generated code (`src/lib/api/schema.d.ts`, `src/lib/validators.gen.js`) is excluded.
- **Method:** read the API client, session store, persistence, composables, router, booking and editor flows; checked them against the L09 and L10 review findings for regressions; ran `make ci` (87/87, coverage 92.78 %) and `make e2e` (56/56).
- **Verdict:** PASS. No Critical or High findings.

## Findings

### Fixed during the build

- **E2E-022 reload race** (`src/router.ts`): following a deliveries link waited a task for the lazy chunk, so a reload right after the click landed on the old page. The webhook pages now share one cached module and the auth guard answers synchronously with a token in hand (`517e877`). Same class of bug as L10 v1.0.1.
- **Sign-in over a resumed session** (`src/composables/useAuth.ts`): the shell kept the previous user; it now refetches and clears the tab mirror first (`4c0cc81` RED, `b52786c` GREEN).
- **Skip link focus** (`src/components/Shell.vue`): main took focus on first load, so the skip link was not the first Tab stop (`c837df2` RED, `8587ba6` GREEN).

### Open, low

1. `src/lib/api/client.ts` `decorate()` copies non-GET bodies as text. Every spec request body is JSON, so this is correct today; a future binary or multipart endpoint would need the raw body.
2. `src/stores/session.ts` keeps the refresh lock 50 ms after a rotation so queued tabs get the pair first. That is a timing assumption, also in L09/L10; a tab that takes the lock before the broadcast reaches it presents the old refresh token, the API treats that as reuse and revokes the token family, and both tabs are signed out. Rare (two tabs refreshing within 50 ms), recoverable by signing in again.

### Checked, no finding

- Single-flight refresh: concurrent 401s share one rotation; logout is never replayed (`NO_REPLAY`).
- Booking: one `Idempotency-Key` per dialog, reused on retry; QA bug B15 is the only path that mints a new one, and only in a QA build.
- `If-None-Match` polling stops while the tab is hidden; `If-Match` on edits with a 412 conflict view.
- `src/features/**` never imports `pinia` (lint guard test).
