# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## [1.0.0] - 2026-11-30

### Added

- Vue 3.5 twin of the Aforo reference client: agenda, event detail and booking, my bookings, staff
  panel, event and venue management, webhooks with deliveries, and audit, in English and Spanish,
  light and dark.
- Contract-first API layer: vendored OpenAPI from r1-aforo-spec v2.0.2, `openapi-fetch` client,
  Ajv validators, problem codes; idempotent booking, `If-Match` conflict view, ETag polling,
  single-flight token refresh across tabs.
- Backend-free demo with stateful MSW and a same-origin proxy mode for a real Aforo API.
- Local gates: `./make ci`, `./make e2e` (@aforo/e2e 56/56 with zero suite changes), `./make load`
  (Lighthouse and bundle budget), SBOM, devlog report.
- ADRs 0001–0012, three reviews, dated evidence, user guide, accessibility statement, owner checklist.

### Fixed

- Signing in over a resumed session kept the previous user in the header.
- The skip link stopped being the first Tab stop on load.
- A reload right after opening webhook deliveries returned to the list (E2E-022).

[1.0.0]: https://github.com/Trysac/l11-ref-web-vue/releases/tag/v1.0.0
