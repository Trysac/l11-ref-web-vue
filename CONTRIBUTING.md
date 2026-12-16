# Contributing

```sh
sh scripts/fetch-node.sh   # once: project-local Node from .node-version (checksum verified)
./make setup              # npm ci + git hooks (pre-push runs make ci)
./make dev                # http://127.0.0.1:21020, mock backend
./make ci                 # local gate: format, lint, types, tests+coverage, spec sync, testid contract, security, gitleaks, audit, licences
./make e2e                # shared @aforo/e2e suite against the reference oracle (needs ../r1-aforo-spec and its venv)
./make lighthouse               # proxy build, bundle budget, Lighthouse
```

- The spec is vendored: never edit `spec/`; run `make sync` against a newer `r1-aforo-spec` checkout.
- Every `data-testid` (through the `testId` directive), role and accessible name comes from `spec/testid-contract.md`.
- UI text comes only from `spec/i18n/{en,es}.json`.
- Decisions go to `docs/adr/` (MADR); the build log goes to `devlog/`.
- Branches `feat/*`, `fix/*`, `docs/*`; merge to `main` with `--no-ff` after `make ci` passes.
