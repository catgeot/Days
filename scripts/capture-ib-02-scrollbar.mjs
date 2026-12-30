#!/usr/bin/env node
/**
 * IB-02 scrollbar QA captures (Playwright page.screenshot only).
 * Usage: npm run build && npx vite preview --port 5199 --strictPort &
 *   VITE_GATEO_SITEMAP_MENU=1 node scripts/capture-ib-02-scrollbar.mjs
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { installReadOnlyGuard } from '../e2e/readOnlyGuard.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = process.env.IB02_CAPTURE_DIR || '/opt/cursor/artifacts/ib-02-scrollbar';
const baseUrl = process.env.CAPTURE_BASE_URL || 'https://127.0.0.1:5199';
const ignoreHttps = process.env.CAPTURE_IGNORE_HTTPS !== '0';

mkdirSync(outDir, { recursive: true });

async function installGuards(context) {
  await installReadOnlyGuard(context, []);
}

async function waitGlobe(page) {
  await page.locator('.mapboxgl-canvas, canvas').first().waitFor({ state: 'visible', timeout: 120_000 });
  await page.getByTestId('home-watch-card').waitFor({ state: 'visible', timeout: 60_000 }).catch(() => {});
}

function shortcutColumn(page, tag) {
  const testId = tag === '390' ? 'home-mobile-shortcut-column' : 'home-desktop-shortcut-column';
  return page.locator(`[data-testid="${testId}"]:visible`);
}

async function clipScrollbarShot(page, locator, fileName, pad = 24) {
  const box = await locator.boundingBox();
  if (!box) throw new Error(`no box for ${fileName}`);
  const clip = {
    x: Math.max(0, box.x + box.width - 80 - pad),
    y: Math.max(0, box.y - pad),
    width: Math.min(120, box.width),
    height: Math.min(box.height + pad * 2, 720),
  };
  await locator.evaluate((el) => {
    el.scrollTop = Math.min(120, el.scrollHeight * 0.15);
  });
  await page.waitForTimeout(200);
  await page.screenshot({ path: join(outDir, fileName), clip });
}

async function captureSitemap(page, tag) {
  const column = shortcutColumn(page, tag);
  const expand = column.getByRole('button', { name: /바로가기 메뉴 펼치기|Expand quick links/i });
  await expand.click();
  await column.getByTestId('home-sitemap-menu-scroll').waitFor({ state: 'visible', timeout: 30_000 });
  const phase = process.env.IB02_SITEMAP_PHASE === 'before' ? 'before' : 'after';
  await page.screenshot({
    path: join(outDir, `ib-02-sitemap-menu-${phase}-${tag}.png`),
    clip: { x: 0, y: 0, width: tag === '390' ? 390 : 1280, height: tag === '390' ? 700 : 720 },
  });
  const scroll = column.getByTestId('home-sitemap-menu-scroll');
  await clipScrollbarShot(page, scroll, `ib-02-sitemap-scrollbar-zoom-${tag}.png`);
}

async function main() {
  const browser = await chromium.launch();

  for (const { tag, width, height } of [
    { tag: '1280', width: 1280, height: 900 },
    { tag: '390', width: 390, height: 844 },
  ]) {
    const context = await browser.newContext({
      ignoreHTTPSErrors: ignoreHttps,
      viewport: { width, height },
    });
    await installGuards(context);
    const page = await context.newPage();
    await page.addInitScript(() => {
      try {
        window.localStorage.setItem('gateo.locale', 'ko');
        window.sessionStorage.setItem('gateo_qa', '1');
      } catch {
        /* ignore */
      }
    });

    await page.goto(`${baseUrl}/?lang=ko`, { waitUntil: 'domcontentloaded', timeout: 120_000 });
    await waitGlobe(page);
    await captureSitemap(page, tag);

    await page.goto(`${baseUrl}/blog?lang=ko`, { waitUntil: 'domcontentloaded', timeout: 90_000 });
    await page.waitForTimeout(1500);

    if (tag === '1280') {
      const sidebarNav = page.locator('[data-testid="logbook-desktop-sidebar"] .gateo-scrollbar--light').first();
      await clipScrollbarShot(page, sidebarNav, 'ib-02-logbook-sidebar-scrollbar-1280.png');
      const main = page.locator('[data-logbook-main-scroll]');
      await clipScrollbarShot(page, main, 'ib-02-logbook-main-scrollbar-1280.png');
    }

    const overflowX = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    await page.screenshot({
      path: join(outDir, `ib-02-logbook-full-${tag}.png`),
      clip: { x: 0, y: 0, width, height: Math.min(height, 600) },
    });
    if (overflowX) {
      console.warn(`horizontal overflow detected on /blog at ${tag}`);
    }

    await page.goto(`${baseUrl}/?lang=ko`, { waitUntil: 'domcontentloaded', timeout: 120_000 });
    await waitGlobe(page);
    await page.getByRole('button', { name: /메뉴 열기|Open menu/i }).first().click({ timeout: 60_000 });
    await page.waitForTimeout(600);
    if (tag === '1280') {
      const panelScroll = page.locator('.gateo-scrollbar.h-full').first();
      await clipScrollbarShot(page, panelScroll, 'ib-02-logo-panel-scrollbar-1280.png');
    }
    await context.close();
  }

  await browser.close();
  console.log(`captures -> ${outDir}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});