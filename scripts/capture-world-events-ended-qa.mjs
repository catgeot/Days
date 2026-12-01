#!/usr/bin/env node
/**
 * QA captures — world events ended badge + next season TBD (390 + 1280).
 *
 *   npm run build && node scripts/capture-world-events-ended-qa.mjs
 */
import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = '/opt/cursor/artifacts';
const baseUrl = process.env.CAPTURE_BASE_URL || 'http://127.0.0.1:4173';
const endedDetail = '/world-events/munich-oktoberfest-2026';

async function waitForServer(url, timeoutMs = 60_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`Server not ready: ${url}`);
}

async function capture(page, path, name, width) {
  const height = width === 390 ? 844 : 900;
  await page.setViewportSize({ width, height });
  await page.goto(`${baseUrl}${path}`, { waitUntil: 'domcontentloaded', timeout: 90_000 });
  await page.waitForSelector('h1', { timeout: 60_000 });
  await page.waitForTimeout(1500);
  const file = join(outDir, `${name}-${width}.png`);
  await page.screenshot({
    path: file,
    clip: width === 390 ? { x: 0, y: 0, width: 390, height: 844 } : undefined,
    fullPage: width !== 390,
  });
  return file;
}

async function main() {
  await mkdir(outDir, { recursive: true });
  let preview = null;
  if (!process.env.CAPTURE_BASE_URL) {
    preview = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', '4173'], {
      cwd: root,
      stdio: 'ignore',
    });
    await waitForServer(baseUrl);
  }

  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ ignoreHTTPSErrors: true });

  const shots = [];
  for (const width of [390, 1280]) {
    shots.push(await capture(page, '/world-events', 'world-events-hub-ended', width));
    shots.push(await capture(page, endedDetail, 'world-events-detail-ended', width));
  }

  await browser.close();
  if (preview) preview.kill('SIGTERM');

  console.log('Captured:');
  for (const path of shots) console.log(path);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});