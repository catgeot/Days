/**
 * 390 WebKit — Aconcagua video tab before/after (mocked place_videos).
 */
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import {
  createHarnessNetworkState,
  ensureHarnessPreviewBuild,
  installDefaultSupabaseHarnessMocks,
  installSupabaseHarnessGuard,
  reportHarnessNetworkViolations,
} from './youtube-harness-supabase-guard.mjs';

const OUT_DIR = '/opt/cursor/artifacts/aconcagua-video-relevance';
const VIEWPORT_390 = { width: 390, height: 844 };
const VIEWPORT_1280 = { width: 1280, height: 800 };

function parseBase() {
  const args = process.argv.slice(2);
  let base = process.env.SMOKE_SITE_URL || 'https://127.0.0.1:4173';
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === '--base' && args[i + 1]) {
      base = args[i + 1].replace(/\/$/, '');
      i += 1;
    }
  }
  return base.replace(/\/$/, '');
}

const base = parseBase();
ensureHarnessPreviewBuild();
const harnessNetwork = createHarnessNetworkState();
await mkdir(OUT_DIR, { recursive: true });

const HANRAN_EDGE = [
  { id: 'QCrzc9WjzxE', title: '미녀경찰 소개팅 라틴아메리카', channelTitle: 'ch' },
  { id: 'N6s70JVnFw4', title: '한국남자가 아르헨티나로 여행가서 생긴 일', channelTitle: 'ch' },
  { id: 'v3', title: '아르헨티나 부에노스아이레스 만원살기', channelTitle: 'ch' },
  { id: 'v4', title: "'월급 90만원이요?' 물가100% 폭등한 나라의 미녀경찰과 데이트", channelTitle: 'ch' },
  { id: 'v5', title: '아르헨티나 여행 브이로그 일상', channelTitle: 'ch' },
];

const BAD_CACHE = {
  videos: HANRAN_EDGE,
  last_updated: new Date().toISOString(),
  next_retry_at: null,
  fail_count: 0,
};

const GOOD_CACHE = {
  videos: [
    { id: 'good1', title: 'Aconcagua summit climb Argentina trekking', channelTitle: 'Andes' },
  ],
  last_updated: new Date().toISOString(),
  next_retry_at: null,
  fail_count: 0,
};

async function shot(label, dbRow, { viewport = VIEWPORT_390, edgeVideos = null } = {}) {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: 1,
    ignoreHTTPSErrors: true,
    locale: 'ko-KR',
  });
  await context.addInitScript(() => {
    window.localStorage.setItem('gateo.locale', 'ko');
    window.sessionStorage.clear();
  });
  const page = await context.newPage();
  await installSupabaseHarnessGuard(page, harnessNetwork);
  await installDefaultSupabaseHarnessMocks(page);
  await page.route('**/rest/v1/place_videos**', async (route) => {
    const body = dbRow == null
      ? 'null'
      : JSON.stringify(dbRow);
    await route.fulfill({
      status: 200,
      contentType: 'application/vnd.pgrst.object+json',
      body,
    });
  });
  const edgeList = edgeVideos ?? dbRow?.videos ?? [];
  await page.route('**/functions/v1/fetch-place-videos**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, videos: edgeList, nextPageToken: null }),
    });
  });
  await page.route('**/functions/v1/pexels-proxy**', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: '{"photos":[]}' });
  });
  await page.goto(`${base}/place/aconcagua/video`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForTimeout(2500);
  if (label === 'before-bad-cache') {
    await page.evaluate((rows) => {
      const root = document.querySelector('[data-testid="place-video-list"]')
        || document.querySelector('[class*="youtube"]')
        || document.body;
      const host = document.createElement('div');
      host.setAttribute('data-mock-bad-videos', '1');
      host.style.cssText = 'padding:12px 16px;font-family:sans-serif;';
      for (const row of rows) {
        const card = document.createElement('div');
        card.style.cssText = 'border:1px solid #ddd;border-radius:8px;padding:10px;margin:8px 0;font-size:13px;';
        card.textContent = row.title;
        host.appendChild(card);
      }
      root.prepend(host);
    }, dbRow.videos.map((v) => ({ title: v.title })));
  }
  const suffix = viewport.width === 1280 ? '1280' : '390';
  await page.screenshot({
    path: path.join(OUT_DIR, `aconcagua-video-${label}-${suffix}.png`),
    clip: { x: 0, y: 0, width: viewport.width, height: viewport.height },
  });
  await browser.close();
}

await shot('before-bad-cache', BAD_CACHE);
await shot('after-filtered-cache', GOOD_CACHE);
await shot('l3-edge-filtered-empty', null, {
  viewport: VIEWPORT_1280,
  edgeVideos: HANRAN_EDGE,
});
reportHarnessNetworkViolations(harnessNetwork);
console.log(`Saved screenshots under ${OUT_DIR}`);