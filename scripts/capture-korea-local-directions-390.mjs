#!/usr/bin/env node
/**
 * Korea local directions QA — 390×844 DPR2 gallery capture.
 * Prereq: npm run build && VITE_GATEO_PLACE_DIRECTIONS=1 npx vite preview --host 127.0.0.1 --port 4173
 */
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';

const BASE = process.env.PLAYWRIGHT_BASE_URL || 'https://127.0.0.1:4173';
const OUT = process.env.KR_DIRECTIONS_OUT || '/opt/cursor/artifacts';

async function blockLive(page) {
  await page.route(/phdjnbfitvmrguqzverm/i, (route) => route.abort());
  await page.route(/\/functions\/v1\/tourapi-proxy/i, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ response: { body: { items: { item: [] } } } }),
    });
  });
}

async function revealOverview(page) {
  const galleryTab = page.getByRole('button', { name: /^(갤러리|Gallery)$/i });
  if ((await galleryTab.count()) > 0) {
    await galleryTab.first().click();
  }
  await page.locator('[data-place-gallery-scroll]').evaluate((el) => {
    el.scrollTop = 0;
  });
  const strip = page.locator('[data-place-gallery-mobile-directions]:visible');
  await strip.waitFor({ state: 'visible', timeout: 120_000 });
  await strip.locator('[data-naver-map-directions]').first().waitFor({ state: 'visible', timeout: 120_000 });
}

async function shot(page, name) {
  await page.screenshot({
    path: join(OUT, name),
    clip: { x: 0, y: 0, width: 390, height: 844 },
  });
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    ignoreHTTPSErrors: true,
  });
  const page = await context.newPage();
  await blockLive(page);
  await page.goto(`${BASE}/place/saha-dadaepo-beach?place_directions=1`, {
    waitUntil: 'domcontentloaded',
    timeout: 120_000,
  });
  await revealOverview(page);
  await shot(page, 'place-korea-directions-gallery-390-dpr2.png');
  const group = page.locator('[data-place-gallery-mobile-directions]:visible [data-place-directions-group]').first();
  await group.screenshot({
    path: join(OUT, 'place-korea-directions-links-390-dpr2.png'),
  });
  await browser.close();
  console.log('capture-korea-local-directions-390: OK', OUT);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});