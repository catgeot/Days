/**
 * GAT-184 — place floating toolbar top menu overlap QA.
 * Requires: VITE_GATEO_FLOATING_TOOLBAR=1 preview on PLACE_QA_PORT (default 4173).
 */
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installExploreTourapiMock } from '../e2e/explore-tourapi-mock.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = process.env.GAT184_OUT_DIR || '/opt/cursor/artifacts/gat184-top-menu';
const port = Number(process.env.PLACE_QA_PORT || process.env.PLACE_HEADER_LOCALE_ON_PORT) || 4173;
const base = process.env.PLACE_QA_BASE || `https://127.0.0.1:${port}`;

const TOOLBAR_TEST_IDS = [
  'place-floating-share',
  'place-floating-logbook',
  'place-floating-locate',
  'place-floating-home',
  'place-floating-more',
];

function intersectArea(a, b) {
  const left = Math.max(a.left, b.left);
  const top = Math.max(a.top, b.top);
  const right = Math.min(a.right, b.right);
  const bottom = Math.min(a.bottom, b.bottom);
  if (right <= left || bottom <= top) return 0;
  return (right - left) * (bottom - top);
}

async function measureOverlap(page) {
  return page.evaluate(
    ({ toolbarIds }) => {
      const buttons = toolbarIds
        .map((id) => document.querySelector(`[data-testid="${id}"]`))
        .filter(Boolean);
      const toolbar = document.querySelector('[data-testid="place-floating-toolbar"]');
      const dock = toolbar?.getAttribute('data-floating-dock') || null;
      const folded = toolbar?.getAttribute('data-floating-folded') || null;

      const targetSelectors = [
        '[data-place-reviews-scroll-chrome] a',
        '[data-place-reviews-scroll-chrome] button',
        '[data-place-wiki-scroll-chrome] a',
        '[data-place-wiki-scroll-chrome] button',
        '[data-place-video-scroll-chrome] a',
        '[data-place-video-scroll-chrome] button',
        '[data-place-reviews-scroll-root] p.text-\\[10px\\].text-gray-500',
        '[data-place-reviews-scroll-root] .flex.bg-gray-100.rounded',
        '[data-place-reviews-scroll-root] [data-review-id] .text-indigo-800',
        '[data-place-reviews-scroll-root] [data-review-stars]',
      ];

      const targets = [];
      for (const sel of targetSelectors) {
        document.querySelectorAll(sel).forEach((el) => targets.push(el));
      }

      const intersect = (ar, br) => {
        const left = Math.max(ar.left, br.left);
        const top = Math.max(ar.top, br.top);
        const right = Math.min(ar.right, br.right);
        const bottom = Math.min(ar.bottom, br.bottom);
        if (right <= left || bottom <= top) return 0;
        return (right - left) * (bottom - top);
      };

      let maxOverlapPx = 0;
      for (const btn of buttons) {
        const ar = btn.getBoundingClientRect();
        for (const t of targets) {
          if (!t.offsetParent && t.getBoundingClientRect().height === 0) continue;
          maxOverlapPx = Math.max(maxOverlapPx, intersect(ar, t.getBoundingClientRect()));
        }
      }

      const visibleToolbarButtons = buttons.filter((b) => {
        const r = b.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
      }).length;

      const consoleErrors = window.__gat184ConsoleErrors?.length ?? 0;

      return {
        dock,
        folded,
        expanded: folded === 'false',
        visibleToolbarButtons,
        maxOverlapPx,
        consoleErrors,
      };
    },
    { toolbarIds: TOOLBAR_TEST_IDS },
  );
}

async function waitPlaceReady(page) {
  await page.locator('[data-place-chrome-hit]').waitFor({ timeout: 90_000 });
  await page.getByTestId('place-floating-toolbar').waitFor({ state: 'visible', timeout: 60_000 });
}

async function scrollSubTab(page, selector) {
  await page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return;
    let pad = el.querySelector('[data-gat184-scroll-pad]');
    if (!pad) {
      pad = document.createElement('div');
      pad.setAttribute('data-gat184-scroll-pad', '1');
      pad.style.height = '2400px';
      pad.style.width = '1px';
      pad.style.pointerEvents = 'none';
      el.appendChild(pad);
    }
    el.scrollTop = 120;
  }, selector);
  await page.waitForTimeout(500);
}

fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch();
const context = await browser.newContext({ ignoreHTTPSErrors: true });
await installExploreTourapiMock(context);
const page = await context.newPage();

await page.addInitScript(() => {
  window.__gat184ConsoleErrors = [];
  const orig = console.error;
  console.error = (...args) => {
    window.__gat184ConsoleErrors.push(args.map(String).join(' '));
    orig(...args);
  };
});

const rows = [];

async function captureRow({ id, viewport, url, afterScroll, scrollSelector, extra }) {
  await page.setViewportSize(viewport);
  await page.goto(`${base}${url}`, { waitUntil: 'domcontentloaded' });
  await waitPlaceReady(page);
  if (extra) await extra(page);
  if (afterScroll && scrollSelector) {
    await scrollSubTab(page, scrollSelector);
    await page.waitForTimeout(400);
  }
  const metrics = await measureOverlap(page);
  const file = path.join(outDir, `${id}.png`);
  await page.screenshot({ path: file, clip: { x: 0, y: 0, width: viewport.width, height: viewport.height } });
  rows.push({ id, url, viewport: `${viewport.width}x${viewport.height}`, afterScroll: Boolean(afterScroll), screenshot: file, ...metrics });
}

await captureRow({
  id: '390-ishigaki-wiki-entry',
  viewport: { width: 390, height: 844 },
  url: '/place/ishigaki/wiki?lang=ko',
  afterScroll: false,
});

await captureRow({
  id: '390-ishigaki-wiki-scrolled',
  viewport: { width: 390, height: 844 },
  url: '/place/ishigaki/wiki?lang=ko',
  afterScroll: true,
  scrollSelector: '[data-place-wiki-scroll-root]',
});

await captureRow({
  id: '390-fez-reviews-entry',
  viewport: { width: 390, height: 844 },
  url: '/place/fez/reviews?lang=ko',
  afterScroll: false,
});

await captureRow({
  id: '390-fez-reviews-scrolled',
  viewport: { width: 390, height: 844 },
  url: '/place/fez/reviews?lang=ko',
  afterScroll: true,
  scrollSelector: '[data-place-reviews-scroll-root]',
});

await captureRow({
  id: '390-fez-video-entry',
  viewport: { width: 390, height: 844 },
  url: '/place/fez/video?lang=ko',
  afterScroll: false,
});

await captureRow({
  id: '390-marrakech-reviews-entry',
  viewport: { width: 390, height: 844 },
  url: '/place/marrakech/reviews?lang=ko',
  afterScroll: false,
});

await captureRow({
  id: '390-marrakech-video-entry',
  viewport: { width: 390, height: 844 },
  url: '/place/marrakech/video?lang=ko',
  afterScroll: false,
});

{
  const bookingRow = {
    id: '390-fez-reviews-booking-shortcut',
    viewport: { width: 390, height: 844 },
    url: '/place/fez/reviews?lang=ko',
    afterScroll: false,
  };
  await page.setViewportSize(bookingRow.viewport);
  await page.goto(`${base}${bookingRow.url}`, { waitUntil: 'domcontentloaded' });
  await waitPlaceReady(page);
  await page.getByTestId('place-booking-shortcut').waitFor({ state: 'visible', timeout: 60_000 });
  const beforeShortcut = await measureOverlap(page);
  await page.getByTestId('place-booking-shortcut').click();
  await page.waitForURL(/\/place\/fez(?:\?|$)/, { timeout: 30_000 });
  await page.getByTestId('place-booking-core').waitFor({ state: 'visible', timeout: 60_000 });
  await page.waitForTimeout(800);
  const bookingCoreInView = await page.evaluate(() => {
    const el = document.getElementById('place-booking-core');
    if (!el) return false;
    const rect = el.getBoundingClientRect();
    return rect.top < window.innerHeight * 0.55 && rect.bottom > 40;
  });
  const afterMetrics = await measureOverlap(page);
  const file = path.join(outDir, `${bookingRow.id}.png`);
  await page.screenshot({ path: file, clip: { x: 0, y: 0, width: 390, height: 844 } });
  rows.push({
    ...bookingRow,
    viewport: '390x844',
    screenshot: file,
    ...afterMetrics,
    bookingCoreInView,
    beforeShortcut,
  });
}

await captureRow({
  id: '1280-fez-reviews-entry',
  viewport: { width: 1280, height: 800 },
  url: '/place/fez/reviews?lang=ko',
  afterScroll: false,
});

const metricsPath = path.join(outDir, 'overlap-metrics.json');
fs.writeFileSync(metricsPath, JSON.stringify(rows, null, 2));
console.log(JSON.stringify({ outDir, metricsPath, rows }, null, 2));

await browser.close();