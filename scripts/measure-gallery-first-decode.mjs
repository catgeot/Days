#!/usr/bin/env node
/**
 * Prod preview: median first decoded gallery img in scrollport (ms from domcontentloaded).
 * Usage: PLAYWRIGHT_BASE_URL=https://127.0.0.1:4173 node scripts/measure-gallery-first-decode.mjs
 */
import { chromium } from '@playwright/test';

const RUNS = 3;
const PLACES = [
  { slug: 'london', viewports: [{ w: 1280, h: 900 }, { w: 390, h: 844 }] },
  { slug: 'sokcho', viewports: [{ w: 390, h: 844 }, { w: 1280, h: 900 }] },
];

function median(nums) {
  const s = [...nums].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
}

async function measurePlace(browser, baseUrl, slug, viewport) {
  const context = await browser.newContext({
    ignoreHTTPSErrors: true,
    viewport: { width: viewport.w, height: viewport.h },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  const t0 = Date.now();
  await page.goto(`${baseUrl}/place/${slug}?lang=ko`, { waitUntil: 'domcontentloaded' });
  await page.locator('[data-place-gallery-scroll]').waitFor({ timeout: 120_000 });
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
  }, null, { timeout: 120_000 });
  const ms = Date.now() - t0;
  await context.close();
  return ms;
}

const baseUrl = String(process.env.PLAYWRIGHT_BASE_URL || 'https://127.0.0.1:4173').replace(/\/$/, '');

const browser = await chromium.launch();
for (const { slug, viewports } of PLACES) {
  for (const vp of viewports) {
    const samples = [];
    for (let i = 0; i < RUNS; i += 1) {
      samples.push(await measurePlace(browser, baseUrl, slug, vp));
    }
    console.log(
      `${slug} ${vp.w}x${vp.h} median_first_decode_ms=${median(samples)} samples=${samples.join(',')}`,
    );
  }
}
await browser.close();