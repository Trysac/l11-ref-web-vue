#!/bin/sh
# make deploy: builds the backend-free demo (mock mode, MSW) and deploys dist/ to Cloudflare Pages
# at l11-ref-web-vue.<PORTFOLIO_DOMAIN> (wave-2 rule 4, protocol §7). Stops with a clear message
# when a setting is missing; never creates accounts, projects or DNS records (owner's checklist:
# docs/handoff/miguel-checklist.md).
set -eu
[ -f .env ] && set -a && . ./.env && set +a
if [ -n "${VITE_QA_BUGS:-}" ]; then echo "deploy: refusing a QA build (VITE_QA_BUGS is set); seeded defects never reach the demo." >&2; exit 1; fi
missing=""
for v in PORTFOLIO_DOMAIN CLOUDFLARE_ACCOUNT_ID CLOUDFLARE_API_TOKEN CF_PAGES_PROJECT; do
  eval "val=\${$v:-}"
  [ -z "$val" ] && missing="$missing $v"
done
if [ -n "$missing" ]; then
  echo "deploy: missing settings:$missing" >&2
  echo "        see docs/handoff/miguel-checklist.md (Cloudflare account, Pages project, domain)." >&2
  exit 1
fi
if [ -n "$(git status --porcelain)" ]; then
  echo "deploy: the working tree has uncommitted changes; commit or stash them first." >&2
  exit 1
fi
WRANGLER="${WRANGLER:-npx -y wrangler@4.161.0}"
# The API token is only for wrangler: keep it out of the build's environment.
env -u CLOUDFLARE_API_TOKEN VITE_AFORO_BACKEND=mock npm run build
node scripts/bundle-budget.mjs
# SPA fallback: every route serves index.html (Cloudflare Pages _redirects).
printf '/* /index.html 200\n' > dist/_redirects
$WRANGLER pages deploy dist --project-name "$CF_PAGES_PROJECT" --branch main
echo "deploy: done. Custom domain: https://l11-ref-web-vue.$PORTFOLIO_DOMAIN (set once in the Pages project)."
