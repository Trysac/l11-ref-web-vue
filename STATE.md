# Aforo Web Vue — state

Last update: 2026-12-17 (`make e2e` re-run against the r1 v2.0.3 oracle: 56/56 passed)
Phase: F6 — Closed

## Estado: CERRADO EN CÓDIGO (2026-12-16)

`./make ci` green (spec re-pin already at r1 v2.0.3), gitleaks, osv-scanner and semgrep reviewed
(`docs/security-notes.md`), hub manifest validated, independent review PASS recorded in the planning
repository. Maturity: beta.

## Falta (Miguel)

- CI on Linux and trivy (not available on the main PC).
- `./make e2e` against the r1 oracle: re-run 2026-12-17, 56 passed, 0 failed (r1-aforo-spec v2.0.3, venv `../.venvs/aforo-oracle`).
- Cloudflare Pages demo, README GIF, Renovate app, review of the `revisable-por-miguel` ADRs, approval
  to rewrite the F001–F012 verification commands (`docs/handoff/miguel-checklist.md`).
- Visibility decision (GitHub shows the repository as public) and history rewrite of older commits.

## Blocked

none

## Next step

- None: the owner items are listed above.

## Blocks

| Block | Content                                              | Status | Verify                                         |
| ----- | ---------------------------------------------------- | ------ | ---------------------------------------------- |
| L11   | Aforo Web Vue: client, MSW demo, @aforo/e2e, release | done   | `./make ci && ./make e2e && ./make lighthouse` |
