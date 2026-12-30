#!/usr/bin/env node
/**
 * IB-14 logo panel guest screenshots (Playwright page.screenshot only).
 * Usage: npm run build && DEV_SSL=0 npx vite preview --port 5199 --strictPort &
 *   VITE_GATEO_SITEMAP_MENU=1 node scripts/capture-ib-14-logo-panel-guest.mjs
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { installReadOnlyGuard } from '../e2e/readOnlyGuard.js';

const outDir = process.env.IB14_CAPTURE_DIR || '/opt/cursor/artifacts/ib-14-logo-panel-guest';
const baseUrl = process.env.CAPTURE_BASE_URL || 'http://127.0.0.1:5199';

mkdirSync(outDir, { recursive: true });

async function waitGlobe(page) {
  await page.locator('.mapboxgl-canvas, canvas').first().waitFor({ state: 'visible', timeout: 120_000 });
}

async function openLogoPanel(page, mobile) {
  const logoOpen = page.getByRole('button', { name: /메뉴 열기|Open menu/i }).first();
  if (mobile) {
    await logoOpen.tap({ timeout: 60_000 });
  } else {
    await logoOpen.click({ timeout: 60_000 });
  }
  await page.getByTestId('logo-panel-guest-sign-in-card').waitFor({ state: 'visible', timeout: 30_000 });
}

async function clipPanel(page, fileName, width, height) {
  await page.screenshot({
    path: join(outDir, fileName),
    clip: { x: 0, y: 0, width, height: Math.min(height, 844) },
  });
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
    await installReadOnlyGuard(context, []);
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
    await openLogoPanel(page, mobile);
    await page.waitForTimeout(400);
    await clipPanel(page, `ib-14-guest-logo-panel-${tag}.png`, width, height);
    await context.close();
  }
  await browser.close();
  console.log(`captures -> ${outDir}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});