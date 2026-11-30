#!/usr/bin/env node
// Local validation runner (protocol §3.4: no GitHub Actions). Every target appends one line to
// devlog/ci.jsonl with the measured duration, the first failed step and the test counts.
import { execSync, spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';

const target = process.argv[2] ?? 'ci';
const npx = 'npx';
const npm = 'npm';

const has = (cmd) => spawnSync(cmd, ['version'], { stdio: 'ignore', shell: true }).status === 0;

/** @type {Record<string, {name: string, cmd: string, optional?: () => string | null}[]>} */
const TARGETS = {
  ci: [
    { name: 'format', cmd: `${npx} prettier --check .` },
    { name: 'lint', cmd: `${npm} run -s lint` },
    { name: 'typecheck', cmd: `${npx} vue-tsc -b --noEmit` },
    {
      name: 'test+coverage',
      cmd: `${npx} vitest run --coverage --reporter=default --reporter=json --outputFile.json=coverage/vitest.json`,
    },
    { name: 'spec-sync', cmd: 'node scripts/sync-spec.mjs --check' },
    { name: 'testid-contract', cmd: 'node scripts/check-testids.mjs' },
    { name: 'security-scan', cmd: 'node scripts/check-security.mjs' },
    {
      name: 'gitleaks',
      cmd: 'gitleaks dir . --no-banner --redact --config .gitleaks.toml',
      // Required: a machine without gitleaks fails the gate unless ALLOW_NO_GITLEAKS=1 is set on purpose.
      optional: () =>
        has('gitleaks') || process.env.ALLOW_NO_GITLEAKS !== '1' ? null : 'waived with ALLOW_NO_GITLEAKS=1',
    },
    { name: 'audit-runtime-deps', cmd: `${npm} audit --omit=dev --audit-level=moderate` },
    { name: 'licenses', cmd: 'node scripts/check-licenses.mjs' },
  ],
  e2e: [{ name: 'e2e', cmd: 'node scripts/e2e.mjs' }],
  load: [
    { name: 'build', cmd: `${npm} run build`, env: { VITE_AFORO_BACKEND: 'proxy' } },
    { name: 'bundle-budget', cmd: 'node scripts/bundle-budget.mjs' },
    { name: 'lighthouse', cmd: 'node scripts/lighthouse.mjs' },
  ],
};

const steps = TARGETS[target];
if (!steps) {
  console.error(`Unknown target "${target}". Known: ${Object.keys(TARGETS).join(', ')}`);
  process.exit(2);
}

const git = (args) => {
  try {
    return execSync(`git ${args}`, { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim();
  } catch {
    return null;
  }
};

if (target === 'ci') rmSync('coverage/vitest.json', { force: true });
if (target === 'e2e') rmSync('test-results/e2e.json', { force: true });

const started = Date.now();
let failed = null;
const skipped = [];
for (const step of steps) {
  const reason = step.optional?.();
  if (reason) {
    skipped.push(`${step.name} (${reason})`);
    console.log(`\n-- skip ${step.name}: ${reason}`);
    continue;
  }
  console.log(`\n-- ${step.name}: ${step.cmd}`);
  const res = spawnSync(step.cmd, { stdio: 'inherit', shell: true, env: { ...process.env, ...step.env } });
  if (res.status !== 0) {
    failed = step.name;
    break;
  }
}

let testsTotal = null;
let testsFailed = null;
if (target === 'ci' && existsSync('coverage/vitest.json')) {
  try {
    const r = JSON.parse(readFileSync('coverage/vitest.json', 'utf8'));
    testsTotal = r.numTotalTests;
    testsFailed = r.numFailedTests;
  } catch {
    /* counts stay null */
  }
}
if (target === 'e2e' && existsSync('test-results/e2e.json')) {
  try {
    const r = JSON.parse(readFileSync('test-results/e2e.json', 'utf8'));
    testsTotal = (r.stats?.expected ?? 0) + (r.stats?.unexpected ?? 0) + (r.stats?.flaky ?? 0);
    testsFailed = r.stats?.unexpected ?? 0;
  } catch {
    /* counts stay null */
  }
}

const minutes = Math.round(((Date.now() - started) / 60000) * 100) / 100;
const local = new Date(Date.now() - 5 * 3600000).toISOString().slice(0, 19);
const line = {
  schema: 'devlog.v1',
  type: 'ci',
  at: `${local}-05:00`,
  branch: git('rev-parse --abbrev-ref HEAD'),
  sha: git('rev-parse --short HEAD'),
  target,
  conclusion: failed ? 'failure' : 'success',
  minutes,
  failed_step: failed,
  tests_total: testsTotal,
  tests_failed: testsFailed,
  skipped,
};
if (process.env.DEVLOG_SKIP !== '1') {
  mkdirSync('devlog', { recursive: true });
  appendFileSync('devlog/ci.jsonl', `${JSON.stringify(line)}\n`);
}
console.log(`\n${target}: ${line.conclusion} in ${minutes} min${failed ? ` (failed at ${failed})` : ''}`);
if (skipped.length) console.log(`skipped: ${skipped.join('; ')}`);
process.exit(failed ? 1 : 0);
