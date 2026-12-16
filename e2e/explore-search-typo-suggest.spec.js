/**
 * Explore typo line. Gemini is mocked. Supabase is example.supabase.co and every
 * request is fulfilled here, so this spec does not call Gemini or write a database.
 *
 * PLAYWRIGHT_BROWSERS_PATH is the local cache. Run:
 * npx playwright test -c playwright.config.search-typo-suggest.js
 */
import fs from 'node:fs';
import path from 'node:path';
import { test, expect } from './fixtures.js';
import { installReadOnlyGuard } from './readOnlyGuard.js';
import { buildGeminiProxyMockBody } from './gemini-proxy-mock-response.js';

const KAMIKOCHI = {
  intent_type: 'typo',
  name: '가미코치',
  name_en: 'Kamikochi',
  country: '일본',
  country_en: 'Japan',
  lat: 36.248,
  lng: 137.638,
  reason: '가미고치 오타',
};

const ARTIFACTS = '/opt/cursor/artifacts';
const DOC_SHOTS = path.join('docs', 'qa', 'gat211-search-typo', 'phase1');

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': 'GET,POST,OPTIONS',
};

function geminiBody(text) {
  return JSON.stringify(buildGeminiProxyMockBody(text, { modelUsed: 'mock-e2e-search-typo' }));
}

async function installOfflineStubs(context) {
  await context.route(/\.supabase\.co\//i, async (route) => {
    const req = route.request();
    if (req.method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: CORS });
      return;
    }
    if (/\/functions\/v1\/gemini-proxy/i.test(req.url())) {
      await route.fallback();
      return;
    }
    const body = req.method() === 'GET' && /search_dictionary/i.test(req.url()) ? '[]' : '{}';
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: CORS,
      body,
    });
  });

  await context.route(/api\.mapbox\.com|events\.mapbox\.com|nominatim\.openstreetmap\.org/i, async (route) => {
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: CORS });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: CORS,
      body: JSON.stringify({ features: [], suggestions: [] }),
    });
  });
}

async function installGemini(context, respond) {
  const calls = [];
  await context.route(/\/functions\/v1\/gemini-proxy/i, async (route) => {
    const req = route.request();
    if (req.method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: CORS });
      return;
    }
    let task = '';
    try {
      task = JSON.parse(req.postData() || '{}').task || '';
    } catch {
      task = '';
    }
    calls.push(task);
    await respond(route, task);
  });
  return calls;
}

async function openExplore(page, lang) {
  await page.addInitScript((locale) => {
    try {
      window.localStorage.setItem('gateo.locale', locale);
      window.sessionStorage.setItem('gateo_qa', '1');
    } catch {
      /* private mode */
    }
  }, lang);
  await page.goto(`/explore?lang=${lang}`, { waitUntil: 'domcontentloaded', timeout: 90_000 });
  const placeholder = lang === 'en' ? 'Sokcho' : '속초';
  const input = page.locator(`input[placeholder*="${placeholder}"]`).locator('visible=true');
  await expect(input).toBeVisible({ timeout: 60_000 });
  return input;
}

test.beforeEach(async ({ context }) => {
  await installOfflineStubs(context);
});

test('가미고치 shows the Kamikochi line and opens the card', async ({ page, context }) => {
  const calls = await installGemini(context, async (route, task) => {
    expect(task).toBe('search_intent');
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: CORS,
      body: geminiBody(JSON.stringify(KAMIKOCHI)),
    });
  });
  const input = await openExplore(page, 'ko');
  await input.fill('가미고치');
  const row = page.locator('[data-search-typo-row]');
  await expect(row).toContainText('가미코치로 찾으셨나요?', { timeout: 20_000 });
  expect(calls).toEqual(['search_intent']);
  await row.click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText('가미코치', { exact: true }).first()).toBeVisible({ timeout: 20_000 });
  expect(calls).toEqual(['search_intent']);
});

test('Enter with no usable correction stays on no-results and shows the error', async ({ page, context }) => {
  await installGemini(context, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: CORS,
      body: geminiBody(JSON.stringify({ intent_type: 'typo', name: '', lat: null, lng: null })),
    });
  });
  const input = await openExplore(page, 'ko');
  await input.fill('가미고치');
  await input.press('Enter');
  const panel = page.locator('[data-explore-no-results]');
  await expect(panel).toBeVisible({ timeout: 20_000 });
  await expect(panel).toContainText('결과 없음');
  await expect(panel.locator('[data-search-typo-error]')).toHaveText('교정 결과를 확인하지 못했어요.');
  await expect(page.locator('[data-search-typo-row]')).toHaveCount(0);
});

test('a quota response shows the limit message', async ({ page, context }) => {
  await installGemini(context, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: CORS,
      body: JSON.stringify({ success: false, error: 'quota' }),
    });
  });
  const input = await openExplore(page, 'ko');
  await input.fill('가미고치');
  await input.press('Enter');
  const panel = page.locator('[data-explore-no-results]');
  await expect(panel.locator('[data-search-typo-error]')).toHaveText(
    '오늘 AI 사용 한도에 도달했어요. 잠시 후 다시 시도해 주세요.',
    { timeout: 20_000 },
  );
  await expect(page.locator('[data-search-typo-row]')).toHaveCount(0);
});

test('an upstream error stays visible', async ({ page, context }) => {
  await installGemini(context, async (route) => {
    await route.fulfill({
      status: 500,
      contentType: 'application/json',
      headers: CORS,
      body: JSON.stringify({ success: false, error: 'upstream' }),
    });
  });
  const input = await openExplore(page, 'ko');
  await input.fill('가미고치');
  await input.press('Enter');
  const panel = page.locator('[data-explore-no-results]');
  await expect(panel.locator('[data-search-typo-error]')).toHaveText(
    '비슷한 지명을 확인하지 못했어요. 잠시 후 다시 시도해 주세요.',
    { timeout: 20_000 },
  );
});

test('captures the suggestion and the opened card in ko and en', async ({ browser }) => {
  fs.mkdirSync(ARTIFACTS, { recursive: true });
  fs.mkdirSync(DOC_SHOTS, { recursive: true });
  const shots = [
    { id: 'ko-390', lang: 'ko', width: 390, height: 844, deviceScaleFactor: 2, isMobile: true },
    { id: 'en-390', lang: 'en', width: 390, height: 844, deviceScaleFactor: 2, isMobile: true },
    { id: 'ko-1280', lang: 'ko', width: 1280, height: 800, deviceScaleFactor: 1, isMobile: false },
    { id: 'en-1280', lang: 'en', width: 1280, height: 800, deviceScaleFactor: 1, isMobile: false },
  ];

  for (const shot of shots) {
    const blocked = [];
    const context = await browser.newContext({
      viewport: { width: shot.width, height: shot.height },
      deviceScaleFactor: shot.deviceScaleFactor,
      isMobile: shot.isMobile,
      hasTouch: shot.isMobile,
      locale: shot.lang === 'en' ? 'en-US' : 'ko-KR',
      timezoneId: 'Asia/Seoul',
    });
    await installReadOnlyGuard(context, blocked);
    await installOfflineStubs(context);
    await installGemini(context, async (route, task) => {
      expect(task).toBe('search_intent');
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: CORS,
        body: geminiBody(JSON.stringify(KAMIKOCHI)),
      });
    });
    const page = await context.newPage();
    const input = await openExplore(page, shot.lang);
    await input.fill('가미고치');
    const row = page.locator('[data-search-typo-row]');
    const line = shot.lang === 'en' ? 'Did you mean Kamikochi?' : '가미코치로 찾으셨나요?';
    await expect(row).toContainText(line, { timeout: 20_000 });
    await saveShot(page, `gat211-typo-${shot.id}-suggest.png`, shot);
    await row.click();
    const cardName = shot.lang === 'en' ? 'Kamikochi' : '가미코치';
    await expect(page.getByText(cardName, { exact: true }).first()).toBeVisible({ timeout: 20_000 });
    await saveShot(page, `gat211-typo-${shot.id}-card.png`, shot);
    expect(blocked.filter((entry) => /gemini-proxy|search_dictionary/i.test(entry))).toEqual([]);
    await context.close();
  }
});

async function saveShot(page, filename, shot) {
  const clip = { x: 0, y: 0, width: shot.width, height: shot.height };
  await page.screenshot({ path: path.join(ARTIFACTS, filename), clip });
  await page.screenshot({ path: path.join(DOC_SHOTS, filename), clip });
}
