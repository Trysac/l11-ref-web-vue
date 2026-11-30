#!/usr/bin/env node
// UX audit capture (00a 05-seguimiento/tanda-2026-11/auditoria-ui-ux.md), shared by the Aforo webs
// (L09, L10): every screen of the backend-free demo at 375, 768, 1366 and 1440 px in light and dark,
// with axe (WCAG 2.x A/AA), horizontal-overflow and touch-target checks. Needs the mock build served.
// Usage: node scripts/capture-screens.mjs <base-url> <out-dir> [--only=375,1440] [--pages=agenda,event]
//        node scripts/capture-screens.mjs <base-url> <out-dir> --showcase   (README screenshots)
import { AxeBuilder } from '@axe-core/playwright';
import { chromium } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const BASE = (process.argv[2] ?? 'http://127.0.0.1:21173').replace(/\/$/, '');
const out = process.argv[3] ?? 'evidence/ux/before';
const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1];
const showcase = process.argv.includes('--showcase');
const seed = JSON.parse(readFileSync('spec/seed-v1.json', 'utf8'));
const ev = seed.fixtures.events;
const PAGES = [
  ['agenda', '/agenda'],
  ['event', `/events/${ev.northwindOpen}`],
  ['event-full', `/events/${ev.northwindFull}`],
  ['my-bookings', '/my-bookings'],
  ['staff', `/staff?event=${ev.northwindOpen}`],
  ['manage-events', '/manage/events'],
  ['manage-venues', '/manage/venues'],
  ['webhooks', '/webhooks'],
  ['audit', '/audit'],
].filter(([n]) => !arg('pages') || arg('pages').split(',').includes(n));

async function signIn(page) {
  await page.goto(`${BASE}/login`);
  await page.getByTestId('login-email').fill('ava@aforo.example');
  await page.getByTestId('login-password').fill(seed.defaults.password);
  await page.getByTestId('login-submit').click();
  await page.waitForURL(/\/agenda/);
  await page.getByTestId('event-card').first().waitFor();
}

mkdirSync(out, { recursive: true });
const browser = await chromium.launch();

if (showcase) {
  for (const theme of ['light', 'dark'])
    for (const [size, viewport, scale] of [
      ['desktop', { width: 1440, height: 900 }, 1],
      ['mobile', { width: 390, height: 844 }, 2],
    ]) {
      const ctx = await browser.newContext({
        viewport,
        colorScheme: theme,
        deviceScaleFactor: scale,
        locale: 'en-US',
      });
      const page = await ctx.newPage();
      await page.goto(`${BASE}/login`);
      await page.getByTestId('login-form').waitFor();
      await page.screenshot({ path: join(out, `${theme}-${size}-login.png`) });
      await signIn(page);
      await page.screenshot({ path: join(out, `${theme}-${size}-agenda.png`) });
      for (const [name, path] of [
        ['event', `/events/${ev.northwindOpen}`],
        ['staff', `/staff?event=${ev.northwindOpen}`],
      ]) {
        await page.goto(BASE + path);
        await page.getByTestId(name === 'event' ? 'availability' : 'attendees-table').waitFor();
        await page.waitForTimeout(300);
        await page.screenshot({ path: join(out, `${theme}-${size}-${name}.png`) });
      }
      await ctx.close();
    }
  await browser.close();
  console.log(`showcase screenshots in ${out}`);
  process.exit(0);
}

const report = [];
const WIDTHS = (arg('only') ?? '375,768,1366,1440').split(',').map(Number);
for (const theme of ['light', 'dark']) {
  for (const width of WIDTHS) {
    const ctx = await browser.newContext({
      viewport: { width, height: width < 768 ? 812 : width < 1366 ? 1024 : 900 },
      colorScheme: theme,
      deviceScaleFactor: 1,
      locale: 'en-US',
      hasTouch: width < 768,
    });
    const page = await ctx.newPage();
    await page.goto(`${BASE}/login`);
    await page.getByTestId('login-form').waitFor();
    await page.screenshot({ path: join(out, `${theme}-${width}-login.png`), fullPage: true });
    await signIn(page);
    for (const [name, path] of PAGES) {
      await page.goto(BASE + path);
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(400);
      await page.screenshot({ path: join(out, `${theme}-${width}-${name}.png`), fullPage: true });
      const metrics = await page.evaluate(() => {
        const overflow = document.documentElement.scrollWidth > document.documentElement.clientWidth + 1;
        const small = [
          ...document.querySelectorAll('a[href], button, input, select, textarea, [role="button"]'),
        ]
          .filter((el) => {
            const r = el.getBoundingClientRect();
            if (
              r.width === 0 ||
              getComputedStyle(el).visibility === 'hidden' ||
              el.closest('[hidden], dialog:not([open])')
            )
              return false;
            if (el.matches('input[type="checkbox"], input[type="radio"], .skip-link')) return false;
            return r.height < 44 || r.width < 24;
          })
          .map(
            (el) =>
              `${el.tagName.toLowerCase()}:${(el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 30)}(${Math.round(el.getBoundingClientRect().height)}px)`,
          );
        return { overflow, small: small.slice(0, 12), smallCount: small.length };
      });
      const axe = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      report.push({
        theme,
        width,
        page: name,
        ...metrics,
        axe: axe.violations.map((v) => ({
          id: v.id,
          impact: v.impact,
          n: v.nodes.length,
          sample: v.nodes[0]?.target?.join(' '),
        })),
      });
    }
    await ctx.close();
  }
}
await browser.close();
writeFileSync(join(out, 'report.json'), `${JSON.stringify(report, null, 2)}\n`);
console.log(`captured ${report.length} page states (see ${out}/report.json)`);
