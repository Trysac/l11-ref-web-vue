// Starts the spec's Python reference oracle (r1-aforo-spec) in test mode on :21180, without Docker.
// The venv lives outside the repo (../.venvs/aforo-oracle); `make setup` documents how to create it.
// Usage: node scripts/oracle.mjs            -> runs in the foreground until Ctrl+C
//        import { startOracle } from ...    -> used by scripts/e2e.mjs
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(import.meta.url), '../..');
export const SPEC_DIR = resolve(process.env.AFORO_SPEC_DIR ?? resolve(root, '../r1-aforo-spec'));
export const ORACLE_PORT = Number(process.env.AFORO_ORACLE_PORT ?? 21180);
export const ORACLE_URL = `http://127.0.0.1:${ORACLE_PORT}`;

function python() {
  const venv = resolve(process.env.AFORO_ORACLE_VENV ?? resolve(root, '../.venvs/aforo-oracle'));
  const exe =
    process.platform === 'win32' ? resolve(venv, 'Scripts/python.exe') : resolve(venv, 'bin/python');
  if (!existsSync(exe))
    throw new Error(`oracle venv not found at ${venv}; see README "Quick start" (oracle venv)`);
  return exe;
}

export async function waitFor(url, timeoutMs = 30_000) {
  const until = Date.now() + timeoutMs;
  while (Date.now() < until) {
    try {
      const r = await fetch(url);
      if (r.status < 500) return;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`timed out waiting for ${url}`);
}

export function startOracle({ stdio = 'ignore' } = {}) {
  if (!existsSync(resolve(SPEC_DIR, 'src/aforo_oracle')))
    throw new Error(`spec checkout not found at ${SPEC_DIR}`);
  return spawn(python(), ['-m', 'aforo_oracle', '--port', String(ORACLE_PORT)], {
    cwd: SPEC_DIR,
    stdio,
    env: {
      ...process.env,
      AFORO_TEST_MODE: 'true',
      AFORO_CLOCK_FIXED: process.env.AFORO_CLOCK_FIXED ?? '2027-03-01T12:00:00Z',
      PYTHONPATH: 'src',
    },
  });
}

/** Kills a child and its descendants (Windows needs taskkill for the tree). */
export function stop(child) {
  if (!child || child.exitCode !== null) return;
  if (process.platform === 'win32')
    spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
  else child.kill('SIGTERM');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const child = startOracle({ stdio: 'inherit' });
  await waitFor(`${ORACLE_URL}/healthz`);
  console.log(
    `oracle ready at ${ORACLE_URL} (test mode, clock ${process.env.AFORO_CLOCK_FIXED ?? '2027-03-01T12:00:00Z'})`,
  );
  process.on('SIGINT', () => {
    stop(child);
    process.exit(0);
  });
}
