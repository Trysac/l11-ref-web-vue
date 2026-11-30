# Security review: Aforo Web · Vue (L11)

- **Date:** 2026-11-30
- **Reviewer:** the building session, inline (no subagent budget left; stated, not hidden).
- **Scope:** token handling, the CSP, the proxy and backend URL checks, dependencies and secrets at `e44b368`.
- **Method:** read `src/lib/api/client.ts`, `src/stores/session.ts`, `src/lib/session-persist.ts`, `src/lib/backend-url.ts`, `vite.config.ts`, `index.html`, `scripts/check-security.mjs`; ran `make ci` (gitleaks, `npm audit`, licence check and security scan all pass).
- **Verdict:** PASS. No Critical or High findings.

## Findings

1. **Low — refresh token in sessionStorage.** Needed so a reload resumes the session (the shared E2E suite reloads often). Scope is one tab; nothing goes to localStorage, IndexedDB or cookies, and `scripts/check-security.mjs` fails the build otherwise. An XSS could read it, which the next two controls make unlikely. ADR-0003, same as L09/L10.
2. **Low — `style-src 'unsafe-inline'`.** Vue style bindings need it. Scripts stay strict: `script-src 'self'` plus the Cloudflare Web Analytics host, no `unsafe-inline`, no `unsafe-eval` (the i18n message compiler is CSP-safe, ADR-0009).
3. **Info — `v-html` is banned** by `vue/no-v-html` and the security scan; no `innerHTML` or `eval` in `src/`.

## Checked, no finding

- The bearer token is only attached to same-origin requests and never to the auth endpoints (`decorate()` in `client.ts`).
- `AFORO_API_URL` must be `http://localhost`, `http://127.0.0.1` or `https://` (`isAllowedBackendUrl`, enforced at config load).
- `Referrer-Policy: no-referrer`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`.
- QA defects compile out of normal and demo builds; `scripts/deploy.sh` refuses a QA build.
- No secrets in the history (gitleaks); `scripts/check-licenses.mjs` passes on the runtime dependencies.
