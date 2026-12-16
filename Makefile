# L11 · Aforo Web · Vue — local validation and developer commands (protocol §3.4: no CI service).
# Without GNU make: ./make <target> (Git Bash) or .\make.cmd <target> (PowerShell).
SHELL := /bin/sh
.DEFAULT_GOAL := help
NODE ?= node
NPM ?= npm
SPEC ?= ../r1-aforo-spec

.PHONY: help setup install sync dev build preview up test ci e2e lighthouse oracle report sbom deploy clean

help: ## List targets
	@grep -hE '^[a-zA-Z_-]+:.*?## ' $(MAKEFILE_LIST) | awk 'BEGIN{FS=":.*?## "}{printf "  %-10s %s\n", $$1, $$2}'

setup: install ## Install dependencies and git hooks (pre-push runs make ci)
	$(NODE) scripts/install-hooks.mjs

install: ## npm ci (project-local)
	$(NPM) ci

sync: ## Vendor the spec from $(SPEC), regenerate API types and validators
	$(NODE) scripts/sync-spec.mjs --spec $(SPEC) && $(NODE) scripts/gen-validators.mjs

dev: ## Vite dev server on 127.0.0.1:21100 (mock backend by default)
	$(NPM) run dev

build: ## Production build (VITE_AFORO_BACKEND=mock|proxy, default mock)
	$(NPM) run build

preview: build ## Serve dist/ on 127.0.0.1:21173 with the /api proxy to AFORO_API_URL
	$(NPM) run preview

up: ## Oracle + proxy build + preview (WEB_PORT=4173 for the scoreboard harness)
	$(NODE) scripts/up.mjs

test: ## Unit and component tests (Vitest + Testing Library + MSW)
	$(NPM) test

ci: ## Local gate: format, lint, types, tests+coverage, spec sync check, contract coverage, gitleaks, audit, licences
	$(NODE) scripts/run-target.mjs ci

e2e: ## Shared @aforo/e2e suite + own tests against the reference oracle (needs $(SPEC) and Python deps)
	$(NODE) scripts/run-target.mjs e2e

lighthouse: ## Build + Lighthouse (performance >= 90, accessibility = 100) + bundle budget
	$(NODE) scripts/run-target.mjs load

oracle: ## Run the spec's reference oracle on 127.0.0.1:21180 (test mode, fixed clock)
	$(NODE) scripts/oracle.mjs

report: ## Regenerate docs/development-report.md from devlog/
	$(NPM) run devlog:report

sbom: ## Write sbom.cdx.json (CycloneDX 1.6, runtime deps)
	$(NODE) scripts/sbom.mjs

deploy: ## Cloudflare Pages (static demo with MSW); stops with instructions if settings are missing
	sh scripts/deploy.sh

clean: ## Remove build and test outputs
	rm -rf dist coverage reports test-results playwright-report .aforo-e2e
