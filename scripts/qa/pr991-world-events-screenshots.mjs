#!/usr/bin/env node
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import https from 'node:https';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '../..');
const outDir =
  process.env.PR991_SCREENSHOT_DIR ||
  join(root, 'docs/qa/pr991-main-sync/screenshots');

const port = process.env.PREVIEW_PORT || '4174';
const baseUrl = `https://127.0.0.1:${port}`;

const targets = [
  { path: '/world-events', slug: 'hub' },
  { path: '/world-events/munich-oktoberfest-2026', slug: 'ended-munich-oktoberfest-2026' },
];

const viewports = [
  { suffix: '390x844', width: 390, height: 844 },
  { suffix: '1280x800', width: 1280, height: 800 },
];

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

await mkdir(outDir, { recursive: true });
await headOk(`${baseUrl}/world-events`);

const browser = await chromium.launch({ headless: true });
try {
  for (const vp of viewports) {
    const context = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      deviceScaleFactor: 1,
      locale: 'ko-KR',
      ignoreHTTPSErrors: true,
    });
    const page = await context.newPage();
    for (const target of targets) {
      await page.goto(`${baseUrl}${target.path}`, { waitUntil: 'networkidle', timeout: 120000 });
      await page.waitForTimeout(2000);
      const file = join(outDir, `${target.slug}-${vp.suffix}.png`);
      if (vp.width === 390) {
        await page.screenshot({
          path: file,
          clip: { x: 0, y: 0, width: 390, height: Math.min(vp.height, 844) },
        });
      } else {
        await page.screenshot({ path: file });
      }
      console.log('wrote', file);
    }
    await context.close();
  }
} finally {
  await browser.close();
}