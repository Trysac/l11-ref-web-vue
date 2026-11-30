# ADR-0010: Seeded UI defects B11–B20 behind a QA build switch

- Status: accepted
- Date: 2026-11-30
- Deciders: lead engineer (agent), on behalf of the owner

## Context and problem statement

R1-comun §6 bis makes every reference web client a system under test for the R7 QA benchmark. The
web defects B11–B20 must be switchable as in L09 and L10 (ADR-0012 there) and must never reach the
public demo.

## Decision drivers

- Real behaviour changes in the shipped client.
- Zero risk for normal builds.
- Runners can see which defects are on.

## Considered options

1. A bugged fork
2. A build-time switch `VITE_QA_BUGS` plus a per-tab `?qaBugs=` list

## Decision

Option 2 (`src/lib/qaBugs.ts`). `VITE_QA_BUGS=B11,B15` builds those defects in; `VITE_QA_BUGS=url`
reads `?qaBugs=` and keeps it in `sessionStorage` for the tab. Without the variable the set is always
empty; `make deploy` refuses a QA build. The active list is on `<html data-qa-bugs>`.

| Id  | Defect                                              | Where                   |
| --- | --------------------------------------------------- | ----------------------- |
| B11 | Book button active on a `draft` event               | event detail            |
| B12 | Seats left never refresh after the first load       | availability composable |
| B13 | Waitlist position shown one too high                | booking result          |
| B14 | No conflict view on `412`, generic error instead    | manage events           |
| B15 | New Idempotency-Key per click, confirm not disabled | booking dialog          |
| B16 | Event time in UTC instead of the venue's zone       | event detail            |
| B17 | `book-button` without an accessible name            | event detail            |
| B18 | Focus lost after a booking problem                  | booking dialog          |
| B19 | English label with Spanish active                   | `book-button`           |
| B20 | Header shifted 4 px                                 | shell                   |

## Consequences

- Good: the benchmark measures the real client.
- Bad: ten small branches in production code, dead in normal builds.

## Validation

`src/lib/qaBugs.test.ts`; a QA-build run of the shared suite recorded in `evidence/`.
