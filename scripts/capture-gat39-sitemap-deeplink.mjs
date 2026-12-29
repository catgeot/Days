#!/usr/bin/env node
/**
 * GAT-39 sitemap menu deeplink captures — flag ON arrivals + flag OFF home.
 *   VITE_GATEO_SITEMAP_MENU=1 node scripts/capture-gat39-sitemap-deeplink.mjs
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  HOME_SITEMAP_MENU_GROUPS,
} from '../src/pages/Home/lib/homeSitemapMenu.js';
import { homeSitemapMenuHrefForItemKey } from '../src/pages/Home/lib/homeSitemapMenuArrivals.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = process.env.CAPTURE_OUT || '/opt/cursor/artifacts/gat39-deeplink';
const baseUrl = process.env.CAPTURE_BASE_URL || 'https://127.0.0.1:4173';

mkdirSync(outDir, { recursive: true });

const views = [
  { name: '390', width: 390, height: 844 },
  { name: '1280', width: 1280, height: 800 },
];

const NAV_ITEMS = HOME_SITEMAP_MENU_GROUPS.flatMap((g) => g.items).filter((i) => i.action === 'navigate');

async function waitGlobe(page) {
  await page.locator('.mapboxgl-canvas, canvas').first().waitFor({ state: 'visible', timeout: 120_000 });
}

function shortcutColumn(page, viewName) {
  const testId = viewName === '390' ? 'home-mobile-shortcut-column' : 'home-desktop-shortcut-column';
  return page.locator(`[data-testid="${testId}"]:visible`);
}

async function expandMenu(page, viewName) {
  const expand = shortcutColumn(page, viewName).getByRole('button', {
    name: /바로가기 메뉴 펼치기|Expand quick links/i,
  });
  await expand.waitFor({ state: 'visible', timeout: 60_000 });
  await expand.click();
  await shortcutColumn(page, viewName).getByTestId('home-sitemap-menu').waitFor({ state: 'visible', timeout: 30_000 });
  return shortcutColumn(page, viewName);
}

async function clipShot(page, view, fileName) {
  await page.screenshot({
    path: join(outDir, fileName),
    clip: { x: 0, y: 0, width: view.width, height: view.height },
  });
}

async function captureFlagOff(browser) {
  for (const view of views) {
    const page = await browser.newPage({
      viewport: { width: view.width, height: view.height },
      ignoreHTTPSErrors: true,
    });
    await page.goto(`${baseUrl}/`, { waitUntil: 'domcontentloaded' });
    await waitGlobe(page);
    await clipShot(page, view, `home-flag-off-${view.name}.png`);
    await page.close();
  }
}

async function captureAccordionStates(browser) {
  for (const view of views) {
    const page = await browser.newPage({
      viewport: { width: view.width, height: view.height },
      ignoreHTTPSErrors: true,
    });
    await page.goto(`${baseUrl}/`, { waitUntil: 'domcontentloaded' });
    await waitGlobe(page);
    const column = await expandMenu(page, view.name);
    await clipShot(page, view, `accordion-all-collapsed-${view.name}.png`);

    await column.getByTestId('home-sitemap-group-toggle-find').click();
    await page.waitForTimeout(400);
    await clipShot(page, view, `accordion-find-expanded-${view.name}.png`);

    await column.getByTestId('home-sitemap-group-toggle-record').click();
    await page.waitForTimeout(400);
    await clipShot(page, view, `accordion-record-expanded-${view.name}.png`);

    await column.getByTestId('home-sitemap-group-toggle-my').click();
    await page.waitForTimeout(400);
    await clipShot(page, view, `accordion-guest-my-expanded-${view.name}.png`);

    await page.close();
  }
}

async function captureDeeplinks(browser) {
  for (const view of views) {
    const page = await browser.newPage({
      viewport: { width: view.width, height: view.height },
      ignoreHTTPSErrors: true,
    });
    await page.goto(`${baseUrl}/`, { waitUntil: 'domcontentloaded' });
    await waitGlobe(page);

    for (const item of NAV_ITEMS) {
      const href = item.to || homeSitemapMenuHrefForItemKey(item.itemKey);
      if (!href?.startsWith('/')) continue;
      await page.goto(`${baseUrl}${href}`, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(1200);
      if (href.startsWith('/explore')) {
        await page.locator('[data-testid="explore-header-mobile"], [data-testid="explore-header-desktop"]').first().waitFor({ state: 'visible', timeout: 60_000 }).catch(() => {});
      }
      await page.waitForTimeout(800);
      const safeName = item.itemKey.replace(/_/g, '-');
      await clipShot(page, view, `arrival-${safeName}-${view.name}.png`);
    }
    await page.close();
  }
}

async function main() {
  const browser = await chromium.launch();
  const flagOn = String(process.env.VITE_GATEO_SITEMAP_MENU || '').trim() === '1';
  const mode = String(process.env.CAPTURE_MODE || (flagOn ? 'all' : 'off')).trim();
  if (mode === 'off' || !flagOn) {
    await captureFlagOff(browser);
  }
  if (flagOn && (mode === 'all' || mode === 'accordion')) {
    await captureAccordionStates(browser);
  }
  if (flagOn && (mode === 'all' || mode === 'deeplink')) {
    await captureDeeplinks(browser);
  }
  await browser.close();
  console.log(`OK → ${outDir} (flagOn=${flagOn})`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});