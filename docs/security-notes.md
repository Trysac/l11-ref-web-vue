# Security notes (closure 2026-12-16)

- **gitleaks** over the full history (26 commits at closure start): no leaks.
- **osv-scanner** on `package-lock.json`: five dev-only findings before closure (`glob` 13.0.7,
  `minimatch` 10.2.6 and 11.0.9). Fixed with `overrides`: `glob >=14.0.6`, `minimatch >=11.0.10`;
  the rescan reports no issues.
- **npm audit** of runtime dependencies (`make ci`, `--omit=dev --audit-level=moderate`): clean.
- **semgrep** `p/default` over `src scripts mocks tests`: 13 findings, all reviewed and accepted.
  - `spawn-shell-true` / `detect-child-process` in `scripts/e2e.mjs`, `lighthouse.mjs`,
    `run-target.mjs`, `sbom.mjs`, `up.mjs`: developer task runners with literal arguments or
    configured ports; `shell` is only needed on Windows to launch `npx.cmd`. No runtime or user input
    reaches them.
  - `incomplete-sanitization` in `scripts/check-testids.mjs:26`: build-time route-name lookup, not a
    security sanitiser.
  - `insecure-object-assign` in `mocks/db.ts:358`: restores a mock-mode snapshot the demo wrote itself.
    Demo-only, no real data.
- **Spec pin**: already at r1-aforo-spec v2.0.3 (`spec-sync` up to date).
- **trivy**: not run (no containers).
