# Security policy

This repository is the Angular browser client of the Aforo spec. Its public demo runs entirely in the browser
(MSW serves synthetic seed data); it has no server of its own and holds no real data.

## Reporting

Open a private security advisory on GitHub (**Security** → **Report a vulnerability**). Please do not
open a public issue for a vulnerability. Expect an acknowledgement within 7 days; there is no bug
bounty (one-person portfolio project).

## Scope and controls

- XSS: Angular sanitisation is never bypassed (no `bypassSecurityTrust*`, no `[innerHTML]`; ESLint
  and `scripts/check-security.mjs`), no `eval` or `new Function`; strict CSP in
  `src/index.html` without `unsafe-inline`/`unsafe-eval` for scripts (enforced by `scripts/check-security.mjs`
  in `make ci`).
- Tokens: never in `localStorage`; per-tab `sessionStorage` with single-flight refresh (ADR-0011).
- Backend URLs: only same-origin proxy (`scripts/serve.mjs`, `proxy.conf.mjs`) to `http://localhost`/`127.0.0.1`/`https://` targets.
- Supply chain: exact dependency versions, `npm audit` of runtime dependencies, licence check and
  `gitleaks` in `make ci`; CycloneDX SBOM in `sbom.cdx.json`.
- The demo password and the `whsec_` secrets in `spec/seed-v1.json` are public synthetic seed values.

## Supported versions

Only the latest release and `main`.
