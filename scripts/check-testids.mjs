#!/usr/bin/env node
// Contract coverage: every `data-testid` of the spec's contract (spec/testids.ts) must be rendered
// somewhere in src/, and every route of the contract must be registered. Fails with the missing ids.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const contract = readFileSync('spec/testids.ts', 'utf8');
const ids = [...contract.matchAll(/\bid:\s*"([a-z0-9-]+)"/g)].map((m) => m[1]);
const routes = [...contract.matchAll(/^\s+\w+:\s*(?:"([^"]+)"|\(\w+: string\) => `([^`]+)`)/gm)]
  .map((m) => m[1] ?? m[2])
  .filter((r) => r && r.startsWith('/'))
  .map((r) => r.replace(/\$\{\w+\}/g, '$'));

function files(dir) {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? files(p) : /\.(tsx?|vue)$/.test(n) && !/\.test\./.test(n) ? [p] : [];
  });
}
const source = files('src')
  .map((f) => readFileSync(f, 'utf8'))
  .join('\n');
const missing = ids.filter((id) => !source.includes(`'${id}'`) && !source.includes(`"${id}"`));
const routeSrc = readFileSync('src/router.ts', 'utf8');
const missingRoutes = routes.filter(
  (r) => !routeSrc.includes(`'${r.replace('$', ':eventId')}'`) && !routeSrc.includes(`'${r}'`),
);

if (ids.length < 90) {
  console.error(`testid contract: only ${ids.length} ids parsed from spec/testids.ts (parser out of date?)`);
  process.exit(1);
}
if (missing.length || missingRoutes.length) {
  if (missing.length)
    console.error(`testid contract: ${missing.length} id(s) not rendered in src/: ${missing.join(', ')}`);
  if (missingRoutes.length)
    console.error(`testid contract: route(s) not registered: ${missingRoutes.join(', ')}`);
  process.exit(1);
}
console.log(`testid contract: all ${ids.length} ids and ${routes.length} routes present`);
