#!/usr/bin/env node
// Initial-JS budget (card: target ≤ 75 KB gzip; ADR-0009 sets the hard ceiling of 125 KB). Measures the JS
// referenced by dist/index.html (entry + modulepreload): what a first visit downloads before any
// route chunk. The MSW demo chunk is excluded: it loads only in mock mode, after the entry.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const TARGET_KB = 75;
const CEILING_KB = 125;
const html = readFileSync('dist/index.html', 'utf8');
const scripts = [...html.matchAll(/src="\/?(assets\/[^"]+\.js)"/g)].map((m) => m[1]);
const preload = [...html.matchAll(/rel="modulepreload"[^>]*href="\/?(assets\/[^"]+\.js)"/g)].map((m) => m[1]);
const css = [...html.matchAll(/href="\/?(assets\/[^"]+\.css)"/g)].map((m) => m[1]);
const initial = [...new Set([...scripts, ...preload])];
const gz = (f) => gzipSync(readFileSync(join('dist', f)), { level: 9 }).length;
const kb = (b) => Math.round((b / 1024) * 10) / 10;
const initialJs = initial.reduce((s, f) => s + gz(f), 0);
const all = readdirSync('dist/assets').filter((f) => f.endsWith('.js'));
const routeChunks = all.filter((f) => !initial.includes(`assets/${f}`) && !f.startsWith('browser-'));
const out = {
  measuredAt: new Date().toISOString(),
  targetKbGzip: TARGET_KB,
  ceilingKbGzip: CEILING_KB,
  initialJsKbGzip: kb(initialJs),
  initialCssKbGzip: kb(css.reduce((s, f) => s + gz(f), 0)),
  largestRouteChunkKbGzip: kb(Math.max(0, ...routeChunks.map((f) => gz(join('assets', f))))),
  mockDemoChunkKbGzip: kb(
    all.filter((f) => f.startsWith('browser-')).reduce((s, f) => s + gz(join('assets', f)), 0),
  ),
  initialFiles: initial.map((f) => ({ file: f, kbGzip: kb(gz(f)) })),
  meetsTarget: initialJs / 1024 <= TARGET_KB,
  pass: initialJs / 1024 <= CEILING_KB,
};
mkdirSync('evidence/local', { recursive: true });
writeFileSync('evidence/local/bundle.json', `${JSON.stringify(out, null, 2)}\n`);
console.log(
  `bundle: initial JS ${out.initialJsKbGzip} KB gz (target ${TARGET_KB}, ceiling ${CEILING_KB}), CSS ${out.initialCssKbGzip} KB gz, largest route chunk ${out.largestRouteChunkKbGzip} KB gz`,
);
process.exit(out.pass ? 0 : 1);
