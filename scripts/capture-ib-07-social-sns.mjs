#!/usr/bin/env node
/**
 * IB-07 — menu reels group, /social header SNS, /korea hub switch @390·1280 ko.
 * Usage: VITE_GATEO_SITEMAP_MENU=1 VITE_GATEO_SOCIAL_LINKS=1 npm run dev &
 *   node scripts/capture-ib-07-social-sns.mjs
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = '/opt/cursor/artifacts';
const baseUrl = process.env.CAPTURE_BASE_URL || 'http://127.0.0.1:5173';

mkdirSync(outDir, { recursive: true });

const views = [
  { name: '390', width: 390, height: 844 },
  { name: '1280', width: 1280, height: 800 },
];

async function waitGlobe(page) {
  await page.locator('.mapboxgl-canvas, canvas').first().waitFor({ state: 'visible', timeout: 120_000 });
}

function shortcutColumn(page, viewName) {
  const testId = viewName === '390' ? 'home-mobile-shortcut-column' : 'home-desktop-shortcut-column';
  return page.getByTestId(testId);
}

async function expandMenu(page, viewName) {
  const expand = shortcutColumn(page, viewName).getByRole('button', {
    name: /바로가기 메뉴 펼치기|Expand quick links/i,
  });
  await expand.waitFor({ state: 'visible', timeout: 60_000 });
  await expand.click();
}

async function capture() {
  const browser = await chromium.launch();
  for (const view of views) {
    const page = await browser.newPage({ viewport: { width: view.width, height: view.height } });
    await page.goto(`${baseUrl}/`, { waitUntil: 'domcontentloaded' });
    await waitGlobe(page);
    await expandMenu(page, view.name);
    const column = shortcutColumn(page, view.name);
    await column.getByTestId('home-sitemap-menu').waitFor({ state: 'visible', timeout: 30_000 });
    await column.getByTestId('home-sitemap-group-toggle-reels').click();
    await column.getByTestId('home-sitemap-group-panel-reels').waitFor({ state: 'visible', timeout: 15_000 });
    await page.screenshot({
      path: join(outDir, `ib-07-sitemap-reels-${view.name}-ko.png`),
      clip: { x: 0, y: 0, width: view.width, height: Math.min(view.height, 620) },
    });
    await page.close();
  }

  for (const view of views) {
    const page = await browser.newPage({ viewport: { width: view.width, height: view.height } });
    await page.goto(`${baseUrl}/social?social_links=1`, { waitUntil: 'domcontentloaded' });
    await page.getByTestId('social-account-outbound-links').waitFor({ state: 'visible', timeout: 60_000 });
    await page.screenshot({
      path: join(outDir, `ib-07-social-header-${view.name}-ko.png`),
      clip: { x: 0, y: 0, width: view.width, height: Math.min(280, view.height) },
    });
    await page.close();
  }

  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await page.goto(`${baseUrl}/korea`, { waitUntil: 'domcontentloaded' });
    await page.getByTestId('festival-hub-switch').waitFor({ state: 'visible', timeout: 120_000 });
    await page.screenshot({
      path: join(outDir, 'ib-07-korea-festival-hub-switch-390-ko.png'),
      clip: { x: 0, y: 0, width: 390, height: 220 },
    });
    await page.close();
  }

  await browser.close();
  console.log(`OK captures → ${outDir}`);
}

capture().catch((err) => {
  console.error(err);
  process.exit(1);
});