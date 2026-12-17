# L11 · Aforo Web Vue — devlog journal

- 2026-11-30T11:39Z — Session opened (L11, chained from 05 Acervo in the same conversation). Private repo Trysac/l11-ref-web-vue created. Keystone 2.5.1 gate `verify.py`: PASS.
- 2026-11-30T11:39Z — Usage snapshot at open (get_usage): weekly all models 34 % (resets 2026-12-04T21:00Z), weekly Fable 0 %, extra usage off; session context 131,372 / 180,000 tokens (73 %, inherited from Acervo).
- 2026-11-30T12:46Z — Done: core and every screen (RED af819d8 → GREEN ff3d091), three defects found by tests (E001–E003), bundle split to 79.7 KB gz (E004, ADR-0009), @aforo/e2e 56/56, Lighthouse mobile 99–100, three reviews and dated evidence.
- 2026-11-30T13:00Z — Release 1.0.0: README EN/ES, user guide, accessibility statement, owner checklist, tracking (mirador.yaml, STATE.md, odd/tasks/l11.md), portfolio and implementation manifests, SBOM (E006). F001–F012 verification commands need the owner (E005).
- 2026-11-30T13:00Z — Usage snapshot at close (get_usage): weekly all models 35 % (resets 2026-12-04T21:00Z), weekly Fable 0 %, extra usage off; session context 141,439 / 180,000 tokens (79 %).
- 2026-11-30T13:10Z — Gestor audit: phase deviation in F2. `075b71f` (feat) entered before RED `af819d8`; keystone requires RED before any feat. Cause: shared modules committed as scaffold before their tests. Correction: no history rewrite; recorded as E007 and in phases.jsonl F2; every future feat is preceded by its RED test.

## 2026-12-17 (make e2e re-run, closure gap)

- `make ci` green (87 tests). `make e2e` against the r1 v2.0.3 oracle: 56 passed, 0 failed, 2.5 min. No processes left running.
