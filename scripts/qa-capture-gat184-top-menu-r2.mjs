import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installExploreTourapiMock } from '../e2e/explore-tourapi-mock.js';

const outDir = process.env.GAT184_OUT_DIR || '/opt/cursor/artifacts/gat184-top-menu-r2';
const port = Number(process.env.PLACE_QA_PORT) || 4173;
const base = process.env.PLACE_QA_BASE || `https://127.0.0.1:${port}`;

const TOOLBAR_TEST_IDS = [
  'place-floating-share',
  'place-floating-logbook',
  'place-floating-locate',
  'place-floating-home',
  'place-floating-more',
];

fs.mkdirSync(outDir, { recursive: true });

async function measureOverlap(page) {
  return page.evaluate(
    ({ toolbarIds }) => {
      const buttons = toolbarIds
        .map((id) => document.querySelector(`[data-testid="${id}"]`))
        .filter((el) => {
          if (!el) return false;
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.height > 0;
        });

      const toolbar = document.querySelector('[data-testid="place-floating-toolbar"]');
      const targets = [
        ...document.querySelectorAll('[data-place-reviews-stats-summary]'),
        ...document.querySelectorAll('[data-place-reviews-stats-summary] *'),
        ...document.querySelectorAll('[data-place-reviews-scroll-chrome] a, [data-place-reviews-scroll-chrome] button'),
        ...document.querySelectorAll('[data-place-wiki-scroll-chrome] a, [data-place-wiki-scroll-chrome] button'),
        ...document.querySelectorAll('[data-testid="place-booking-shortcut"]'),
        ...document.querySelectorAll('[data-testid="place-header-chrome-actions"]'),
        ...document.querySelectorAll('[data-testid="place-header-chrome-actions"] button'),
        ...document.querySelectorAll('[data-testid="place-floating-toolbar-home-hint"]'),
        ...document.querySelectorAll('[data-place-reviews-scroll-root] .flex.bg-gray-100.rounded'),
        ...document.querySelectorAll('[data-place-reviews-scroll-root] [data-review-id] .text-indigo-800'),
      ];

      const intersect = (a, b) => {
        const left = Math.max(a.left, b.left);
        const top = Math.max(a.top, b.top);
        const right = Math.min(a.right, b.right);
        const bottom = Math.min(a.bottom, b.bottom);
        if (right <= left || bottom <= top) return 0;
        return (right - left) * (bottom - top);
      };

      let maxOverlapPx = 0;
      let worstPair = null;
      for (const btn of buttons) {
        const ar = btn.getBoundingClientRect();
        for (const t of targets) {
          if (!t || (!t.offsetParent && t.getBoundingClientRect().height === 0)) continue;
          const area = intersect(ar, t.getBoundingClientRect());
          if (area > maxOverlapPx) {
            maxOverlapPx = area;
            worstPair = {
              button: btn.getAttribute('data-testid'),
              target: t.getAttribute('data-testid') || t.getAttribute('data-place-reviews-stats-summary') != null
                ? 'reviews-stats-summary'
                : t.tagName,
            };
          }
        }
      }

      return {
        dock: toolbar?.getAttribute('data-floating-dock') ?? null,
        folded: toolbar?.getAttribute('data-floating-folded') ?? null,
        expanded: toolbar?.getAttribute('data-floating-folded') === 'false',
        visibleToolbarButtons: buttons.length,
        maxOverlapPx,
        worstPair,
        consoleErrors: window.__gat184ConsoleErrors?.length ?? 0,
        bookingShortcutVisible: Boolean(document.querySelector('[data-testid="place-booking-shortcut"]')),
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

async function capture({ id, viewport, url, afterScroll, scrollSelector }) {
  await page.setViewportSize(viewport);
  await page.goto(`${base}${url}`, { waitUntil: 'domcontentloaded' });
  await waitPlaceReady(page);
  if (afterScroll && scrollSelector) await scrollSubTab(page, scrollSelector);
  const metrics = await measureOverlap(page);
  const file = path.join(outDir, `${id}.png`);
  await page.screenshot({ path: file, clip: { x: 0, y: 0, width: viewport.width, height: viewport.height } });
  rows.push({ id, url, viewport: `${viewport.width}x${viewport.height}`, afterScroll: Boolean(afterScroll), screenshot: file, ...metrics });
}

const cases = [
  { id: '390-ishigaki-wiki-entry', viewport: { width: 390, height: 844 }, url: '/place/ishigaki/wiki?lang=ko' },
  {
    id: '390-ishigaki-wiki-scrolled',
    viewport: { width: 390, height: 844 },
    url: '/place/ishigaki/wiki?lang=ko',
    afterScroll: true,
    scrollSelector: '[data-place-wiki-scroll-root]',
  },
  { id: '390-fez-reviews-entry', viewport: { width: 390, height: 844 }, url: '/place/fez/reviews?lang=ko' },
  { id: '390-marrakech-reviews-entry', viewport: { width: 390, height: 844 }, url: '/place/marrakech/reviews?lang=ko' },
  { id: '1280-fez-reviews-entry', viewport: { width: 1280, height: 800 }, url: '/place/fez/reviews?lang=ko' },
];

for (const c of cases) {
  await capture(c);
}

const metricsPath = path.join(outDir, 'overlap-metrics.json');
fs.writeFileSync(metricsPath, JSON.stringify(rows, null, 2));
console.log(JSON.stringify({ outDir, metricsPath, rows }, null, 2));

await browser.close();