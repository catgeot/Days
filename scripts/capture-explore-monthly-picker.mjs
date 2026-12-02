#!/usr/bin/env node
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = '/opt/cursor/artifacts';
const port = Number(process.env.CAPTURE_PORT || 5203);
const base = `http://127.0.0.1:${port}`;

const DEC2 = new Date(Date.UTC(2026, 12, 2, 3, 0, 0));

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
    await page.clock.install({ time: DEC2 });
    await page.goto(`${base}${shot.path}`, { waitUntil: 'domcontentloaded', timeout: 120_000 });
    await page.getByTestId('explore-v2-monthly-section').waitFor({ timeout: 60_000 });
  if (shot.tapJan) {
      await page.getByTestId('explore-v2-monthly-picker-2027-01').click();
      await page.getByTestId('explore-v2-monthly-card-okinawa').waitFor({ timeout: 30_000 });
    }
    await scrollMonthlyIntoView(page);
    await clipShot(page, join(outDir, shot.file), shot.width);
    await page.close();
  }

  await browser.close();
  console.log(`wrote ${shots.length} captures under ${outDir}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});