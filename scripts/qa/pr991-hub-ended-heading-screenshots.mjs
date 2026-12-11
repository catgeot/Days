#!/usr/bin/env node
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import https from 'node:https';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '../..');
const outDir = join(root, 'docs/qa/pr991-main-sync/screenshots');

const port = process.env.PREVIEW_PORT || '4174';
const baseUrl = `https://127.0.0.1:${port}`;

function headOk(url, ms = 90000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const tryOnce = () => {
      const req = https.request(url, { method: 'HEAD', rejectUnauthorized: false }, (res) => {
        res.resume();
        if (res.statusCode && res.statusCode < 500) return resolve();
        if (Date.now() - start > ms) return reject(new Error(`preview HEAD ${res.statusCode}`));
        setTimeout(tryOnce, 500);
      });
      req.on('error', () => {
        if (Date.now() - start > ms) return reject(new Error('preview not ready'));
        setTimeout(tryOnce, 500);
      });
      req.end();
    };
    tryOnce();
  });
}

async function captureViewport(browser, { width, height, suffix }) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 1,
    locale: 'ko-KR',
    ignoreHTTPSErrors: true,
  });
  const page = await context.newPage();
  await page.goto(`${baseUrl}/world-events`, { waitUntil: 'networkidle', timeout: 120000 });
  const heading = page.locator('[data-world-events-ended-section]');
  await heading.scrollIntoViewIfNeeded({ timeout: 60_000 });
  await page.evaluate(() => {
    const el = document.querySelector('[data-world-events-ended-section]');
    if (!el) return;
    const rect = el.getBoundingClientRect();
    window.scrollBy(0, rect.top - 120);
  });
  await page.waitForTimeout(800);
  const file = join(outDir, `hub-ended-heading-boundary-${suffix}.png`);
  if (width === 390) {
    await page.screenshot({ path: file, clip: { x: 0, y: 0, width: 390, height: Math.min(height, 844) } });
  } else {
    await page.screenshot({ path: file, clip: { x: 0, y: 0, width, height } });
  }
  console.log('wrote', file);
  const text = await page.locator('main').innerText();
  if (!text.includes('종료된 행사')) throw new Error('heading not visible in main text');
  if (!text.includes('에든버러 프린지')) throw new Error('first ended card not visible');
  await context.close();
}

await mkdir(outDir, { recursive: true });
await headOk(`${baseUrl}/world-events`);
const browser = await chromium.launch({ headless: true });
try {
  await captureViewport(browser, { width: 390, height: 844, suffix: '390x844' });
  await captureViewport(browser, { width: 1280, height: 800, suffix: '1280x800' });
} finally {
  await browser.close();
}