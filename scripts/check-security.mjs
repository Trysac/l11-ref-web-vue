#!/usr/bin/env node
// Security checks from the L11 card: no raw HTML injection (no v-html), no runtime code generation,
// tokens in memory with a per-tab mirror (ADR-0003), strict CSP (no 'unsafe-inline' scripts, no 'unsafe-eval'), backend URL
// validation present.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

function files(dir) {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory()
      ? files(p)
      : /\.(tsx?|js|vue)$/.test(n) && !/\.test\./.test(n)
        ? [p]
        : [];
  });
}
const problems = [];
for (const f of [...files('src'), ...files('mocks')]) {
  if (f.endsWith('validators.gen.js')) continue;
  const text = readFileSync(f, 'utf8');
  text.split('\n').forEach((line, i) => {
    if (/^\s*(\/\/|\*)/.test(line)) return;
    if (/\bv-html\b|dangerouslySetInnerHTML|\.innerHTML\s*=|\.outerHTML\s*=/.test(line))
      problems.push(`${f}:${i + 1}: raw HTML injection`);
    if (/\beval\s*\(|new\s+Function\s*\(/.test(line)) problems.push(`${f}:${i + 1}: runtime code generation`);
    if (/localStorage\.setItem\([^)]*(token|Token)/.test(line))
      problems.push(`${f}:${i + 1}: token in localStorage`);
  });
}
const gen = readFileSync('src/lib/validators.gen.js', 'utf8');
if (/new Function|\beval\(/.test(gen))
  problems.push('src/lib/validators.gen.js: generated validators use eval');
const html = readFileSync('index.html', 'utf8');
const csp = /http-equiv="Content-Security-Policy"\s+content="([^"]+)"/.exec(html)?.[1] ?? '';
if (!csp) problems.push('index.html: no Content-Security-Policy meta');
const scriptSrc = /script-src([^;]*)/.exec(csp)?.[1] ?? '';
if (/unsafe-inline|unsafe-eval/.test(scriptSrc))
  problems.push(`index.html: script-src allows unsafe code (${scriptSrc.trim()})`);
/// Cloudflare Web Analytics (cookieless): Pages injects its beacon; the CSP allows exactly its script and report hosts.
if (!/\bhttps:\/\/static\.cloudflareinsights\.com\b/.test(scriptSrc))
  problems.push('index.html: script-src does not allow the Cloudflare Web Analytics beacon');
if (!/connect-src[^;]*https:\/\/cloudflareinsights\.com/.test(csp))
  problems.push('index.html: connect-src does not allow Cloudflare Web Analytics reports');
// Tokens: the session store keeps them in memory only, never in web storage or cookies (ADR-0003).
const sessionSrc = readFileSync('src/stores/session.ts', 'utf8');
if (/\b(localStorage|sessionStorage|indexedDB)\b|document\.cookie/.test(sessionSrc))
  problems.push('src/stores/session.ts: tokens must live in memory only');
// Only the per-tab mirror may write tokens to web storage, and only to sessionStorage.
const persistSrc = readFileSync('src/lib/session-persist.ts', 'utf8');
if (/\b(localStorage|indexedDB)\b|document\.cookie/.test(persistSrc))
  problems.push('src/lib/session-persist.ts: tokens may be mirrored to sessionStorage only');
for (const f of [...files('src'), ...files('mocks')]) {
  // mocks/browser.ts keeps the mock database (no tokens) across reloads in the demo build.
  if (/(session-persist|qaBugs)\.ts$|mocks[\\/]browser\.ts$/.test(f)) continue;
  if (/sessionStorage\.setItem/.test(readFileSync(f, 'utf8')))
    problems.push(`${f}: sessionStorage write outside session-persist`);
}
// The backend URL policy must exist and be enforced on AFORO_API_URL.
if (!/isAllowedBackendUrl\(apiTarget\)/.test(readFileSync('vite.config.ts', 'utf8')))
  problems.push('vite.config.ts: AFORO_API_URL is not validated with isAllowedBackendUrl');
if (!/function isAllowedBackendUrl/.test(readFileSync('src/lib/backend-url.ts', 'utf8')))
  problems.push('src/lib/backend-url.ts: backend URL validation missing');

if (problems.length) {
  console.error(`security scan: ${problems.length} problem(s)\n${problems.join('\n')}`);
  process.exit(1);
}
console.log('security scan: ok (no raw HTML, no eval, tokens in memory only, strict script CSP)');
