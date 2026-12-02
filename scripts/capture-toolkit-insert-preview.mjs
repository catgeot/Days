#!/usr/bin/env node
import { mkdir, writeFile, unlink } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { chromium } from 'playwright';
import { readToolkitGuideFromInsertFile } from './lib/extract-toolkit-insert-sql.mjs';

const LOCALE_KEY = 'gateo.locale';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const repoOut = join(root, 'docs/qa/toolkit-insert-preview');
const artifactOut = '/opt/cursor/artifacts';

const BASE = process.env.CAPTURE_BASE_URL || 'https://127.0.0.1:4173';
const WAIT_AFTER_IDLE_MS = 9_000;

const PLACES = {
  lima: {
    slug: 'lima',
    place_id: 'lima',
    name_ko: '리마',
    name_en: 'Lima',
    lat: -12.0464,
    lng: -77.0428,
    sql: join(root, 'scripts/sql/lima-peru-place-toolkit/01-insert.sql'),
  },
  santiago: {
    slug: 'santiago',
    place_id: 'santiago',
    name_ko: '산티아고',
    name_en: 'Santiago',
    lat: -33.4489,
    lng: -70.6693,
    sql: join(root, 'scripts/sql/santiago-chile-place-toolkit/01-insert.sql'),
  },
};

const guides = Object.fromEntries(
  Object.entries(PLACES).map(([key, meta]) => [key, readToolkitGuideFromInsertFile(meta.sql)]),
);

const STAGE = {
  essential: { ko: /1\s*필수/, en: /1\s*Essentials/i, scroll: null },
  transit: { ko: /2\s*이동/, en: /2\s*Transit/i, scroll: '#planner-arrival-transfer' },
  enjoy: { ko: /3\s*즐기기/, en: /3\s*Enjoy/i, scroll: null },
};

const SHOTS = [
  { file: 'lima-ko-390-top', place: 'lima', lang: 'ko', stage: 'essential', scroll: null },
  { file: 'lima-ko-390-essentials', place: 'lima', lang: 'ko', stage: 'essential', scroll: '#planner-prep-visa' },
  { file: 'lima-ko-390-transit', place: 'lima', lang: 'ko', stage: 'transit', scroll: '#planner-arrival-transfer' },
  { file: 'lima-ko-390-enjoy', place: 'lima', lang: 'ko', stage: 'enjoy', scroll: null },
  { file: 'lima-en-390-top', place: 'lima', lang: 'en', stage: 'essential', scroll: null },
  { file: 'santiago-ko-390-top', place: 'santiago', lang: 'ko', stage: 'essential', scroll: null },
  { file: 'santiago-ko-390-essentials', place: 'santiago', lang: 'ko', stage: 'essential', scroll: '#planner-prep-visa' },
  { file: 'santiago-ko-390-transit', place: 'santiago', lang: 'ko', stage: 'transit', scroll: '#planner-arrival-transfer' },
  { file: 'santiago-ko-390-enjoy', place: 'santiago', lang: 'ko', stage: 'enjoy', scroll: null },
  { file: 'santiago-en-390-top', place: 'santiago', lang: 'en', stage: 'essential', scroll: null },
];

const LEGACY_FILES = [
  'lima-ko-390-enjoy.png',
  'lima-en-390.png',
  'santiago-ko-390-enjoy.png',
  'santiago-en-390.png',
];

function buildRow(placeKey) {
  const meta = PLACES[placeKey];
  const ts = new Date().toISOString();
  return {
    id: randomUUID(),
    place_id: meta.place_id,
    essential_guide: guides[placeKey],
    essential_guide_en: null,
    toolkit_updated_at: ts,
    created_at: ts,
    name_ko: meta.name_ko,
    name_en: meta.name_en,
    lat: meta.lat,
    lng: meta.lng,
    source: 'manual-homonym-fix',
  };
}

function placeIdFromSupabaseUrl(urlString) {
  try {
    const url = new URL(urlString);
    const raw = url.searchParams.get('place_id');
    if (!raw) return [];
    const decoded = decodeURIComponent(raw);
    const inMatch = decoded.match(/^in\.\((.+)\)$/i);
    if (inMatch) {
      return inMatch[1]
        .split(',')
        .map((s) => s.replace(/^"|"$/g, '').trim().toLowerCase())
        .filter(Boolean);
    }
    return [decoded.replace(/^eq\./i, '').replace(/^"|"$/g, '').trim().toLowerCase()];
  } catch {
    return [];
  }
}

function rowForCandidates(candidates) {
  if (candidates.includes('lima')) return buildRow('lima');
  if (candidates.includes('santiago')) return buildRow('santiago');
  return null;
}

function plannerRoot(page) {
  return page.locator('[data-planner-scroll-root]').first();
}

async function clickStage(page, lang, stageId) {
  const pattern = STAGE[stageId][lang];
  const root = plannerRoot(page);
  const tab = root.getByRole('tab', { name: pattern }).first();
  await tab.waitFor({ state: 'visible', timeout: 30_000 });
  await tab.click();
  await page.waitForTimeout(300);
}

async function captureShot(page, shot) {
  const path = `/place/${PLACES[shot.place].slug}/planner`;
  const url =
    shot.lang === 'en' ? `${BASE}${path}?lang=en` : `${BASE}${path}`;

  await page.goto(url, { waitUntil: 'networkidle', timeout: 120_000 });
  const root = plannerRoot(page);
  await root.waitFor({ state: 'visible', timeout: 60_000 });
  await page.waitForTimeout(WAIT_AFTER_IDLE_MS);

  const readyStage = STAGE.essential[shot.lang];
  await root.getByRole('tab', { name: readyStage }).first().waitFor({
    state: 'visible',
    timeout: 60_000,
  });

  if (shot.stage !== 'essential') {
    await clickStage(page, shot.lang, shot.stage);
    await page.waitForTimeout(400);
  }

  if (shot.scroll) {
    const target = root.locator(shot.scroll).first();
    await target.scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
  }

  const clip = { x: 0, y: 0, width: 390, height: 844 };
  return page.screenshot({ clip });
}

async function assertNoChipOverflow(page, place) {
  await page.goto(`${BASE}/place/${PLACES[place].slug}/planner`, {
    waitUntil: 'networkidle',
    timeout: 120_000,
  });
  const root = plannerRoot(page);
  await root.waitFor({ state: 'visible', timeout: 60_000 });
  await page.waitForTimeout(WAIT_AFTER_IDLE_MS);

  for (const stageId of ['essential', 'transit', 'enjoy']) {
    if (stageId !== 'essential') await clickStage(page, 'ko', stageId);
    const overflow = await root.evaluate((el) => {
      const root = el;
      const bad = [];
      const rootRect = root.getBoundingClientRect();
      for (const el of root.querySelectorAll('button.whitespace-nowrap')) {
        const r = el.getBoundingClientRect();
        if (r.right > rootRect.right + 2) {
          bad.push((el.textContent || '').trim().slice(0, 80));
        }
      }
      return bad;
    });
    if (overflow.length) {
      throw new Error(`chip overflow @ ${place} stage ${stageId}: ${overflow.join(' | ')}`);
    }
  }
}

await mkdir(repoOut, { recursive: true });
await mkdir(artifactOut, { recursive: true });

for (const legacy of LEGACY_FILES) {
  for (const dir of [repoOut, artifactOut]) {
    try {
      await unlink(join(dir, legacy));
    } catch {
      /* ignore */
    }
  }
}

const browser = await chromium.launch();
const browserContext = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  ignoreHTTPSErrors: true,
});

await browserContext.route('**/rest/v1/place_toolkit**', async (route) => {
  if (route.request().method() !== 'GET') {
    await route.continue();
    return;
  }
  const candidates = placeIdFromSupabaseUrl(route.request().url());
  const row = rowForCandidates(candidates);
  if (!row) {
    await route.continue();
    return;
  }
  const rows = [row];
  await route.fulfill({
    status: 200,
    contentType: 'application/json',
    headers: {
      'content-range': `0-${rows.length - 1}/${rows.length}`,
    },
    body: JSON.stringify(rows),
  });
});

for (const shot of SHOTS) {
  const page = await browserContext.newPage();
  await page.addInitScript(({ key, lang }) => {
    localStorage.setItem(key, lang);
  }, { key: LOCALE_KEY, lang: shot.lang });

  const buffer = await captureShot(page, shot);
  const repoPath = join(repoOut, `${shot.file}.png`);
  const artifactPath = join(artifactOut, `${shot.file}.png`);
  await writeFile(repoPath, buffer);
  await writeFile(artifactPath, buffer);
  console.log('saved', shot.file);
  await page.close();
}

const overflowPage = await browserContext.newPage();
await overflowPage.addInitScript(({ key, lang }) => {
  localStorage.setItem(key, lang);
}, { key: LOCALE_KEY, lang: 'ko' });
await assertNoChipOverflow(overflowPage, 'santiago');
await assertNoChipOverflow(overflowPage, 'lima');
await overflowPage.close();

await browserContext.close();
await browser.close();
console.log('capture-toolkit-insert-preview: done');