// `make up`: the reference oracle (:21180) + a proxy-mode production build served by vite preview
// (:21173, or WEB_PORT for the scoreboard harness, e.g. WEB_PORT=4173). Ctrl+C stops both.
import { spawn, spawnSync } from 'node:child_process';
import { ORACLE_URL, startOracle, stop, waitFor } from './oracle.mjs';

const port = process.env.WEB_PORT ?? '21173';
const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const shell = process.platform === 'win32';
const b = spawnSync(npx, ['vite', 'build'], {
  stdio: 'inherit',
  shell,
  env: { ...process.env, VITE_AFORO_BACKEND: 'proxy' },
});
if (b.status !== 0) process.exit(b.status ?? 1);
const oracle = startOracle();
await waitFor(`${ORACLE_URL}/healthz`);
const web = spawn(npx, ['vite', 'preview', '--port', port], {
  stdio: 'inherit',
  shell,
  env: { ...process.env, AFORO_API_URL: ORACLE_URL },
});
await waitFor(`http://127.0.0.1:${port}/`);
console.log(`Aforo web on http://127.0.0.1:${port} (proxy → ${ORACLE_URL}). Ctrl+C to stop.`);
const down = () => {
  stop(web);
  stop(oracle);
  process.exit(0);
};
process.on('SIGINT', down);
process.on('SIGTERM', down);
