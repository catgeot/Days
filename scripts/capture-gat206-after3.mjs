/**
 * GAT-206 QA after3 — /explore 390·1280 (artifacts, 커밋 금지)
 *   BASE_URL=http://127.0.0.1:4173 node scripts/capture-gat206-after3.mjs
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, devices } from 'playwright';
import { EXPLORE_MONTHLY_PICKER_FIXTURE_NOW } from '../src/pages/Home/lib/exploreMonthlyPickerFixture.js';

const outDir = process.env.GAT206_OUT || '/opt/cursor/artifacts/gat206-explore-topbar';
const baseUrl = (process.env.BASE_URL || 'http://127.0.0.1:4173').replace(/\/$/, '');

mkdirSync(outDir, { recursive: true });

async function dismissHints(page) {
  const loc = page.getByRole('button', { name: /위치|location|확인/i }).first();
  if (await loc.isVisible().catch(() => false)) await loc.click().catch(() => {});
}

async function shotViewport(page, name) {
  const path = join(outDir, name);
  const w = page.viewportSize().width;
  const h = page.viewportSize().height;
  await page.screenshot({
    path,
    fullPage: false,
    clip: { x: 0, y: 0, width: w, height: h },
  });
  return path;
}

async function openExplore(page, lang) {
  await page.goto(`${baseUrl}/explore?lang=${lang}`, { waitUntil: 'domcontentloaded', timeout: 120_000 });
  await dismissHints(page);
  await page.locator('.modal-scroll-area').first().waitFor({ state: 'visible', timeout: 90_000 });
  await page.getByTestId('explore-trending-chips-row').waitFor({ state: 'visible', timeout: 90_000 }).catch(() => {});
}

const browser = await chromium.launch({ headless: true });

for (const lang of ['ko', 'en']) {
  const context = await browser.newContext({
    ...devices['iPhone 13'],
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    locale: lang === 'en' ? 'en-US' : 'ko-KR',
    timezoneId: 'Asia/Seoul',
    ignoreHTTPSErrors: true,
  });
  const page = await context.newPage();
  await page.clock.install({ time: EXPLORE_MONTHLY_PICKER_FIXTURE_NOW });
  await openExplore(page, lang);
  await shotViewport(page, `after3-390-${lang}-explore-first.png`);
  await context.close();
}

{
  const context = await browser.newContext({
    ...devices['iPhone 13'],
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    locale: 'ko-KR',
    ignoreHTTPSErrors: true,
  });
  const page = await context.newPage();
  await page.clock.install({ time: EXPLORE_MONTHLY_PICKER_FIXTURE_NOW });
  await openExplore(page, 'ko');
  const input = page.getByTestId('explore-header-mobile').locator('[data-search-bar-anchor] input');
  await input.click();
  await page.waitForTimeout(400);
  await shotViewport(page, 'after3-390-ko-explore-search-focus.png');
  await page.getByTestId('explore-v2-monthly-section').scrollIntoViewIfNeeded();
  await page.locator('.modal-scroll-area').first().evaluate((el) => {
    el.scrollTop = Math.min(el.scrollHeight, el.scrollTop + 500);
  });
  await page.waitForFunction(() => {
    const btn = document.querySelector('[data-testid="explore-scroll-to-top"]');
    return btn && !btn.classList.contains('pointer-events-none');
  });
  await page.waitForTimeout(500);
  await shotViewport(page, 'after3-390-ko-scroll-top-and-monthly-pill.png');
  await context.close();
}

{
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
    locale: 'ko-KR',
    ignoreHTTPSErrors: true,
  });
  const page = await context.newPage();
  await page.clock.install({ time: EXPLORE_MONTHLY_PICKER_FIXTURE_NOW });
  await openExplore(page, 'ko');
  await shotViewport(page, 'after3-1280-ko-explore.png');
  await context.close();
}

await browser.close();
console.log(JSON.stringify({ outDir, baseUrl }, null, 2));