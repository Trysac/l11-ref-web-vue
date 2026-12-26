# Aforo Web · Vue (L11)

[Español](README.es.md)

> **The contract is not public yet.** It lives with its conformance suite in `r1-aforo-spec`, a private
> repository for now: links to it return 404, and the commands that download it (`make setup`, the conformance
> profiles) only work for its owner. The results below come from local runs, with their evidence in this repository.

![Aforo agenda, light theme, desktop](docs/img/preview.png)

<p>
  <img src="docs/img/screens/dark-desktop-agenda.png" alt="Agenda, dark theme, desktop" width="49%">
  <img src="docs/img/screens/light-desktop-staff.png" alt="Staff panel, light theme, desktop" width="49%">
</p>
<p>
  <img src="docs/img/screens/light-mobile-event.png" alt="Event detail on a phone, light theme" width="32%">
  <img src="docs/img/screens/dark-mobile-agenda.png" alt="Agenda on a phone, dark theme" width="32%">
</p>

The Vue twin of the [Aforo](https://github.com/Trysac/r1-aforo-spec) reference clients in React
([L09](https://github.com/Trysac/l09-ref-web-react)) and Angular
([L10](https://github.com/Trysac/l10-ref-web-angular)): a booking web for events with limited
capacity. Same screens, routes, `data-testid`, ARIA roles and texts, and the same shared E2E suite
(`@aforo/e2e`), passed **with zero changes to the suite**. It shows Vue as written in 2026:
`<script setup>` single-file components, composables, Pinia for the session only and TanStack Query
for server state.

## Results

**Conforms to Aforo spec 2.x** · spec `Trysac/r1-aforo-spec` v2.0.2, commit `4a81305` pinned in
[`spec/SOURCE`](spec/SOURCE).

| Check | Result |
| --- | --- |
| Shared E2E suite `@aforo/e2e` (28 scenarios × chromium-desktop, chromium-mobile) | 56/56 against the spec's reference oracle; 0 changes to the suite ([evidence](evidence/2026-11-30/e2e-summary.json)) |
| UI contract | all 101 `data-testid` and 10 routes present |
| Unit and component tests (Vitest + Vue Test Utils + MSW) | 87 passing; coverage 92.8 % statements |
| Initial JS (gzip) | 79.7 KB; common ceiling ≤ 125 KB, card target 75 KB missed by 4.7 KB (L09 React: 116.6 KB, L10 Angular: 124.2 KB) ([evidence](evidence/2026-11-30/bundle.json)) |
| Lighthouse 13, mobile, median of 3 (`/login`, `/agenda`) | 99 / 100 / 100 / 100 on `/login` (LCP 0.76 s, CLS 0), 100 in every category on `/agenda`; desktop 100 in every category ([evidence](evidence/2026-11-30/lighthouse.json)) |
| Screens: 72 states (9 pages × light/dark × 375, 768, 1366, 1440 px) | 0 axe violations, 0 horizontal overflow ([evidence](evidence/2026-11-30/screens/report.json)) |

Three defects were caught by tests and fixed during the build: a reload right after following a
webhook's "deliveries" link landed on the list (E2E-022: the route waited on a task before committing
its URL), signing in over a resumed session kept the previous user in the shell, and the skip link
lost its place as the first Tab stop on load. The oracle runs in test mode with a fixed clock.

## Quick start

```sh
npm ci
./make dev                 # mock mode (MSW in the browser) on http://127.0.0.1:21100
```

Without Git Bash, use `.\make.cmd <target>` in PowerShell; `./make help` lists every target. Sign in
with any seed user, for example `ava@aforo.example` (owner), and the seed's public demo password
`Aforo-Demo-2027!` (synthetic data).

**Oracle venv, once.** `./make e2e` and `./make oracle` expect a checkout of `r1-aforo-spec` next to
this repository and a Python 3.12 or 3.13 virtual environment at `../.venvs/aforo-oracle`:

```sh
python -m venv ../.venvs/aforo-oracle
../.venvs/aforo-oracle/Scripts/pip install -e ../r1-aforo-spec    # Windows
../.venvs/aforo-oracle/bin/pip install -e ../r1-aforo-spec        # Linux, macOS
```

Ports: dev 21100, preview 21173, oracle 21180 (`AFORO_API_URL` overrides the proxy target;
`WEB_PORT=4173 ./make up` for the scoreboard harness).

## Architecture

```mermaid
flowchart LR
  r[vue-router 5<br/>lazy routes, auth guard] --> c[SFCs with script setup<br/>composables]
  c --> q[TanStack Query<br/>useEtagResource, usePolling,<br/>useIdempotentMutation]
  q --> f[openapi-fetch client<br/>auth, idempotency, ETag, problem]
  f -->|mock mode| msw[MSW worker<br/>mocks/db.ts, seed]
  f -->|proxy mode, same origin| srv[vite preview proxy]
  srv --> api[Aforo API or<br/>reference oracle :21180]
  s[Pinia session store] -.tokens.-> f
  tok[spec/ tokens, i18n, schemas] -.styles, texts, validators.-> c
```

| Path | Content |
| --- | --- |
| `src/main.ts`, `src/app.ts`, `src/router.ts` | App setup (Pinia, Query, i18n, MSW in mock mode); route table with lazy screens and the auth guard |
| `src/composables/` | `useAuth`, `useEtagResource`, `useIdempotentMutation`, `usePolling`, `useProblem`, `useSpecForm`, `useFeedback` |
| `src/lib/api/` | `openapi-fetch` client over types generated from the vendored OpenAPI |
| `src/stores/` | Pinia: `session` (tokens in memory) and `preferences` (language, theme) |
| `src/features/` | Screens: auth, events (agenda, detail, booking), bookings, staff, manage, admin |
| `src/components/`, `src/directives/` | Shell, form field, problem alert, feedback host; `v-testid` |
| `mocks/` | MSW handlers and the in-memory demo database (`db.ts` identical to L09) |
| `spec/` | Vendored spec files, never edited by hand |
| `scripts/` | Spec sync, validators, gates, E2E and oracle runners, Lighthouse, bundle budget, screens |
| `devlog/`, `evidence/` | How it was built; measured results |

## React ↔ Vue

For teams that know the React twin, each pattern used here and its React equivalent in L09:

| Here (Vue 3.5) | React (L09) | Where |
| --- | --- | --- |
| `<script setup>` single-file components | Function components with JSX | every screen |
| `ref`, `computed`, `watch` | `useState`, `useMemo`, `useEffect` | features, composables |
| Composables (`useIdempotentMutation`, `useEtagResource`, `usePolling`, `useProblem`) | Custom hooks for the same behaviours | `src/composables/` (ADR-0012) |
| `@tanstack/vue-query` | `@tanstack/react-query` | server state (ADR-0001) |
| Pinia `session` store, memory first | A module-level session store | `src/stores/session.ts` (ADR-0002, ADR-0003) |
| vue-router 5, `beforeEach` guard, `() => import()` routes | TanStack Router with lazy routes | `src/router.ts` (ADR-0009) |
| VeeValidate + spec JSON Schemas compiled by Ajv | react-hook-form + Ajv validators | `useSpecForm` (ADR-0006) |
| vue-i18n (Composition API, runtime-only build, CSP-safe compiler) | The spec's i18n catalogues | `src/i18n/` |
| `@tanstack/vue-table`, `@tanstack/vue-virtual` | `@tanstack/react-table`, `@tanstack/react-virtual` | staff attendee table |
| `v-testid` directive | `data-testid` props | `src/directives/testid.ts` |

## Concurrency strategy

A web client cannot prevent overbooking; the API does. The client must never cause a duplicate,
never overwrite blindly, and never fight itself over the session.

- **Idempotent booking.** `useIdempotentMutation` keeps one `Idempotency-Key` per intent and resends
  the same key on retry after a network error or 5xx, until success or reset.
- **412 conflict view.** Event edits send `If-Match` with the ETag the form loaded. On `412` the
  editor shows the server's version beside the user's changes and lets the owner reload or overwrite
  with the fresh ETag.
- **ETag polling.** Availability is reloaded every 10 s with `If-None-Match`; a `304` keeps the data,
  and polling pauses while the tab is hidden.
- **Single-flight refresh.** Concurrent `401`s share one refresh-token rotation and each request is
  replayed once. Across tabs a Web Lock (`aforo-refresh`) and a `BroadcastChannel` keep one rotation
  per refresh token (ADR-0003).

## Decisions

| ADR | Decision |
| --- | --- |
| [0001](docs/adr/0001-tanstack-query-in-vue.md) | TanStack Query for server state in Vue too |
| [0002](docs/adr/0002-pinia-only-for-session.md) | Pinia only for session and preferences |
| [0003](docs/adr/0003-session-tokens-memory-first.md) | Session tokens in a memory store, mirrored per tab (revisable) |
| [0004](docs/adr/0004-versions-and-peer-deps.md) | Latest stable versions and peer-dependency handling (revisable) |
| [0005](docs/adr/0005-stateful-msw-and-same-origin-proxy.md) | Stateful MSW demo and a same-origin proxy |
| [0006](docs/adr/0006-spec-validation-veevalidate-ajv.md) | VeeValidate with the spec JSON Schemas (Ajv standalone) |
| [0007](docs/adr/0007-openapi-fetch-and-vendored-spec.md) | Vendored spec, generated types and openapi-fetch |
| [0008](docs/adr/0008-eslint-vue-a11y-vue-tsc.md) | eslint-plugin-vue, vuejs-accessibility, vue-tsc and Prettier |
| [0009](docs/adr/0009-bundle-budget-and-lazy-routes.md) | Initial JS budget and lazy routes |
| [0010](docs/adr/0010-seeded-qa-defects.md) | Seeded UI defects B11–B20 behind a QA build switch |
| [0011](docs/adr/0011-npm-exact-pins-and-renovate.md) | npm with exact pins and monthly Renovate (revisable) |
| [0012](docs/adr/0012-composables-and-problem-codes.md) | Four composables for HTTP behaviour and RFC 9457 problem codes |

## Stack

Vue 3.5.46 · vue-router 5.5.3 · Pinia 4.1.0 · @tanstack/vue-query 5.108.4 · @tanstack/vue-table
9.3.1 · @tanstack/vue-virtual 3.13.56 · vue-i18n 11.4.24 · openapi-fetch 0.17.0 · VeeValidate
4.15.1 · Ajv 8.20.0 + ajv-formats 3.0.1 · MSW 3.0.8 · TypeScript 6.0.3 + vue-tsc · Vite 8.4.0 ·
Vitest 5.1.2 · Vue Test Utils 2.6.0 · Playwright 1.65.1 · @axe-core/playwright 4.14.0 · ESLint 10
with eslint-plugin-vue and vuejs-accessibility · Prettier · Lighthouse 13.6 · Node ≥ 22.12
(`.node-version` 22.23.5).

## How to verify

```sh
npm ci
./make ci        # format, lint, types, tests + coverage, spec-sync, test ids, security, gitleaks, audit, licences
./make e2e       # shared @aforo/e2e suite against the r1 oracle (needs the r1-aforo-spec checkout and Python deps)
./make lighthouse
```

Closure notes: `docs/security-notes.md`. Evidence of each run: `devlog/ci.jsonl`.

## Local validation and deployment

There is no Docker and no hosted CI. Everything runs locally:

- `./make ci`: format, lint, typecheck, tests with coverage, spec-sync check, test-id contract check,
  security scan, gitleaks, `npm audit` of runtime dependencies, licences. The pre-push hook
  (`./make setup`) runs it.
- `./make e2e`: production build in proxy mode, oracle and `vite preview`, then the shared suite.
- `./make lighthouse`: proxy build, bundle budget, Lighthouse.

Each run appends a line to `devlog/ci.jsonl`. The demo is meant for Cloudflare Pages in mock mode
(`./make deploy`).

## How it was built

Built by an AI agent (Claude Code, model `claude-opus-5-5`) under the portfolio protocol, which
records every session, error and phase in [`devlog/`](devlog/); `./make report` aggregates it into
[`docs/development-report.md`](docs/development-report.md). Tests were written first (RED commits
before GREEN). The three reviews (architecture and spec, code, security) are in
[`docs/reviews/`](docs/reviews/); the building session wrote them itself, so they are not independent
reviews.

## Limitations

- The demo is not deployed yet: the Cloudflare Pages project is an owner action
  ([`docs/handoff/miguel-checklist.md`](docs/handoff/miguel-checklist.md)).
- The MSW mock is a demo, not a conformance target: conformance is measured against the oracle.
- Initial JS is 79.7 KB gzip: inside the 125 KB ceiling, above the card's 75 KB target (ADR-0009).
- Tokens live in memory and are mirrored to `sessionStorage` per tab so reloads keep the session,
  until the spec offers an `HttpOnly` refresh cookie
  ([ADR-0003](docs/adr/0003-session-tokens-memory-first.md)).
- The feature list's verification commands for F001–F012 point to test paths that do not exist in
  this layout; those features stay unmarked until the owner approves rewriting the commands.

## Licence

[MIT](LICENSE).
