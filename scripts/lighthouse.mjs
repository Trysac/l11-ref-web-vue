#!/usr/bin/env node
// Lighthouse as the spec's lighthouserc.json asks (mobile, simulated throttling, median of 3 runs on
// /login and /agenda; performance ≥ 90 and accessibility = 100), on the proxy-mode production build
// served by vite preview (:21173) with the reference oracle behind it. Desktop is recorded only.
// Writes evidence/lighthouse.json (hub evidence format). Needs a prior `vite build`.
import { chromium } from '@playwright/test';
import { execSync, spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import * as chromeLauncher from 'chrome-launcher';
import lighthouse from 'lighthouse';
import desktopConfig from 'lighthouse/core/config/desktop-config.js';
import { ORACLE_URL, startOracle, stop, waitFor } from './oracle.mjs';

const BASE = 'http://127.0.0.1:21173';
const PAGES = ['/login', '/agenda'];
const RUNS = Number(process.env.LH_RUNS ?? 3);
const GATES = { performance: 90, accessibility: 100 };
const CATEGORIES = ['performance', 'accessibility', 'best-practices', 'seo'];
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

const children = [];
let chrome;
try {
  children.push(startOracle());
  await waitFor(`${ORACLE_URL}/healthz`);
  children.push(
    spawn(process.platform === 'win32' ? 'npx.cmd' : 'npx', ['vite', 'preview'], {
      stdio: 'ignore',
      shell: process.platform === 'win32',
      env: { ...process.env, AFORO_API_URL: ORACLE_URL },
    }),
  );
  await waitFor(`${BASE}/`);
  chrome = await chromeLauncher.launch({
    chromePath: chromium.executablePath(),
    chromeFlags: ['--headless=new', '--no-sandbox'],
  });

  const results = [];
  for (const formFactor of ['mobile', 'desktop'])
    for (const page of PAGES) {
      const runs = [];
      for (let i = 0; i < (formFactor === 'mobile' ? RUNS : 1); i++) {
        const r = await lighthouse(
          `${BASE}${page}`,
          { port: chrome.port, output: 'json', logLevel: 'error', onlyCategories: CATEGORIES },
          formFactor === 'desktop' ? desktopConfig : undefined,
        );
        const a = r.lhr.audits;
        runs.push({
          scores: Object.fromEntries(
            Object.entries(r.lhr.categories).map(([k, v]) => [k, Math.round((v.score ?? 0) * 100)]),
          ),
          lcpMs: a['largest-contentful-paint']?.numericValue ?? 0,
          tbtMs: a['total-blocking-time']?.numericValue ?? 0,
          cls: a['cumulative-layout-shift']?.numericValue ?? 0,
        });
      }
      const scores = Object.fromEntries(
        CATEGORIES.map((c) => [c, median(runs.map((r) => r.scores[c] ?? 0))]),
      );
      const row = {
        formFactor,
        page,
        runs: runs.length,
        scores,
        lcpMs: Math.round(median(runs.map((r) => r.lcpMs))),
        tbtMs: Math.round(median(runs.map((r) => r.tbtMs))),
        cls: Math.round(median(runs.map((r) => r.cls)) * 1000) / 1000,
      };
      results.push(row);
      console.log(
        `${formFactor} ${page}: ${JSON.stringify(scores)} LCP ${row.lcpMs} ms TBT ${row.tbtMs} ms CLS ${row.cls}`,
      );
    }

  let commit = '0000000';
  try {
    commit = execSync('git rev-parse --short HEAD').toString().trim();
  } catch {
    /* not a checkout */
  }
  const slug = (p) => p.replace(/\//g, '') || 'root';
  const metrics = results.flatMap((r) => [
    ...Object.entries(r.scores).map(([k, v]) => ({
      name: `${r.formFactor}.${slug(r.page)}.${k.replaceAll('-', '_')}`,
      value: v,
      unit: 'score',
      higherIsBetter: true,
      method: `Lighthouse 13, ${r.formFactor}, simulated throttling, median of ${r.runs}`,
    })),
    {
      name: `${r.formFactor}.${slug(r.page)}.lcp_ms`,
      value: r.lcpMs,
      unit: 'ms',
      higherIsBetter: false,
      method: 'Lighthouse simulated',
    },
    {
      name: `${r.formFactor}.${slug(r.page)}.tbt_ms`,
      value: r.tbtMs,
      unit: 'ms',
      higherIsBetter: false,
      method: 'Lighthouse simulated',
    },
    {
      name: `${r.formFactor}.${slug(r.page)}.cls`,
      value: r.cls,
      unit: 'score',
      higherIsBetter: false,
      method: 'Lighthouse simulated',
    },
  ]);
  mkdirSync('evidence', { recursive: true });
  const evidence = {
    schemaVersion: 1,
    kind: 'lighthouse',
    project: 'l11-ref-web-vue',
    generatedAt: new Date().toISOString(),
    commit,
    hardware: `${os.cpus()[0]?.model?.trim()}, ${Math.round(os.totalmem() / 2 ** 30)} GB RAM`,
    metrics,
  };
  writeFileSync('evidence/lighthouse.json', `${JSON.stringify(evidence, null, 2)}\n`);
  const low = results
    .filter((r) => r.formFactor === 'mobile')
    .flatMap((r) =>
      Object.entries(GATES)
        .filter(([k, min]) => (r.scores[k] ?? 0) < min)
        .map(([k]) => `${r.page} ${k} ${r.scores[k]}`),
    );
  if (low.length) {
    console.error(`lighthouse: below budget: ${low.join(', ')}`);
    process.exitCode = 1;
  }
} finally {
  await chrome?.kill();
  children.forEach(stop);
}
