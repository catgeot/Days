#!/usr/bin/env node
/**
 * IB-05 logo panel agencies expand QA (Playwright page.screenshot only).
 * Usage: npm run build && DEV_SSL=0 npx vite preview --port 5199 --strictPort &
 *   VITE_GATEO_SITEMAP_MENU=1 node scripts/capture-ib-05-logo-panel-agencies.mjs
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { installReadOnlyGuard } from '../e2e/readOnlyGuard.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = process.env.IB05_CAPTURE_DIR || '/opt/cursor/artifacts/ib-05-logo-panel-agencies';
const baseUrl = process.env.CAPTURE_BASE_URL || 'http://127.0.0.1:5199';

mkdirSync(outDir, { recursive: true });

async function installGuards(context) {
  await installReadOnlyGuard(context, []);
}

async function waitGlobe(page) {
  await page.locator('.mapboxgl-canvas, canvas').first().waitFor({ state: 'visible', timeout: 120_000 });
}

function shortcutColumn(page, tag) {
  const testId = tag === '390' ? 'home-mobile-shortcut-column' : 'home-desktop-shortcut-column';
  return page.locator(`[data-testid="${testId}"]:visible`);
}

async function menuActivate(locator, tag) {
  if (tag === '390') {
    await locator.tap();
  } else {
    await locator.evaluate((el) => {
      if (el instanceof HTMLElement) el.click();
    });
  }
}

async function openSitemapMenu(page, tag) {
  const column = shortcutColumn(page, tag);
  const expand = column.getByRole('button', { name: /바로가기 메뉴 펼치기|Expand quick links/i });
  const menu = column.getByTestId('home-sitemap-menu');
  if (tag === '390') {
    await expand.tap();
  } else {
    await expand.evaluate((el) => {
      if (el instanceof HTMLElement) el.click();
    });
    await menu.waitFor({ state: 'visible', timeout: 30_000 });
    await page.waitForTimeout(100);
  }
  await column.getByTestId('home-sitemap-menu-scroll').waitFor({ state: 'visible', timeout: 30_000 });
  return column;
}

async function openConnectedAgenciesFromMenu(page, tag) {
  const column = await openSitemapMenu(page, tag);
  const myGroup = column.getByTestId('home-sitemap-group-toggle-my');
  await myGroup.waitFor({ state: 'visible', timeout: 15_000 });
  await menuActivate(myGroup, tag);
  const panel = column.getByTestId('home-sitemap-group-panel-my');
  await panel.waitFor({ state: 'visible', timeout: 15_000 });
  const agenciesItem = column.getByRole('button', { name: /연결된 여행사|Connected agencies/i });
  await menuActivate(agenciesItem, tag);
  await page.getByRole('button', { name: /홈으로|Back home/i }).waitFor({ state: 'visible', timeout: 30_000 });
}

async function clipPanel(page, fileName, width, height) {
  await page.screenshot({
    path: join(outDir, fileName),
    clip: { x: 0, y: 0, width, height: Math.min(height, 844) },
  });
}

async function captureViewport(page, tag, width, height, mobile) {
  await page.goto(`${baseUrl}/?lang=ko`, { waitUntil: 'domcontentloaded', timeout: 120_000 });
  await waitGlobe(page);

  await openConnectedAgenciesFromMenu(page, tag);
  await page.waitForTimeout(400);
  await clipPanel(page, `ib-05-menu-agencies-expanded-${tag}.png`, width, height);

  await page.getByRole('button', { name: /홈으로|Back home/i }).click();
  await page.waitForTimeout(500);

  await openConnectedAgenciesFromMenu(page, tag);
  await page.waitForTimeout(400);
  await clipPanel(page, `ib-05-menu-agencies-reentry-${tag}.png`, width, height);

  await page.getByRole('button', { name: /홈으로|Back home/i }).click();
  await page.waitForTimeout(400);

  const logoOpen = page.getByRole('button', { name: /메뉴 열기|Open menu/i }).first();
  if (mobile) {
    await logoOpen.tap({ timeout: 60_000 });
  } else {
    await logoOpen.click({ timeout: 60_000 });
  }
  await page.getByRole('button', { name: /홈으로|Back home/i }).waitFor({ state: 'visible', timeout: 30_000 });
  await page.waitForTimeout(400);
  await clipPanel(page, `ib-05-logo-default-${tag}.png`, width, height);
}

async function main() {
  const browser = await chromium.launch();
  for (const { tag, width, height, mobile } of [
    { tag: '390', width: 390, height: 844, mobile: true },
    { tag: '1280', width: 1280, height: 900, mobile: false },
  ]) {
    const context = await browser.newContext({
      viewport: { width, height },
      isMobile: mobile,
      hasTouch: mobile,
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
    await captureViewport(page, tag, width, height, mobile);
    await context.close();
  }
  await browser.close();
  console.log(`captures -> ${outDir}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});