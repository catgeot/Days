/**
 * GAT-206 — /explore 상단 X+검색바 한 줄 캡처 (커밋 금지, artifacts 전용)
 *   GAT206_PHASE=before|after BASE_URL=https://127.0.0.1:4173 node scripts/capture-gat206-explore-topbar.mjs
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, devices } from 'playwright';
import { EXPLORE_MONTHLY_PICKER_FIXTURE_NOW } from '../src/pages/Home/lib/exploreMonthlyPickerFixture.js';

const outDir = process.env.GAT206_OUT || '/opt/cursor/artifacts/gat206-explore-topbar';
const baseUrl = (process.env.BASE_URL || 'https://127.0.0.1:4173').replace(/\/$/, '');
const phase = process.env.GAT206_PHASE || 'after';

mkdirSync(outDir, { recursive: true });

async function dismissHints(page) {
  const loc = page.getByRole('button', { name: /위치|location|확인/i }).first();
  if (await loc.isVisible().catch(() => false)) await loc.click().catch(() => {});
}

async function shot(page, name) {
  const path = join(outDir, name);
  await page.screenshot({
    path,
    fullPage: false,
    clip: { x: 0, y: 0, width: page.viewportSize().width, height: page.viewportSize().height },
  });
  return path;
}

async function openExplore(page, lang = 'ko') {
  await page.goto(`${baseUrl}/explore?lang=${lang}`, { waitUntil: 'domcontentloaded', timeout: 120_000 });
  await dismissHints(page);
  await page.locator('.modal-scroll-area').first().waitFor({ state: 'visible', timeout: 90_000 });
}

async function shotMonthlyEnRow(page, tag) {
  const section = page.getByTestId('explore-v2-monthly-section');
  await section.waitFor({ state: 'visible', timeout: 90_000 });
  await section.scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  await shot(page, `${phase}-${tag}-en-monthly-row.png`);
}

async function shotMonthlyKoSapporoZoom(page, tag) {
  const section = page.getByTestId('explore-v2-monthly-section');
  await section.waitFor({ state: 'visible', timeout: 90_000 });
  await section.scrollIntoViewIfNeeded();
  const card = section.getByTestId('explore-v2-monthly-card-sapporo');
  await card.scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  const box = await card.boundingBox();
  if (!box) throw new Error('sapporo monthly card not visible');
  const pad = 8;
  const vw = page.viewportSize().width;
  const path = join(outDir, `${phase}-${tag}-ko-monthly-sapporo-zoom.png`);
  await page.screenshot({
    path,
    clip: {
      x: Math.max(0, box.x - pad),
      y: Math.max(0, box.y - pad),
      width: Math.min(vw, box.width + pad * 2),
      height: Math.min(900, box.height + pad * 2),
    },
  });
  return path;
}


async function capture390(browser) {
  const context = await browser.newContext({
    ...devices['iPhone 13'],
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
    ignoreHTTPSErrors: true,
  });
  const page = await context.newPage();
  await page.clock.install({ time: EXPLORE_MONTHLY_PICKER_FIXTURE_NOW });
  await openExplore(page);
  await shot(page, `${phase}-390-explore.png`);
  await shotMonthlyKoSapporoZoom(page, '390');

  await openExplore(page, 'en');
  await shotMonthlyEnRow(page, '390');
  const section = page.getByTestId('explore-v2-monthly-section');
  const seoul = section.getByTestId('explore-v2-monthly-card-seoul');
  await seoul.scrollIntoViewIfNeeded();
  await page.locator('.modal-scroll-area').first().evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  await page.waitForTimeout(500);
  await shot(page, `${phase}-390-en-seoul-scrolltop.png`);

  if (phase === 'after') {
    const header = page.getByTestId('explore-header-mobile');
    const input = header.locator('[data-search-bar-anchor] input');
    await input.click();
    await page.waitForTimeout(400);
    await shot(page, `${phase}-390-explore-search-focus.png`);

    await page.setViewportSize({ width: 390, height: 420 });
    await input.fill('제주');
    await input.press('Enter');
    await page.locator('[data-search-result-count]').first().waitFor({ state: 'visible', timeout: 60_000 }).catch(() => {});
    await page.waitForTimeout(500);
    await shot(page, `${phase}-390-explore-keyboard-viewport.png`);
  }

  await context.close();
}

async function capture1280(browser) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
    ignoreHTTPSErrors: true,
  });
  const page = await context.newPage();
  await page.clock.install({ time: EXPLORE_MONTHLY_PICKER_FIXTURE_NOW });
  await openExplore(page);
  await shot(page, `${phase}-1280-explore.png`);
  await shotMonthlyKoSapporoZoom(page, '1280');
  await openExplore(page, 'en');
  await shotMonthlyEnRow(page, '1280');
  await context.close();
}

const browser = await chromium.launch({ headless: true });
await capture390(browser);
await capture1280(browser);
await browser.close();
console.log(JSON.stringify({ outDir, phase, baseUrl }, null, 2));