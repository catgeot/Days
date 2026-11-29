#!/usr/bin/env node
import { mkdir, writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { readToolkitGuideFromInsertFile } from './lib/extract-toolkit-insert-sql.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const repoOut = join(root, 'docs/qa/toolkit-insert-preview');
const artifactOut = '/opt/cursor/artifacts';

const BASE = process.env.CAPTURE_BASE_URL || 'https://127.0.0.1:4173';

const guides = {
  lima: readToolkitGuideFromInsertFile(join(root, 'scripts/sql/lima-peru-place-toolkit/01-insert.sql')),
  santiago: readToolkitGuideFromInsertFile(
    join(root, 'scripts/sql/santiago-chile-place-toolkit/01-insert.sql'),
  ),
};

const SHOTS = [
  { file: 'lima-ko-390-top', place: 'lima', lang: 'ko', stage: 'essential' },
  { file: 'lima-ko-390-enjoy', place: 'lima', lang: 'ko', stage: 'enjoy' },
  { file: 'lima-en-390', place: 'lima', lang: 'en', stage: 'essential' },
  { file: 'santiago-ko-390-top', place: 'santiago', lang: 'ko', stage: 'essential' },
  { file: 'santiago-ko-390-enjoy', place: 'santiago', lang: 'ko', stage: 'enjoy' },
  { file: 'santiago-en-390', place: 'santiago', lang: 'en', stage: 'essential' },
];

async function screenshotPlanner(page, { place, lang, stage }) {
  const query = new URLSearchParams({ place });
  if (lang === 'en') query.set('lang', 'en');
  await page.goto(`${BASE}/qa/toolkit-insert-preview?${query}`, {
    waitUntil: 'networkidle',
    timeout: 120_000,
  });
  await page.waitForSelector('[data-planner-scroll-root]', { timeout: 60_000 });

  if (stage === 'enjoy') {
    const enjoyBtn = page.getByRole('button', { name: /즐기기|Enjoy/i }).first();
    await enjoyBtn.click();
    await page.waitForTimeout(400);
  }

  const clip = { x: 0, y: 0, width: 390, height: 844 };
  return page.screenshot({ clip });
}

await mkdir(repoOut, { recursive: true });
await mkdir(artifactOut, { recursive: true });

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  ignoreHTTPSErrors: true,
});

await context.addInitScript((payload) => {
  window.__GATEO_TOOLKIT_INSERT_PREVIEW__ = payload;
}, guides);

const page = await context.newPage();

for (const shot of SHOTS) {
  const buffer = await screenshotPlanner(page, shot);
  const repoPath = join(repoOut, `${shot.file}.png`);
  const artifactPath = join(artifactOut, `${shot.file}.png`);
  await writeFile(repoPath, buffer);
  await writeFile(artifactPath, buffer);
  console.log('saved', repoPath);
}

await browser.close();
console.log('capture-toolkit-insert-preview: done');