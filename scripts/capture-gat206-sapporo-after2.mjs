/**
 * GAT-206 — ko 삿포로 월별 카드·place lang 캡처 (artifacts, 커밋 금지)
 *   BASE_URL=http://127.0.0.1:4173 node scripts/capture-gat206-sapporo-after2.mjs
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, devices } from 'playwright';
import { EXPLORE_MONTHLY_PICKER_FIXTURE_NOW } from '../src/pages/Home/lib/exploreMonthlyPickerFixture.js';

const outDir = process.env.GAT206_OUT || '/opt/cursor/artifacts/gat206-explore-topbar';
const baseUrl = (process.env.BASE_URL || 'http://127.0.0.1:4173').replace(/\/$/, '');

mkdirSync(outDir, { recursive: true });

const SSOT_SAPPORO_KO = '삿포로';
const ssotCps = [...SSOT_SAPPORO_KO].map((c) => `U+${c.codePointAt(0).toString(16).toUpperCase()}`);

async function dismissHints(page) {
  const loc = page.getByRole('button', { name: /위치|location|확인/i }).first();
  if (await loc.isVisible().catch(() => false)) await loc.click().catch(() => {});
}

async function shotCard(page, tag) {
  const section = page.getByTestId('explore-v2-monthly-section');
  await section.waitFor({ state: 'visible', timeout: 90_000 });
  await section.scrollIntoViewIfNeeded();
  const card = section.getByTestId('explore-v2-monthly-card-sapporo');
  await card.scrollIntoViewIfNeeded();
  await page.evaluate(() => document.fonts?.ready);
  await page.waitForTimeout(600);

  const domProbe = await card.evaluate(() => {
    const h3 = document.querySelector('[data-testid="explore-v2-monthly-card-sapporo"] h3');
    const summary = document.querySelector(
      '[data-testid="explore-v2-monthly-card-sapporo"] [data-testid="explore-v2-monthly-summary"]',
    );
    const toCps = (s) => [...String(s || '')].map((c) => c.codePointAt(0));
    const h3Text = h3?.textContent?.trim() || '';
    const sumText = summary?.textContent?.trim() || '';
    const h3Style = h3 ? getComputedStyle(h3) : null;
    return {
      h3Text,
      h3Codepoints: toCps(h3Text),
      summaryText: sumText,
      summaryCodepoints: toCps(sumText),
      fontFamily: h3Style?.fontFamily || '',
      fontSize: h3Style?.fontSize || '',
    };
  });

  const box = await card.boundingBox();
  const pad = 8;
  const vw = page.viewportSize().width;
  const path = join(outDir, `after2-${tag}-ko-sapporo.png`);
  await page.screenshot({
    path,
    clip: {
      x: Math.max(0, box.x - pad),
      y: Math.max(0, box.y - pad),
      width: Math.min(vw, box.width + pad * 2),
      height: Math.min(900, box.height + pad * 2),
    },
  });
  return { path, domProbe };
}

async function openExploreKo(page, width, height) {
  await page.setViewportSize({ width, height });
  await page.goto(`${baseUrl}/explore?lang=ko`, { waitUntil: 'domcontentloaded', timeout: 120_000 });
  await dismissHints(page);
  await page.locator('.modal-scroll-area').first().waitFor({ state: 'visible', timeout: 90_000 });
}

async function capturePlaceFromMonthly(page, lang, outName) {
  await page.goto(`${baseUrl}/explore?lang=${lang}`, { waitUntil: 'domcontentloaded', timeout: 120_000 });
  await dismissHints(page);
  await page.locator('.modal-scroll-area').first().waitFor({ state: 'visible', timeout: 90_000 });
  const card = page.getByTestId('explore-v2-monthly-card-sapporo');
  await card.scrollIntoViewIfNeeded();
  await card.click();
  await page.waitForURL(/\/place\/sapporo/, { timeout: 90_000 });
  const url = page.url();
  await page.getByRole('button', { name: /^(뒤로가기|Back)$/i }).waitFor({
    state: 'visible',
    timeout: 90_000,
  });
  await page.waitForTimeout(800);
  const placeProbe = await page.evaluate(() => {
    const back = document.querySelector('[data-place-chrome-hit] button, [data-place-chrome] button');
    const h1 = document.querySelector('h1, [data-testid="place-header-title"]');
    const label = back?.getAttribute('aria-label') || back?.textContent?.trim() || '';
    const title = h1?.textContent?.trim() || document.title;
    return {
      backLabel: label,
      titleSnippet: title.slice(0, 80),
      docLang: document.documentElement.lang,
    };
  });
  const path = join(outDir, outName);
  await page.screenshot({
    path,
    clip: { x: 0, y: 0, width: 390, height: 844 },
  });
  return { path, url, placeProbe };
}

const browser = await chromium.launch({ headless: true });
const report = {
  baseUrl,
  headNote: 'capture at deploy/build under test',
  ssot: {
    travelSpotsName: SSOT_SAPPORO_KO,
    spotTraitsReasonDec: '오도리 일루 11/20~',
    codepoints: ssotCps,
  },
  shots: {},
};

{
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
  await openExploreKo(page, 390, 844);
  report.shots.after2_390_ko_sapporo = await shotCard(page, '390');
  report.shots.after2_390_ko_place = await capturePlaceFromMonthly(
    page,
    'ko',
    'after2-390-ko-place-from-monthly.png',
  );
  await context.close();
}

{
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
    ignoreHTTPSErrors: true,
  });
  const page = await context.newPage();
  await page.clock.install({ time: EXPLORE_MONTHLY_PICKER_FIXTURE_NOW });
  await openExploreKo(page, 1280, 800);
  report.shots.after2_1280_ko_sapporo = await shotCard(page, '1280');
  await context.close();
}

{
  const context = await browser.newContext({
    ...devices['iPhone 13'],
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    locale: 'en-US',
    timezoneId: 'Asia/Seoul',
    ignoreHTTPSErrors: true,
  });
  const page = await context.newPage();
  await page.clock.install({ time: EXPLORE_MONTHLY_PICKER_FIXTURE_NOW });
  await page.setViewportSize({ width: 390, height: 844 });
  report.shots.after2_390_en_place = await capturePlaceFromMonthly(
    page,
    'en',
    'after2-390-en-place-from-monthly.png',
  );
  await context.close();
}

await browser.close();

writeFileSync(join(outDir, 'after2-dom-probe.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));