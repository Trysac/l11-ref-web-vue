#!/bin/sh
# Fallback for machines without GNU make: runs the Makefile recipe of a target.
# Usage: ./make <target>   (PowerShell: .\make.cmd <target>)
if command -v make >/dev/null 2>&1; then exec make "$@"; fi
target="${1:-help}"
case "$target" in
  ci|e2e|load) exec node scripts/run-target.mjs "$target" ;;
  setup) npm ci && exec node scripts/install-hooks.mjs ;;
  install) exec npm ci ;;
  sync) node scripts/sync-spec.mjs --spec "${SPEC:-../r1-aforo-spec}" && exec node scripts/gen-validators.mjs ;;
  dev) exec npm run dev ;;
  build) exec npm run build ;;
  preview) npm run build && exec npm run preview ;;
  up) exec node scripts/up.mjs ;;
  oracle) exec node scripts/oracle.mjs ;;
  test) exec npm test ;;
  report) exec npm run devlog:report ;;
  sbom) exec node scripts/sbom.mjs ;;
  deploy) exec sh scripts/deploy.sh ;;
  clean) rm -rf dist coverage reports test-results playwright-report .aforo-e2e ;;
  *) grep -hE '^[a-zA-Z_-]+:.*## ' Makefile | sed 's/:.*## /\t/' ;;
esac
