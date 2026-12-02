#!/usr/bin/env node
/**
 * PR #1007 QA captures — Korean place directions (mock blocks).
 * Prereq: npm run build && npx vite preview --host 127.0.0.1 --port 4173
 */
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';

const BASE = process.env.PLAYWRIGHT_BASE_URL || 'https://127.0.0.1:4173';
const OUT = process.env.KR_DIRECTIONS_OUT || '/opt/cursor/artifacts';
const PLACE = '/place/saha-dadaepo-beach';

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

async function revealMobileDirections(page) {
  await page.locator('[data-place-gallery-scroll]').evaluate((el) => {
    el.scrollTop = 0;
  });
  const strip = page.locator('[data-place-gallery-mobile-directions]:visible');
  await strip.waitFor({ state: 'visible', timeout: 120_000 });
  await strip.locator('[data-naver-map-directions]').first().waitFor({ state: 'visible', timeout: 120_000 });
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
  await page.goto(`${BASE}${PLACE}?place_directions=1`, {
    waitUntil: 'domcontentloaded',
    timeout: 120_000,
  });
  await revealMobileDirections(page);
  await page.screenshot({
    path: join(OUT, 'place-korea-directions-flag-on-390-dpr2.png'),
    clip: { x: 0, y: 0, width: 390, height: 844 },
  });
  await context.close();

  const ctx390off = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    ignoreHTTPSErrors: true,
  });
  const pageOff = await ctx390off.newPage();
  await blockLive(pageOff);
  await pageOff.goto(`${BASE}${PLACE}`, { waitUntil: 'domcontentloaded', timeout: 120_000 });
  await pageOff.waitForTimeout(2000);
  await pageOff.screenshot({
    path: join(OUT, 'place-korea-directions-flag-off-390-dpr2.png'),
    clip: { x: 0, y: 0, width: 390, height: 844 },
  });
  await ctx390off.close();

  const ctx1280 = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    ignoreHTTPSErrors: true,
  });
  const pageLg = await ctx1280.newPage();
  await blockLive(pageLg);
  await pageLg.goto(`${BASE}${PLACE}?place_directions=1`, {
    waitUntil: 'domcontentloaded',
    timeout: 120_000,
  });
  await pageLg.locator('[data-place-gallery-desktop-directions]').waitFor({
    state: 'visible',
    timeout: 120_000,
  });
  await pageLg.screenshot({
    path: join(OUT, 'place-korea-directions-flag-on-1280.png'),
    clip: { x: 0, y: 0, width: 1280, height: 800 },
  });
  await ctx1280.close();

  await browser.close();
  console.log('capture-korea-directions-pr-artifacts: OK', OUT);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});