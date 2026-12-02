#!/usr/bin/env node
import { chromium } from 'playwright';
import { mkdir, copyFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { EXPLORE_MONTHLY_PICKER_FIXTURE_NOW } from '../src/pages/Home/lib/exploreMonthlyPickerFixture.js';

const outArtifacts = '/opt/cursor/artifacts';
const outStore = '/cursor/stores/self';
const base = process.env.CAPTURE_BASE || 'https://127.0.0.1:5210';

async function measure(page) {
  return page.evaluate(() => {
    const pill = document.querySelector('[data-testid="explore-v2-monthly-picker-pill"]');
    const mooni = document.querySelector('.mooni-fab');
    const box = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return {
        left: Math.round(r.left),
        right: Math.round(r.right),
        top: Math.round(r.top),
        bottom: Math.round(r.bottom),
        width: Math.round(r.width),
        height: Math.round(r.height),
      };
    };
    return { pill: box(pill), mooni: box(mooni), viewport: { w: window.innerWidth, h: window.innerHeight } };
  });
}

async function main() {
  await mkdir(outArtifacts, { recursive: true });
  await mkdir(outStore, { recursive: true });
  const browser = await chromium.launch({
    args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'],
  });
  const context = await browser.newContext({
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
    deviceScaleFactor: 2,
    ignoreHTTPSErrors: true,
    viewport: { width: 390, height: 844 },
  });
  const page = await context.newPage();
  await page.clock.install({ time: EXPLORE_MONTHLY_PICKER_FIXTURE_NOW });
  await page.goto(`${base}/explore?lang=ko&monthly_picker=1`, {
    waitUntil: 'domcontentloaded',
    timeout: 120_000,
  });
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(2000);
  const section = page.getByTestId('explore-v2-monthly-section');
  await section.waitFor({ timeout: 60_000 });
  await section.scrollIntoViewIfNeeded();
  await page.locator('.modal-scroll-area').first().evaluate((el) => {
    const s = el.querySelector('[data-testid="explore-v2-monthly-section"]');
    if (s) el.scrollTop = Math.max(0, s.offsetTop + Math.min(s.offsetHeight * 0.35, 240));
  });
  await page.waitForTimeout(800);
  await page.getByTestId('explore-v2-monthly-picker-pill').waitFor({ timeout: 30_000 });
  const m390 = await measure(page);
  const shot = join(outArtifacts, 'explore-monthly-picker-pill-mooni-clear-390.png');
  await page.screenshot({ path: shot, clip: { x: 0, y: 0, width: 390, height: 844 }, scale: 'device' });
  await copyFile(shot, join(outStore, 'explore-monthly-picker-pill-mooni-clear-390.png'));
  await page.close();
  const ctx360 = await browser.newContext({
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
    deviceScaleFactor: 2,
    ignoreHTTPSErrors: true,
    viewport: { width: 360, height: 780 },
  });
  const page360 = await ctx360.newPage();
  await page360.clock.install({ time: EXPLORE_MONTHLY_PICKER_FIXTURE_NOW });
  await page360.goto(`${base}/explore?lang=ko&monthly_picker=1`, {
    waitUntil: 'domcontentloaded',
    timeout: 120_000,
  });
  await page360.waitForLoadState('networkidle').catch(() => {});
  await page360.waitForTimeout(2000);
  const section360 = page360.getByTestId('explore-v2-monthly-section');
  await section360.waitFor({ timeout: 60_000 });
  await section360.scrollIntoViewIfNeeded();
  await page360.locator('.modal-scroll-area').first().evaluate((el) => {
    const s = el.querySelector('[data-testid="explore-v2-monthly-section"]');
    if (s) el.scrollTop = Math.max(0, s.offsetTop + Math.min(s.offsetHeight * 0.35, 240));
  });
  await page360.waitForTimeout(800);
  await page360.getByTestId('explore-v2-monthly-picker-pill').waitFor({ timeout: 30_000 });
  const m360 = await measure(page360);
  await page360.close();
  await writeFile(
    join(outArtifacts, 'explore-monthly-picker-pill-mooni-boxes.json'),
    JSON.stringify({ at390x844: m390, at360x780: m360 }, null, 2),
  );
  await browser.close();
  console.log(JSON.stringify({ at390x844: m390, at360x780: m360 }, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});