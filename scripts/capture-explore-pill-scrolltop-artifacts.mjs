#!/usr/bin/env node
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { EXPLORE_MONTHLY_PICKER_FIXTURE_NOW } from '../src/pages/Home/lib/exploreMonthlyPickerFixture.js';

const out = '/opt/cursor/artifacts';
const base = process.env.CAPTURE_BASE || 'http://127.0.0.1:5202';

async function boxes(page) {
  return page.evaluate(() => {
    const pill = document.querySelector('[data-testid="explore-v2-monthly-picker-pill"]');
    const scroll = document.querySelector('[data-testid="explore-scroll-to-top"]');
    const tab = document.querySelector('[data-testid="home-category-bar"]');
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
    return { pill: box(pill), scrollToTop: box(scroll), tabBar: box(tab) };
  });
}

async function prepare(page) {
  await page.clock.install({ time: EXPLORE_MONTHLY_PICKER_FIXTURE_NOW });
  await page.goto(`${base}/explore?lang=ko&monthly_picker=1`, {
    waitUntil: 'domcontentloaded',
    timeout: 120_000,
  });
  await page.waitForLoadState('networkidle').catch(() => {});
  const section = page.getByTestId('explore-v2-monthly-section');
  await section.waitFor({ timeout: 60_000 });
  await section.scrollIntoViewIfNeeded();
  await page.locator('.modal-scroll-area').first().evaluate((el) => {
    el.scrollTop = Math.max(320, el.scrollTop);
  });
  await page.waitForFunction(() => {
    const el = document.querySelector('[data-testid="explore-scroll-to-top"]');
    return el && !el.classList.contains('pointer-events-none');
  });
  await page.evaluate(() => {
    document.querySelector('[data-cloud-preview-work-log]')?.remove();
  });
  await page.waitForTimeout(350);
  await page.getByTestId('explore-v2-monthly-picker-pill').waitFor({ timeout: 30_000 });
}

async function main() {
  await mkdir(out, { recursive: true });
  const browser = await chromium.launch({
    args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'],
  });
  const report = {};

  const shots = [
    { file: 'explore-pill-390.png', w: 390, h: 844 },
    { file: 'explore-pill-360.png', w: 360, h: 800 },
    { file: 'explore-pill-1280.png', w: 1280, h: 800 },
  ];

  for (const shot of shots) {
    const context = await browser.newContext({
      locale: 'ko-KR',
      timezoneId: 'Asia/Seoul',
      deviceScaleFactor: 1,
      ignoreHTTPSErrors: true,
      viewport: { width: shot.w, height: shot.h },
    });
    const page = await context.newPage();
    await prepare(page);
    report[`${shot.w}x${shot.h}`] = await boxes(page);
    await page.screenshot({
      path: join(out, shot.file),
      clip: { x: 0, y: 0, width: shot.w, height: shot.h },
    });
    await page.close();
    await context.close();
  }

  const ctx390 = await browser.newContext({
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
    deviceScaleFactor: 1,
    ignoreHTTPSErrors: true,
    viewport: { width: 390, height: 844 },
  });
  const page390 = await ctx390.newPage();
  await prepare(page390);
  await page390.getByTestId('explore-v2-monthly-picker-pill').click();
  await page390.getByTestId('explore-v2-monthly-picker-pill-menu').waitFor({ timeout: 10_000 });
  await page390.screenshot({
    path: join(out, 'explore-pill-menu-390.png'),
    clip: { x: 0, y: 0, width: 390, height: 844 },
  });
  await page390.close();
  await ctx390.close();

  await writeFile(join(out, 'explore-pill-layout-boxes.json'), JSON.stringify(report, null, 2));
  await browser.close();
  console.log(JSON.stringify(report, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});