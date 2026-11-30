#!/usr/bin/env node
// Vendors the parts of the Aforo spec this client consumes (ADR-0006) from a checkout of
// Trysac/r1-aforo-spec next to this repository, records the source commit in spec/SOURCE and
// regenerates the OpenAPI types. `--check` fails if the vendored copy differs from the checkout.
//
//   node scripts/sync-spec.mjs [--spec ../r1-aforo-spec] [--check]
import { execFileSync, execSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const args = process.argv.slice(2);
const specDir = args.includes('--spec') ? args[args.indexOf('--spec') + 1] : '../r1-aforo-spec';
const check = args.includes('--check');
const FILES = [
  ['contract/openapi.yaml', 'openapi.yaml'],
  ['contract/problems.yaml', 'problems.yaml'],
  ['contract/seed/seed-v1.json', 'seed-v1.json'],
  ['design/tokens.json', 'tokens.json'],
  ['design/tokens.css', 'tokens.css'],
  ['i18n/en.json', 'i18n/en.json'],
  ['i18n/es.json', 'i18n/es.json'],
  ['packages/e2e/src/testids.ts', 'testids.ts'],
  ['packages/e2e/docs/testid-contract.md', 'testid-contract.md'],
];

if (!existsSync(join(specDir, 'contract/openapi.yaml'))) {
  if (check && existsSync('spec/SOURCE')) {
    console.log('spec sync: no spec checkout next to the repo; using the vendored copy in spec/');
    process.exit(0);
  }
  console.error(`spec sync: ${specDir} is not a checkout of Trysac/r1-aforo-spec`);
  process.exit(1);
}

const commit = execSync('git rev-parse HEAD', { cwd: specDir }).toString().trim();
const tag = (() => {
  try {
    return execSync('git describe --tags', { cwd: specDir }).toString().trim();
  } catch {
    return 'untagged';
  }
})();

const read = (p) => (existsSync(p) ? readFileSync(p, 'utf8') : null);
const diffs = [];
for (const [from, to] of FILES) if (read(join(specDir, from)) !== read(join('spec', to))) diffs.push(to);
const schemaDir = join(specDir, 'contract/schemas/components');
for (const f of readdirSync(schemaDir))
  if (read(join(schemaDir, f)) !== read(join('spec/schemas', f))) diffs.push(`schemas/${f}`);

if (check) {
  if (diffs.length) {
    console.error(`spec sync: vendored copy differs from ${specDir}: ${diffs.join(', ')}`);
    process.exit(1);
  }
  console.log(`spec sync: up to date with r1-aforo-spec ${tag}`);
  process.exit(0);
}

rmSync('spec', { recursive: true, force: true });
mkdirSync('spec/i18n', { recursive: true });
for (const [from, to] of FILES) cpSync(join(specDir, from), join('spec', to));
cpSync(schemaDir, 'spec/schemas', { recursive: true });
writeFileSync(
  'spec/SOURCE',
  `# Vendored from Trysac/r1-aforo-spec by scripts/sync-spec.mjs. Do not edit: change the spec and re-sync.\nrepository=https://github.com/Trysac/r1-aforo-spec\ncommit=${commit}\ndescribe=${tag}\n`,
);
mkdirSync('src/lib/api', { recursive: true });
execFileSync(
  process.execPath,
  ['node_modules/openapi-typescript/bin/cli.js', 'spec/openapi.yaml', '-o', 'src/lib/api/schema.d.ts'],
  {
    stdio: 'inherit',
  },
);
console.log(`spec sync: vendored r1-aforo-spec ${tag} (${commit.slice(0, 7)})`);
