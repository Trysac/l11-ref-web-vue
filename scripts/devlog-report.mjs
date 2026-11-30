#!/usr/bin/env node
// Aggregates devlog/*.jsonl into docs/development-report.md with simple SVG charts
// (protocol §4.3). No external services; every figure comes from the JSONL files.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';

const jsonl = (p) =>
  existsSync(p)
    ? readFileSync(p, 'utf8')
        .split('\n')
        .filter((l) => l.trim())
        .map((l) => JSON.parse(l))
    : [];
const sessions = jsonl('devlog/sessions.jsonl');
const errors = jsonl('devlog/errors.jsonl');
const phases = jsonl('devlog/phases.jsonl');
const ci = jsonl('devlog/ci.jsonl');
const adrs = existsSync('docs/adr') ? readdirSync('docs/adr').filter((f) => /^\d{4}-/.test(f)) : [];
const tasksDir = existsSync('odd/tasks') ? readdirSync('odd/tasks') : [];
const taskRows = tasksDir.flatMap((f) =>
  readFileSync(`odd/tasks/${f}`, 'utf8')
    .split('\n')
    .filter((l) => /^\|\s*T\w+\s*\|/.test(l)),
);
const needsOpen = taskRows.filter((l) => /\|\s*needs-miguel/.test(l)).length;
const fmt = (n, d = 0) =>
  n === null || n === undefined || Number.isNaN(n)
    ? '—'
    : Number(n).toLocaleString('en-US', { maximumFractionDigits: d });
const sum = (arr, f) => arr.reduce((a, x) => a + (Number(f(x)) || 0), 0);

const minutes = sum(sessions, (s) => s.minutes);
const tokens = {
  input: sum(sessions, (s) => s.tokens?.input),
  output: sum(sessions, (s) => s.tokens?.output),
  cache_creation: sum(sessions, (s) => s.tokens?.cache_creation),
  cache_read: sum(sessions, (s) => s.tokens?.cache_read),
};
const cost = sum(sessions, (s) => s.cost_usd);
const tokenSources = [...new Set(sessions.map((s) => s.token_source))];
const byCat = {};
const byDetector = {};
for (const e of errors) {
  byCat[e.category] = (byCat[e.category] ?? 0) + 1;
  byDetector[e.detected_by] = (byDetector[e.detected_by] ?? 0) + 1;
}
const meanFix = errors.length ? sum(errors, (e) => e.minutes_to_fix) / errors.length : null;
const recurrences = errors.filter((e) => e.recurrence_of).length;
const ciByTarget = {};
for (const c of ci) {
  const t = (ciByTarget[c.target] ??= { runs: 0, ok: 0, minutes: 0 });
  t.runs++;
  if (c.conclusion === 'success') t.ok++;
  t.minutes += c.minutes ?? 0;
}
// "Green at first try": a run is first-try green when the previous run of the same target on the
// same commit did not exist (i.e. first validation of that commit) and it succeeded.
const seen = new Set();
let firstTries = 0;
let firstTryGreen = 0;
for (const c of ci) {
  const key = `${c.target}:${c.sha}`;
  if (seen.has(key)) continue;
  seen.add(key);
  firstTries++;
  if (c.conclusion === 'success') firstTryGreen++;
}

// ---- SVG charts ----
mkdirSync('docs/img/devlog', { recursive: true });
function barChart(file, title, entries) {
  const W = 560;
  const rowH = 26;
  const H = 40 + entries.length * rowH;
  const max = Math.max(1, ...entries.map(([, v]) => v));
  const rows = entries
    .map(([k, v], i) => {
      const y = 32 + i * rowH;
      const w = Math.round((v / max) * 330);
      return `<text x="8" y="${y + 15}" font-size="13" fill="#1b1f1d">${k}</text><rect x="190" y="${y + 3}" width="${w}" height="16" rx="3" fill="#0b6e63"/><text x="${196 + w}" y="${y + 16}" font-size="12" fill="#1b1f1d">${v}</text>`;
    })
    .join('');
  writeFileSync(
    `docs/img/devlog/${file}`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${title}"><rect width="100%" height="100%" fill="#ffffff"/><text x="8" y="20" font-size="15" font-weight="bold" fill="#1b1f1d">${title}</text>${rows}</svg>\n`,
  );
}
function lineChart(file, title, points, unit) {
  const W = 560;
  const H = 200;
  if (points.length === 0) return;
  const max = Math.max(...points.map((p) => p.v)) * 1.1 || 1;
  const x = (i) => 40 + (i / Math.max(1, points.length - 1)) * (W - 60);
  const y = (v) => H - 30 - (v / max) * (H - 60);
  const path = points.map((p, i) => `${x(i)},${y(p.v)}`).join(' ');
  writeFileSync(
    `docs/img/devlog/${file}`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${title}"><rect width="100%" height="100%" fill="#ffffff"/><text x="8" y="20" font-size="15" font-weight="bold" fill="#1b1f1d">${title}</text><line x1="40" x2="${W - 20}" y1="${H - 30}" y2="${H - 30}" stroke="#d5d2c9"/><polyline fill="none" stroke="#0b6e63" stroke-width="3" points="${path}"/>${points.map((p, i) => `<circle cx="${x(i)}" cy="${y(p.v)}" r="3" fill="#0b6e63"/>`).join('')}<text x="40" y="${H - 10}" font-size="11" fill="#4d5652">${points[0].label}</text><text x="${W - 20}" y="${H - 10}" font-size="11" fill="#4d5652" text-anchor="end">${points.at(-1).label}</text><text x="${W - 20}" y="${y(points.at(-1).v) - 8}" font-size="12" fill="#1b1f1d" text-anchor="end">${points.at(-1).v} ${unit}</text></svg>\n`,
  );
}
barChart(
  'errors-by-category.svg',
  'Errors by category',
  Object.entries(byCat).sort((a, b) => b[1] - a[1]),
);
barChart(
  'errors-by-detector.svg',
  'Errors by detector',
  Object.entries(byDetector).sort((a, b) => b[1] - a[1]),
);
const testPoints = ci
  .filter((c) => c.target === 'ci' && c.tests_total)
  .map((c) => ({ v: c.tests_total, label: c.at.slice(5, 16).replace('T', ' ') }));
lineChart('tests-over-time.svg', 'Tests per local validation (make ci)', testPoints, 'tests');
barChart(
  'ci-runs.svg',
  'Local validations (success / runs)',
  Object.entries(ciByTarget).map(([k, v]) => [`${k} (${v.ok}/${v.runs})`, v.runs]),
);

// ---- Markdown ----
const lines = [];
lines.push('# Development report', '');
lines.push('> Generated by `scripts/devlog-report.mjs` from `devlog/*.jsonl`. Do not edit by hand.', '');
lines.push('## Totals', '');
lines.push('| Metric | Value |', '|---|---|');
lines.push(`| Sessions | ${sessions.length} |`);
lines.push(`| Hours (measured) | ${fmt(minutes / 60, 1)} |`);
lines.push(`| Tokens input / output | ${fmt(tokens.input)} / ${fmt(tokens.output)} |`);
lines.push(`| Tokens cache creation / read | ${fmt(tokens.cache_creation)} / ${fmt(tokens.cache_read)} |`);
lines.push(`| Cost, API-equivalent (USD) | ${fmt(cost, 2)} |`);
lines.push(`| Token source | ${tokenSources.join(', ') || '—'} |`);
lines.push(`| Errors logged | ${errors.length} |`);
lines.push(`| Mean time to fix (min) | ${fmt(meanFix, 1)} |`);
lines.push(`| Recurrence rate | ${errors.length ? fmt((recurrences / errors.length) * 100, 1) : '—'} % |`);
lines.push(
  `| Local validations | ${ci.length} (${Object.entries(ciByTarget)
    .map(([k, v]) => `${k}: ${v.ok}/${v.runs}`)
    .join(', ')}) |`,
);
lines.push(
  `| Validations green at the first run of a commit | ${firstTries ? fmt((firstTryGreen / firstTries) * 100, 1) : '—'} % (${firstTryGreen}/${firstTries}) |`,
);
lines.push(`| ADRs | ${adrs.length} |`);
lines.push(`| needs-miguel rows open | ${needsOpen} |`, '');
lines.push('## By phase', '');
lines.push(
  '| Phase | Minutes | Sessions | Errors | Tests | Domain coverage | Exit criteria |',
  '|---|---|---|---|---|---|---|',
);
for (const p of phases)
  lines.push(
    `| ${p.phase} | ${fmt(p.minutes)} | ${p.sessions ?? '—'} | ${p.errors ?? '—'} | ${p.tests_total ?? '—'} | ${p.coverage_pct ?? '—'} | ${p.exit_criteria} |`,
  );
if (phases.length === 0) lines.push('| — | | | | | | |');
lines.push('', '## Errors', '');
lines.push(
  '![Errors by category](img/devlog/errors-by-category.svg)',
  '',
  '![Errors by detector](img/devlog/errors-by-detector.svg)',
  '',
);
lines.push('| ID | Phase | Category | Detected by | Symptom | Minutes |', '|---|---|---|---|---|---|');
for (const e of errors)
  lines.push(
    `| ${e.id} | ${e.phase} | ${e.category} | ${e.detected_by} | ${e.symptom.replaceAll('|', '/')} | ${e.minutes_to_fix} |`,
  );
lines.push('', '## Tests and validations', '');
lines.push(
  '![Tests over time](img/devlog/tests-over-time.svg)',
  '',
  '![Local validations](img/devlog/ci-runs.svg)',
  '',
);
lines.push('## Sessions', '');
lines.push(
  '| ID | Start | Minutes | Phase | Tests | Coverage | Tokens out | Notes |',
  '|---|---|---|---|---|---|---|---|',
);
for (const s of sessions)
  lines.push(
    `| ${s.id} | ${s.start} | ${s.minutes} | ${s.phase} | ${s.tests_passed ?? '—'}/${s.tests_total ?? '—'} | ${s.coverage_pct ?? '—'} | ${fmt(s.tokens?.output)} | ${(s.notes ?? '').replaceAll('|', '/')} |`,
  );
lines.push('', '## What worked and what we would improve in the process', '');
const wc = existsSync('devlog/retrospective.md')
  ? readFileSync('devlog/retrospective.md', 'utf8').trim()
  : '_Pending: devlog/retrospective.md._';
lines.push(wc, '');
mkdirSync('docs', { recursive: true });
writeFileSync('docs/development-report.md', lines.join('\n'));
console.log(
  `docs/development-report.md: ${sessions.length} sessions, ${errors.length} errors, ${ci.length} validations`,
);
