# SPEC: l11-aforo-web-vue

## Goal / Why

- Vue 3.5 twin of the Aforo reference web client (L09 React, L10 Angular) that passes the spec's shared `@aforo/e2e` suite unchanged and runs as a backend-free demo on stateful MSW handlers.
- Shows the same product built with Vue idioms (`<script setup>`, composables, Pinia only for the session) so the three twins can be compared screen by screen.

## Out of Scope

- Backend, database or Docker (the oracle in `r1-aforo-spec` is the backend; Docker is needs-miguel).
- Making the repository public, Cloudflare project and DNS, Renovate app, README GIF (needs-miguel).
- New product features beyond R1-comun §8; changes to `@aforo/e2e` or to the spec.

## Interface Contracts

- API: `spec/openapi.yaml` (vendored, r1-aforo-spec v2.0.2-1-g6134486) → `src/lib/api/schema.d.ts` (openapi-typescript) → typed `openapi-fetch` client `src/lib/api/client.ts`.
- Bodies validated with the spec JSON Schemas compiled to `src/lib/validators.gen.js` (Ajv standalone, no eval).
- Errors: RFC 9457 problem JSON → `useProblem()` maps `type`/`code` to i18n copy and field errors.
- Routes: `/login /register /agenda /events/:eventId /my-bookings /staff /manage/events /manage/venues /webhooks /audit` (+ not-found), lazy per route.
- Test ids: the 101 ids of `spec/testid-contract.md` through the `v-testid` directive; `scripts/check-testids.mjs` enforces them.
- `aforo.impl.yaml` (r1-impl.v1): id L11, kind web, preview on 127.0.0.1:4173 for the suite, dev 21100, preview 21173, oracle 21180.
- Composables: `useIdempotentMutation(fn)` (one `Idempotency-Key` UUID per intent, reused on retry), `useEtagResource(key, path)` (`If-None-Match`, 304 keeps data), `usePolling(fn, 10_000)` (pauses when `document.visibilityState` is hidden), `useProblem(error)`.

## Requirements

- R1 GIVEN a visitor WHEN they register or log in THEN the app SHALL hold the tokens in the in-memory Pinia `session` store, mirrored per tab only through `src/lib/session-persist.ts` (ADR-0003), refresh single-flight once on 401, and log out on refresh failure.
- R2 GIVEN a user in several organisations WHEN they pick one in the org selector THEN every request SHALL carry that org and cached queries for the old org SHALL be dropped.
- R3 GIVEN the agenda WHEN the user filters (text, venue, date range) or pages THEN the app SHALL request with the spec's cursor and filters and reflect them in the URL query.
- R4 GIVEN an event page WHEN it is visible THEN availability SHALL poll every 10 s with `If-None-Match`, keep data on 304 and pause while the tab is hidden.
- R5 GIVEN a booking WHEN the user confirms THEN the app SHALL send one `Idempotency-Key` UUID and reuse it on retry of the same intent; a sold-out or conflict problem SHALL show its copy and refresh availability.
- R6 GIVEN my bookings WHEN the user cancels THEN the app SHALL confirm, cancel and update the list.
- R7 GIVEN a staff member WHEN they open the staff panel THEN they SHALL see a virtualised attendee table (@tanstack/vue-table + vue-virtual), check in attendees and download CSV.
- R8 GIVEN an owner WHEN they manage events and venues THEN create/edit forms SHALL validate with the spec schemas (VeeValidate + Ajv) and send `If-Match`; a 412 SHALL show the conflict view.
- R9 GIVEN an owner WHEN they open webhooks and audit THEN they SHALL manage endpoints, see deliveries and browse the audit log.
- R10 GIVEN any screen WHEN the user switches language (es/en) or theme (light/dark/system) THEN copy and theme SHALL change without reload; preferences persist in localStorage, tokens never do.
- R11 GIVEN `VITE_AFORO_BACKEND` unset or `mock` (default demo) THEN the app SHALL run fully on the stateful MSW handlers in `mocks/`; GIVEN `proxy` THEN it SHALL call the same origin and the dev/preview server proxies to `AFORO_API_URL` validated by `isAllowedBackendUrl`.
- R12 GIVEN a QA build (`VITE_QA_BUGS`) THEN seeded defects B11–B20 SHALL be switchable as in L09; normal and demo builds MUST compile them out and `make deploy` MUST refuse a QA build.
- R13 GIVEN any template THEN `v-html` MUST NOT appear (eslint `vue/no-v-html` + security scan); the CSP meta MUST forbid inline and eval scripts.
- R14 GIVEN `src/features/**` THEN importing `pinia` MUST fail lint (ADR-0002); server state lives in TanStack Query.
- R15 GIVEN `make ci` THEN format, lint, `vue-tsc`, tests with coverage (total ≥80 %, `src/lib` + composables ≥90 %), spec sync check, testid contract, security scan, gitleaks, npm audit and licenses SHALL pass in <10 min.
- R16 GIVEN `make e2e` THEN all 28 `@aforo/e2e` scenarios × 2 projects SHALL pass against the oracle with the suite unchanged.
- R17 GIVEN `make load` THEN initial JS SHOULD be ≤75 KB gzip and MUST stay under the 125 KB ceiling (ADR-0009); Lighthouse mobile SHALL score performance ≥90 and accessibility = 100 (common budget, R1-comun); axe SHALL report no serious or critical violations in light and dark (E2E-028), WCAG 2.2 AA.

## Task plan (atomic)

- [ ] T1 (R11, R15) Scaffold, spec sync, validators, tooling — verify: `./make ci` (partial)
- [ ] T2 (R1, R2, R10, R13) API client, composables, session/prefs stores, i18n, theme, shell, router, auth pages — verify: `npm test`
- [ ] T3 (R3, R4, R5, R6) Agenda, event detail with polling, booking dialog, my bookings — verify: `npm test`
- [ ] T4 (R7, R8, R9) Staff panel, manage events/venues, webhooks/deliveries, audit — verify: `npm test`
- [ ] T5 (R12, R14) QA defect switch B11–B20, lint guard — verify: `npm test && npm run lint`
- [ ] T6 (R15, R16, R17) Gates: `./make ci`, `./make e2e`, `./make load`, screenshots light/dark — verify: those commands
- [ ] T7 Docs: README EN/ES with React↔Vue table, ADRs, user guide, accessibility, reviews, release v1.0.0

## Open questions (≤5, closed)

- Router 5 / Pinia 4 instead of the card's Router 4 / Pinia 3? Closed: wave-2 "latest stable" wins; ADR-0004, revisable-por-miguel.
- TypeScript 7? Closed: stay on 6.0.3, typescript-eslint 8.74 needs <6.1 (ADR-0004).
- VeeValidate + Ajv over 12 KB gzip? Closed by measurement in T4; fall back to manual validation if over (ADR-0006).
- Tokens only in memory vs. reload-heavy shared suite? Closed: memory store + per-tab mirror (ADR-0003), needs-miguel.

## Invariants

- Tokens never touch localStorage, IndexedDB or cookies; only `src/lib/session-persist.ts` mirrors them to sessionStorage (ADR-0003).
- `@aforo/e2e` and `spec/` are never edited by hand; `spec/` changes only through `scripts/sync-spec.mjs`.
- Test ids and routes match `spec/testid-contract.md`; parity with L09/L10 behaviour.
- Ports only in 21100–21199 on 127.0.0.1.
