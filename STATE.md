# Aforo Web Vue — state

Last update: 2026-11-30 (v1.0.0)
Phase: F6 — Closed: v1.0.0 released (repository private by owner decision)

## Waiting on Miguel

- Public preparation: choose licence (MIT kept or Apache-2.0), choose history rewrite or publish without history, then decision 4 to make the repo public (since 2026-12-01; ref odd/tasks/public-prep.md P4-P6)

- Cloudflare Pages demo, README GIF, Renovate app, review of the `revisable-por-miguel` ADRs,
  approval to rewrite the F001–F012 verification commands, the 75 KB bundle target and publishing the
  repository (`docs/handoff/miguel-checklist.md`). None blocks the code.

## Blocked

none

## Next step

- None: the owner items are listed above.

## Blocks

| Block | Content                                              | Status | Verify                                   |
| ----- | ---------------------------------------------------- | ------ | ---------------------------------------- |
| L11   | Aforo Web Vue: client, MSW demo, @aforo/e2e, release | done   | `./make ci && ./make e2e && ./make load` |
