#!/usr/bin/env node
/**
 * 390×844 DPR2 — hub gallery mobile overview (mock place_chat_intro).
 *   npm run build && npm run preview -- --host 127.0.0.1 --port 5199 --strictPort
 *   node scripts/capture-hub-citiesdata-intro-shots.mjs
 */
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const OUT = process.env.HUB_INTRO_SHOTS_DIR || '/opt/cursor/artifacts/hub-citiesdata-intro-shots';
const BASE = process.env.PLAYWRIGHT_BASE_URL || 'https://127.0.0.1:5199';

mkdirSync(OUT, { recursive: true });

const LIMA_DB =
  '리마는 태평양 해안 절벽 위 페루의 수도로, place_chat_intro DB 본문이 유지되는지 확인하는 고정 문장입니다.';
const PARIS_DB =
  '파리 갤러리 개요는 DB(place_chat_intro)가 우선이며 이 문장이 그대로 보여야 합니다.';

const DB_INTRO_BY_KEY = {
  '페루 리마': LIMA_DB,
  리마: LIMA_DB,
  '프랑스 파리': PARIS_DB,
  파리: PARIS_DB,
};

async function installIntroMock(context) {
  await context.route(/\/rest\/v1\/place_chat_intro/, async (route) => {
    const req = route.request();
    if (req.method() !== 'GET') return route.continue();
    const rawUrl = decodeURIComponent(req.url());
    const eq = rawUrl.match(/destination_key=eq\.([^&]+)/);
    const key = eq ? eq[1] : '';
    const summary = DB_INTRO_BY_KEY[key];
    const body = summary ? JSON.stringify({ summary }) : 'null';
    await route.fulfill({ status: 200, contentType: 'application/vnd.pgrst.object+json', body });
  });
}

async function shot(page, name) {
  const path = join(OUT, name);
  await page.screenshot({
    path,
    clip: { x: 0, y: 0, width: 390, height: 844 },
  });
  return path;
}

async function openGallery(page, slug, { locale = 'ko' } = {}) {
  await page.addInitScript((lng) => {
    localStorage.setItem('gateo.locale', lng);
  }, locale);
  const qs = locale === 'en' ? '?lang=en' : '?lang=ko';
  await page.goto(`${BASE}/place/${slug}/gallery${qs}`, {
    waitUntil: 'commit',
    timeout: 60_000,
  });
  await page.waitForFunction(
  () => {
    const card = document.querySelector('[data-place-gallery-mobile-overview]');
    if (!card) return false;
    const text = card.innerText || '';
    if (/지역을 탐색|Explore the region/i.test(text)) return false;
    return text.length > 40;
  },
  null,
  { timeout: 45_000 },
  ).catch(() => {});
  await page.waitForTimeout(500);
}

async function waitOverview(page) {
  const card = page.locator('[data-place-gallery-mobile-overview]');
  try {
    await card.waitFor({ state: 'visible', timeout: 25_000 });
    return card;
  } catch {
    return null;
  }
}

async function main() {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true,
    ignoreHTTPSErrors: true,
  });

  await installIntroMock(context);
  const cases = [
    { slug: 'santiago', file: 'place-santiago-ko.png', locale: 'ko', expectText: /안데스|칠레/ },
    { slug: 'mumbai', file: 'place-mumbai-ko.png', locale: 'ko', expectText: /발리우드|인도/ },
    { slug: 'ho-chi-minh', file: 'place-ho-chi-minh-ko.png', locale: 'ko', optional: true },
    { slug: 'lima', file: 'place-lima-ko.png', locale: 'ko', expectText: /place_chat_intro DB/ },
    {
      slug: 'paris',
      file: 'place-paris-ko.png',
      locale: 'ko',
      expectText: /place_chat_intro DB|에펠탑|루브르/,
    },
    { slug: 'santiago', file: 'place-santiago-en.png', locale: 'en', expectNoOverviewKo: true },
  ];

  const paths = [];
  for (const c of cases) {
    const page = await context.newPage();
    await openGallery(page, c.slug, { locale: c.locale });
    const overview = await waitOverview(page);
    if (c.expectNoOverviewKo) {
      if (overview) {
        const text = await overview.innerText();
        assert.ok(!/안데스/.test(text), 'EN must not show Korean citiesData intro');
      }
    } else if (c.expectText && overview) {
      const text = await overview.innerText();
      assert.match(text, c.expectText, c.file);
    } else if (!c.optional) {
      assert.ok(overview, `${c.slug} overview visible`);
    }
    paths.push(await shot(page, c.file));
    console.log(c.file, overview ? 'overview' : 'no-overview');
    await page.close();
  }

  await browser.close();
  console.log(JSON.stringify({ shots: paths }));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});