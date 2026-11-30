#!/usr/bin/env node
// Licence gate (standard 5.12): every runtime dependency (shipped in the bundle) must carry a
// permissive licence compatible with a proprietary app. Dev tools are listed but not gated.
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const ALLOWED = new Set([
  'MIT',
  'ISC',
  'Apache-2.0',
  'BSD-2-Clause',
  'BSD-3-Clause',
  '0BSD',
  'BlueOak-1.0.0',
  'CC0-1.0',
  'Unlicense',
  'Python-2.0',
  'MIT-0',
]);
const lock = JSON.parse(readFileSync('package-lock.json', 'utf8'));
const rows = [];
const bad = [];
for (const [path, meta] of Object.entries(lock.packages ?? {})) {
  if (!path.startsWith('node_modules/')) continue;
  const name = path.slice(path.lastIndexOf('node_modules/') + 13);
  let license = meta.license;
  if (!license) {
    const pj = join(path, 'package.json');
    if (existsSync(pj)) {
      const p = JSON.parse(readFileSync(pj, 'utf8'));
      license = typeof p.license === 'string' ? p.license : p.license?.type;
    }
  }
  license = license ?? 'UNKNOWN';
  const runtime = !meta.dev;
  rows.push({ name, version: meta.version, license, runtime });
  if (!runtime) continue;
  const ids = license.replace(/[()]/g, '').split(/\s+OR\s+|\s+AND\s+/);
  const ok = license.includes(' OR ') ? ids.some((i) => ALLOWED.has(i)) : ids.every((i) => ALLOWED.has(i));
  if (!ok) bad.push(`${name}@${meta.version}: ${license}`);
}
mkdirSync('evidence/local', { recursive: true });
writeFileSync('evidence/local/licenses.json', JSON.stringify(rows, null, 2));
const runtimeCount = rows.filter((r) => r.runtime).length;
if (bad.length) {
  console.error(
    `licence gate: ${bad.length} runtime package(s) with a non-permissive licence:\n${bad.join('\n')}`,
  );
  process.exit(1);
}
console.log(
  `licence gate: ok (${runtimeCount} runtime packages, ${rows.length - runtimeCount} dev packages listed)`,
);
