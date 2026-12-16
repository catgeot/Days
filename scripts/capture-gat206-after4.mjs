/**
 * GAT-206 QA after4 — en 월별 제목·탭 + ko/en 첫 화면
 *   BASE_URL=http://127.0.0.1:4173 node scripts/capture-gat206-after4.mjs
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
  const section = page.getByTestId('explore-v2-monthly-section');
  await section.scrollIntoViewIfNeeded();
  await section.getByTestId('explore-v2-monthly-heading').waitFor({ state: 'visible', timeout: 90_000 });
}

const browser = await chromium.launch({ headless: true });

for (const [lang, name] of [
  ['en', 'after4-390-en-explore-first.png'],
  ['ko', 'after4-390-ko-explore-first.png'],
]) {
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
  await shotViewport(page, name);
  await context.close();
}

{
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
    locale: 'en-US',
    ignoreHTTPSErrors: true,
  });
  const page = await context.newPage();
  await page.clock.install({ time: EXPLORE_MONTHLY_PICKER_FIXTURE_NOW });
  await openExplore(page, 'en');
  await shotViewport(page, 'after4-1280-en-explore.png');
  await context.close();
}

await browser.close();
console.log(JSON.stringify({ outDir, baseUrl }, null, 2));