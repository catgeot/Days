#!/usr/bin/env node
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { EXPLORE_MONTHLY_PICKER_FIXTURE_NOW } from '../src/pages/Home/lib/exploreMonthlyPickerFixture.js';

const outDir = '/opt/cursor/artifacts';
const port = Number(process.env.CAPTURE_PORT || 5210);
const base = process.env.CAPTURE_BASE || `https://127.0.0.1:${port}`;
const skipPreview = process.env.CAPTURE_SKIP_PREVIEW === '1';
const FIXTURE_NOW = EXPLORE_MONTHLY_PICKER_FIXTURE_NOW;

const CHROME_ARGS = [
  '--no-sandbox',
  '--use-gl=swiftshader',
  '--enable-unsafe-swiftshader',
];

async function startPreview() {
  const child = spawn(
    'npm',
    ['run', 'preview', '--', '--host', '127.0.0.1', '--port', String(port)],
    {
      cwd: process.cwd(),
      env: { ...process.env, BROWSER: 'none' },
      stdio: 'pipe',
    },
  );
  const deadline = Date.now() + 120_000;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${base}/explore`, { redirect: 'follow' });
      if (res.ok) return child;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  child.kill();
  throw new Error('preview server did not become ready');
}

async function waitNetworkSettled(page) {
  await page.waitForLoadState('networkidle', { timeout: 90_000 }).catch(() => {});
  await page.waitForTimeout(2500);
}

async function clipShot(page, file, width, height) {
  await page.setViewportSize({ width, height });
  await page.screenshot({
    path: join(outDir, file),
    clip: { x: 0, y: 0, width, height },
    scale: 'device',
  });
}

async function scrollMonthlyMid(page) {
  const section = page.getByTestId('explore-v2-monthly-section');
  await section.waitFor({ timeout: 60_000 });
  const scroller = page.locator('.modal-scroll-area').first();
  await scroller.evaluate((el) => {
    const sectionEl = el.querySelector('[data-testid="explore-v2-monthly-section"]');
    if (!sectionEl) return;
    const top = sectionEl.offsetTop;
    el.scrollTop = Math.max(0, top + Math.min(sectionEl.offsetHeight * 0.35, 240));
  });
  await page.waitForTimeout(600);
}

async function scrollBelowMonthly(page) {
  const scroller = page.locator('.modal-scroll-area').first();
  await scroller.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  await page.waitForTimeout(600);
}

async function main() {
  await mkdir(outDir, { recursive: true });
  const preview = skipPreview ? null : await startPreview();
  const browser = await chromium.launch({ args: CHROME_ARGS });
  const context = await browser.newContext({
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
    deviceScaleFactor: 2,
    ignoreHTTPSErrors: true,
  });

  const shots = [
    { file: 'explore-monthly-picker-pill-mid-390.png', w: 390, h: 844, q: 'monthly_picker=1', mid: true },
    { file: 'explore-monthly-picker-pill-menu-390.png', w: 390, h: 844, q: 'monthly_picker=1', mid: true, openMenu: true },
    { file: 'explore-monthly-picker-pill-below-390.png', w: 390, h: 844, q: 'monthly_picker=1', below: true },
    { file: 'explore-monthly-picker-pill-mid-1280.png', w: 1280, h: 800, q: 'monthly_picker=1', mid: true },
    { file: 'explore-monthly-picker-pill-menu-1280.png', w: 1280, h: 800, q: 'monthly_picker=1', mid: true, openMenu: true },
    {
      file: 'explore-monthly-picker-pill-flag-off-390.png',
      w: 390,
      h: 844,
      q: 'lang=ko',
      mid: true,
    },
  ];

  try {
    for (const shot of shots) {
      const page = await context.newPage();
      await page.clock.install({ time: FIXTURE_NOW });
      const suffix = shot.q ? `?${shot.q}` : '';
      await page.goto(`${base}/explore${suffix}`, { waitUntil: 'domcontentloaded', timeout: 120_000 });
      await waitNetworkSettled(page);
      if (shot.mid) await scrollMonthlyMid(page);
      if (shot.below) await scrollBelowMonthly(page);
      if (shot.openMenu) {
        await page.getByTestId('explore-v2-monthly-picker-pill').click({ timeout: 20_000 });
        await page.getByTestId('explore-v2-monthly-picker-pill-menu').waitFor({ timeout: 10_000 });
        await page.waitForTimeout(400);
      }
      await clipShot(page, shot.file, shot.w, shot.h);
      await page.close();
    }
  } finally {
    await browser.close();
    preview?.kill('SIGTERM');
  }
  console.log(`wrote ${shots.length} pill captures under ${outDir}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});