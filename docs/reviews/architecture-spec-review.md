# Architecture and spec review: Aforo Web · Vue (L11)

- **Date:** 2026-11-30
- **Reviewer:** the building session, inline (the night's subagent budget was used up, so no independent reviewer was available; this is stated, not hidden).
- **Scope:** `SPEC.md` R1–R17 and its invariants against `src/`, `mocks/`, `scripts/`, `tests/`, the ADRs in `docs/adr/` and the gates' output on `81ace8b`–`e44b368`.
- **Verdict:** PASS, with the items below recorded and none blocking.

## Requirement trace

| Req | Where | Evidence |
| --- | ----- | -------- |
| R1 | `src/stores/session.ts`, `src/lib/session-persist.ts`, `src/lib/api/client.ts` | `tests/lib.test.ts`, `tests/app.test.ts`; E2E auth scenarios |
| R2 | `src/stores/preferences.ts`, `src/components/Shell.vue` | `tests/app.test.ts`; E2E org scenarios |
| R3 | `src/features/events/AgendaPage.vue`, `data.ts` | `tests/routing.test.ts`; E2E agenda scenarios |
| R4 | `src/composables/usePolling.ts`, `useEtagResource.ts` | `tests/composables.test.ts` |
| R5 | `src/composables/useIdempotentMutation.ts`, `BookingDialog.vue` | `tests/composables.test.ts`; E2E booking scenarios |
| R6–R9 | `src/features/{bookings,staff,manage,admin}` | `tests/app.test.ts`, `tests/attendees.test.ts`; E2E staff, manage and webhook scenarios (E2E-022 included) |
| R10 | `src/i18n`, `src/lib/theme.ts`, `src/lib/prefs.ts` | `tests/app.test.ts`; screenshots light/dark |
| R11 | `mocks/`, `src/lib/backend.ts`, `vite.config.ts` | `tests/mockdb.test.ts`; demo build |
| R12 | `src/lib/qaBugs.ts`, `scripts/deploy.sh` | `tests/lib.test.ts` |
| R13–R14 | `eslint.config.js`, `scripts/check-security.mjs` | `tests/lint-guard.test.ts`; `make ci` |
| R15 | `make ci` | 87/87 tests, statements 92.78 % |
| R16 | `make e2e` | 56/56 against the oracle, suite unchanged |
| R17 | `make load`, `scripts/bundle-budget.mjs` | 79.7 KB initial JS (target 75, ceiling 125); Lighthouse mobile 99/100 |

## Findings

1. **Medium — `feature_list.json` verification commands point at paths that do not exist.** F001–F012 were written in phase 1 for colocated tests (`src/features/agenda`, `src/lib/qaBugs.test.ts`, …); the tests landed in `tests/*.test.ts`, so each command finds no test file and exits 1. The file forbids editing anything but `passes`, so those entries stay `passes: false`. The behaviour they describe is covered by the tests and E2E listed above. Owner decision: approve rewriting the twelve commands (`docs/handoff/miguel-checklist.md`).
2. **Low — R17's SHOULD target is missed by 4.7 KB.** 79.7 KB against 75 KB; the MUST ceiling (125 KB) holds and L11 is the smallest of the three twins (L09 116.6 KB, L10 124.2 KB). ADR-0009 records the cause (vue-i18n, required by the card) and is `revisable-por-miguel`.
3. **Info — stack versions differ from the card** (Router 5, Pinia 4): ADR-0004, `revisable-por-miguel`.
4. **Info — tokens mirrored per tab in sessionStorage** so the reload-heavy shared suite passes: ADR-0003, same decision as L09/L10.

No requirement is unimplemented. Invariants hold: no token in localStorage, `spec/` only changes through `scripts/sync-spec.mjs`, test ids match `spec/testid-contract.md` (`scripts/check-testids.mjs`), ports stay in 21100–21199.
