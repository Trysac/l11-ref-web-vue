// Runs the spec's shared E2E suite (@aforo/e2e, 28 scenarios × 2 projects) against this client in
// proxy mode, backed by the reference oracle. No Docker: oracle (Python venv) + vite preview.
// Extra args go to Playwright, e.g. `node scripts/e2e.mjs --grep E2E-007 --project chromium-desktop`.
import { spawn, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ORACLE_URL, SPEC_DIR, startOracle, stop, waitFor } from './oracle.mjs';

const root = resolve(fileURLToPath(import.meta.url), '../..');
const WEB_PORT = 21173;
const WEB_URL = `http://127.0.0.1:${WEB_PORT}`;
const suiteSrc = resolve(SPEC_DIR, 'packages/e2e');
const suite = resolve(root, '.aforo-e2e');
const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const extra = process.argv.slice(2);
const skipBuild = extra.includes('--no-build');
const pwArgs = extra.filter((a) => a !== '--no-build');

// 1. The suite, copied next to our node_modules so it resolves our pinned Playwright.
rmSync(suite, { recursive: true, force: true });
for (const part of ['src', 'tests', 'playwright.config.ts', 'tsconfig.json', 'lighthouserc.json'])
  if (existsSync(resolve(suiteSrc, part)))
    cpSync(resolve(suiteSrc, part), resolve(suite, part), { recursive: true });

// 2. Production build talking to the same-origin proxy (ADR-0005).
if (!skipBuild) {
  const b = spawnSync(npx, ['vite', 'build'], {
    cwd: root,
    stdio: 'inherit',
    shell: process.platform === 'win32',
    env: { ...process.env, VITE_AFORO_BACKEND: 'proxy' },
  });
  if (b.status !== 0) process.exit(b.status ?? 1);
}

const children = [];
const cleanup = () => children.forEach(stop);
process.on('exit', cleanup);
process.on('SIGINT', () => process.exit(130));

let status = 1;
try {
  children.push(startOracle());
  await waitFor(`${ORACLE_URL}/healthz`);
  children.push(
    spawn(npx, ['vite', 'preview'], {
      cwd: root,
      stdio: 'ignore',
      shell: process.platform === 'win32',
      env: { ...process.env, AFORO_API_URL: ORACLE_URL },
    }),
  );
  await waitFor(`${WEB_URL}/`);
  mkdirSync(resolve(root, 'test-results'), { recursive: true });
  const run = spawnSync(
    npx,
    ['playwright', 'test', '-c', resolve(suite, 'playwright.config.ts'), '--reporter=list,json', ...pwArgs],
    {
      cwd: root,
      stdio: 'inherit',
      shell: process.platform === 'win32',
      env: {
        ...process.env,
        AFORO_WEB_URL: WEB_URL,
        AFORO_API_URL: ORACLE_URL,
        PLAYWRIGHT_JSON_OUTPUT_NAME: resolve(root, 'test-results/e2e.json'),
      },
    },
  );
  status = run.status ?? 1;
} catch (e) {
  console.error(String(e));
} finally {
  cleanup();
}
process.exit(status);
