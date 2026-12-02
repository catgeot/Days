#!/usr/bin/env node
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { EXPLORE_MONTHLY_PICKER_FIXTURE_NOW } from '../src/pages/Home/lib/exploreMonthlyPickerFixture.js';

const outDir = '/opt/cursor/artifacts';
const port = Number(process.env.CAPTURE_PORT || 5203);
const base = `http://127.0.0.1:${port}`;
const FIXTURE_NOW = EXPLORE_MONTHLY_PICKER_FIXTURE_NOW;

async function clipShot(page, path, width) {
  const height = width >= 1280 ? 900 : 844;
  await page.setViewportSize({ width, height });
  await page.screenshot({
    path,
    clip: { x: 0, y: 0, width, height: Math.min(height, 1200) },
  });
}

async function scrollMonthlyIntoView(page) {
  const section = page.getByTestId('explore-v2-monthly-section');
  await section.scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
}

async function assertDecemberDefault(page) {
  const section = page.getByTestId('explore-v2-monthly-section');
  const heading = section.getByTestId('explore-v2-monthly-heading');
  await heading.waitFor({ timeout: 60_000 });
  const text = (await heading.textContent())?.trim() || '';
  if (!text.includes('12월')) {
    throw new Error(`expected December heading, got "${text}"`);
  }
  await section.getByTestId('explore-v2-monthly-card-sapporo').waitFor({ timeout: 30_000 });
  const picker = page.getByTestId('explore-v2-monthly-picker');
  if ((await picker.count()) > 0) {
    const pickerText = (await picker.textContent()) || '';
    if (!pickerText.includes('12월') || !pickerText.includes('1월 미리 보기')) {
      throw new Error(`expected two-month picker labels, got "${pickerText}"`);
    }
  }
}

async function main() {
  await mkdir(outDir, { recursive: true });
  const browser = await chromium.launch();
  const context = await browser.newContext({
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
  });

  const shots = [
    {
      file: 'explore-monthly-picker-flag-off-390.png',
      width: 390,
      path: '/explore?lang=ko',
    },
    {
      file: 'explore-monthly-picker-flag-off-1280.png',
      width: 1280,
      path: '/explore?lang=ko',
    },
    {
      file: 'explore-monthly-picker-flag-on-default-390.png',
      width: 390,
      path: '/explore?lang=ko&monthly_picker=1',
      assertDec: true,
    },
    {
      file: 'explore-monthly-picker-flag-on-jan-390.png',
      width: 390,
      path: '/explore?lang=ko&monthly_picker=1',
      tapJan: true,
    },
    {
      file: 'explore-monthly-picker-flag-on-default-1280.png',
      width: 1280,
      path: '/explore?lang=ko&monthly_picker=1',
      assertDec: true,
    },
    {
      file: 'explore-monthly-picker-flag-on-jan-1280.png',
      width: 1280,
      path: '/explore?lang=ko&monthly_picker=1',
      tapJan: true,
    },
  ];

  for (const shot of shots) {
    const page = await context.newPage();
    await page.clock.install({ time: FIXTURE_NOW });
    await page.goto(`${base}${shot.path}`, { waitUntil: 'domcontentloaded', timeout: 120_000 });
    await page.getByTestId('explore-v2-monthly-section').waitFor({ timeout: 60_000 });
    if (shot.assertDec) {
      await assertDecemberDefault(page);
    }
    if (shot.tapJan) {
      await assertDecemberDefault(page);
      await page.getByTestId('explore-v2-monthly-picker-2027-01').click();
      await page
        .getByTestId('explore-v2-monthly-section')
        .getByTestId('explore-v2-monthly-card-okinawa')
        .waitFor({ timeout: 30_000 });
      const heading = await page.getByTestId('explore-v2-monthly-heading').textContent();
      if (!(heading || '').includes('1월')) {
        throw new Error(`expected January heading after tap, got "${heading}"`);
      }
    }
    await scrollMonthlyIntoView(page);
    await clipShot(page, join(outDir, shot.file), shot.width);
    await page.close();
  }

  await browser.close();
  console.log(`wrote ${shots.length} captures under ${outDir} (fixture ${FIXTURE_NOW.toISOString()})`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});