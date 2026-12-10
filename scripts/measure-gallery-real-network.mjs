#!/usr/bin/env node
/**
 * Real-network gallery QA (no image mocks). Prod preview only.
 * Usage: PLAYWRIGHT_BASE_URL=https://127.0.0.1:4173 node scripts/measure-gallery-real-network.mjs
 */
import { chromium } from '@playwright/test';

const RUNS = 3;
const PLACES = ['sokcho', 'london'];
const VIEWPORTS = [
  { w: 390, h: 844 },
  { w: 1280, h: 900 },
];

function median(nums) {
  const s = [...nums].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
}

function countBlankTiles() {
  const tileIsEmpty = (tile) => {
    const rect = tile.getBoundingClientRect();
    if (rect.height < 8 || rect.width < 8) return false;
    if (tile.querySelector('.animate-pulse')) return true;
    if (tile.getAttribute('data-gallery-tile-loaded') === 'false') return true;
    const img = tile.querySelector('img[alt^="place-img"]');
    if (!img) return true;
    const decoded = img.complete && img.naturalWidth > 0;
    const opacity = parseFloat(getComputedStyle(img).opacity || '1');
    return !(decoded && opacity > 0.5);
  };
  const scroller = document.querySelector('[data-place-gallery-scroll]');
  if (!scroller) return { viewport: 0, grid: 0 };
  const rootRect = scroller.getBoundingClientRect();
  const tiles = [...document.querySelectorAll('[data-place-gallery-grid-tile]')];
  const inViewport = tiles.filter((tile) => {
    const rect = tile.getBoundingClientRect();
    return rect.bottom > rootRect.top && rect.top < rootRect.bottom && rect.width > 0;
  });
  return {
    viewport: inViewport.filter(tileIsEmpty).length,
    grid: tiles.filter(tileIsEmpty).length,
  };
}

async function measureRun(browser, baseUrl, slug, viewport) {
  const context = await browser.newContext({
    ignoreHTTPSErrors: true,
    viewport: { width: viewport.w, height: viewport.h },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  const t0 = Date.now();
  await page.goto(`${baseUrl}/place/${slug}?lang=ko`, { waitUntil: 'domcontentloaded' });
  await page.locator('[data-place-gallery-scroll]').waitFor({ timeout: 120_000 });
  let firstDecodeMs = null;
  try {
    await page.waitForFunction(() => {
      const scroller = document.querySelector('[data-place-gallery-scroll]');
      if (!scroller) return false;
      const rootRect = scroller.getBoundingClientRect();
      const imgs = [...scroller.querySelectorAll('img[alt^="place-img"]')];
      return imgs.some((img) => {
        const rect = img.getBoundingClientRect();
        const inView =
          rect.bottom > rootRect.top && rect.top < rootRect.bottom && rect.width > 0;
        return inView && img.complete && img.naturalWidth > 0;
      });
    }, null, { timeout: 45_000 });
    firstDecodeMs = Date.now() - t0;
  } catch {
    firstDecodeMs = null;
  }
  const scroller = page.locator('[data-place-gallery-scroll]');
  await scroller.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  await page.waitForTimeout(6_000);
  const blanks6 = await page.evaluate(countBlankTiles);
  await page.waitForTimeout(2_000);
  const blanks8 = await page.evaluate(countBlankTiles);
  await context.close();
  return { firstDecodeMs, blanks6, blanks8 };
}

const baseUrl = String(process.env.PLAYWRIGHT_BASE_URL || '').replace(/\/$/, '');
if (!baseUrl) {
  console.error('Set PLAYWRIGHT_BASE_URL');
  process.exit(1);
}

const browser = await chromium.launch();
for (const slug of PLACES) {
  for (const vp of VIEWPORTS) {
    const runs = [];
    for (let i = 0; i < RUNS; i += 1) {
      runs.push(await measureRun(browser, baseUrl, slug, vp));
    }
    const firsts = runs.map((r) => r.firstDecodeMs).filter((n) => n != null);
    const medFirst = firsts.length ? median(firsts) : null;
    const medVp6 = median(runs.map((r) => r.blanks6.viewport));
    const medVp8 = median(runs.map((r) => r.blanks8.viewport));
    const medGr6 = median(runs.map((r) => r.blanks6.grid));
    const medGr8 = median(runs.map((r) => r.blanks8.grid));
    console.log(
      JSON.stringify({
        place: slug,
        viewport: `${vp.w}x${vp.h}`,
        first_decode_ms_median: medFirst,
        blanks_viewport_6s: medVp6,
        blanks_viewport_8s: medVp8,
        blanks_grid_6s: medGr6,
        blanks_grid_8s: medGr8,
        runs,
      }),
    );
  }
}
await browser.close();