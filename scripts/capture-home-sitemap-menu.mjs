#!/usr/bin/env node
/**
 * Home sitemap menu captures — flag ON/OFF, 390 + 1280.
 * Usage:
 *   VITE_GATEO_SITEMAP_MENU=1 VITE_GATEO_SOCIAL_LINKS=1 node scripts/capture-home-sitemap-menu.mjs
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'qa/sitemap-menu-2026-12-16');
const baseUrl = process.env.CAPTURE_BASE_URL || 'http://127.0.0.1:5173';
const sitemapOn = String(process.env.VITE_GATEO_SITEMAP_MENU || '').trim() === '1';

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
  const suffix = sitemapOn ? 'flag-on' : 'flag-off';
  for (const view of views) {
    const page = await browser.newPage({ viewport: { width: view.width, height: view.height } });
    await page.goto(`${baseUrl}/`, { waitUntil: 'domcontentloaded' });
    await waitGlobe(page);
    await page.screenshot({
      path: join(outDir, `home-quicklinks-collapsed-${view.name}-${suffix}.png`),
      clip: { x: 0, y: 0, width: view.width, height: Math.min(view.height, 520) },
    });
    await expandMenu(page, view.name);
    const column = shortcutColumn(page, view.name);
    if (sitemapOn) {
      await column.getByTestId('home-sitemap-menu').waitFor({ state: 'visible', timeout: 30_000 });
    }
    await page.screenshot({
      path: join(outDir, `home-quicklinks-expanded-top-${view.name}-${suffix}.png`),
      clip: { x: 0, y: 0, width: view.width, height: Math.min(view.height, 620) },
    });
    const scroll = column.getByTestId('home-sitemap-menu-scroll');
    if (sitemapOn && (await scroll.isVisible().catch(() => false))) {
      await scroll.evaluate((el) => { el.scrollTop = el.scrollHeight; });
      await page.waitForTimeout(300);
      await page.screenshot({
        path: join(outDir, `home-quicklinks-expanded-scroll-end-${view.name}-${suffix}.png`),
        clip: { x: 0, y: 0, width: view.width, height: Math.min(view.height, 620) },
      });
    }
    if (view.name === '1280') {
      await column.getByRole('button', { name: /바로가기 메뉴 접기|Collapse quick links/i }).click();
      await page.waitForTimeout(400);
      await page.screenshot({
        path: join(outDir, `home-quicklinks-collapsed-categories-${view.name}-${suffix}.png`),
        clip: { x: 0, y: 0, width: view.width, height: Math.min(view.height, 620) },
      });
    }
    await page.close();
  }
  await browser.close();
  console.log(`OK captures → ${outDir} (${suffix})`);
}

capture().catch((err) => {
  console.error(err);
  process.exit(1);
});