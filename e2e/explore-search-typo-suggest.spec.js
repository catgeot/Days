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
import { classifySupabaseRequest, installReadOnlyGuard } from './readOnlyGuard.js';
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

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': 'GET,POST,OPTIONS',
};

function geminiBody(text) {
  return JSON.stringify(buildGeminiProxyMockBody(text, { modelUsed: 'mock-e2e-search-typo' }));
}

async function installOfflineStubs(context, { blockWrites = false, dictionary = null } = {}) {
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
    if (blockWrites && req.method() !== 'GET' && req.method() !== 'HEAD') {
      await route.fallback();
      return;
    }
    const dictionaryHit = req.method() === 'GET' && /search_dictionary/i.test(req.url());
    const body = dictionaryHit ? JSON.stringify(dictionary ?? []) : '{}';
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

function kamikochiResultRow(page) {
  return page.getByRole('button', { name: /가미코치/ }).filter({ hasNotText: /MOONi|찾으셨나요/ });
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

test('write RPCs stay outside the read-only allowlist', () => {
  for (const rpc of [
    'increment_place_stats',
    'record_place_visit',
    'increment_report_view',
    'upsert_search_dictionary',
    'bump_search_dictionary_served',
  ]) {
    expect(
      classifySupabaseRequest('POST', `https://example.supabase.co/rest/v1/rpc/${rpc}`),
      rpc,
    ).toBe('reject');
  }
});

test('a dictionary row opens the card on Enter without search_intent', async ({ page, context }) => {
  const calls = await installGemini(context, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: CORS,
      body: geminiBody(JSON.stringify(KAMIKOCHI)),
    });
  });
  await installOfflineStubs(context, {
    dictionary: {
      corrected_query: '가미코치',
      location_data: KAMIKOCHI,
    },
  });
  const input = await openExplore(page, 'ko');
  await input.fill('가미고치');
  await page.keyboard.press('Enter');
  const notice = page.locator('[data-search-typo-notice]');
  await expect(notice).toContainText("'가미고치' 대신 '가미코치'를 보여 드려요", { timeout: 20_000 });
  await expect(page.getByText('가미코치로 찾으셨나요?')).toHaveCount(0);
  expect(calls).toEqual([]);
});

test('가미고치 shows the corrected name while typing and opens the card on Enter', async ({ page, context }) => {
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
  const started = Date.now();
  await input.fill('가미고치');
  const suggestion = page.locator('[data-search-typo-suggestion]');
  await expect(suggestion).toBeVisible({ timeout: 20_000 });
  await expect(suggestion).toHaveText('가미코치');
  const box = await suggestion.boundingBox();
  expect(box.height).totoBeGreaterThanOrEqual(40);
  const remain = 4000 - (Date.now() - started);
  if (remain > 0) await page.waitForTimeout(remain);
  await expect(page.locator('[data-search-typo-notice]')).toHaveCount(0);
  await expect(page.locator('[data-search-typo-row]')).toHaveCount(0);
  await expect(page.getByText('가미코치로 찾으셨나요?')).toHaveCount(0);
  await expect(page).toHaveURL(/\/explore/);
  await input.press('Enter');
  const notice = page.locator('[data-search-typo-notice]');
  await expect(notice).toBeVisible({ timeout: 20_000 });
  await expect(notice).toContainText("'가미고치' 대신 '가미코치'를 보여 드려요");
  await expect(notice).toContainText('원래 검색어로 찾기');
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText('가미코치', { exact: true }).first()).toBeVisible();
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

const SHOTS = [
  { id: '390', width: 390, height: 844, deviceScaleFactor: 1, isMobile: true },
  { id: '1280', width: 1280, height: 844, deviceScaleFactor: 1, isMobile: false },
];

test('captures the opened card, the choice buttons, and loading without overlap', async ({ browser }) => {
  test.setTimeout(180_000);
  fs.mkdirSync(ARTIFACTS, { recursive: true });
  for (const shot of SHOTS) {
    const blocked = [];
    const context = await browser.newContext({
      viewport: { width: shot.width, height: shot.height },
      deviceScaleFactor: shot.deviceScaleFactor,
      isMobile: shot.isMobile,
      hasTouch: shot.isMobile,
      locale: 'ko-KR',
      timezoneId: 'Asia/Seoul',
    });
    await installReadOnlyGuard(context, blocked);
    await installOfflineStubs(context, { blockWrites: true });
    let releaseSearch;
    const searchGate = new Promise((resolve) => {
      releaseSearch = resolve;
    });
    await installGemini(context, async (route, task) => {
      expect(task).toBe('search_intent');
      const raw = route.request().postData() || '';
      if (raw.includes('가미후보')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          headers: CORS,
          body: geminiBody(JSON.stringify({
            intent_type: 'typo',
            candidates: [
              KAMIKOCHI,
              {
                name: '가미코우치',
                name_en: 'Kamikouchi',
                country: '일본',
                country_en: 'Japan',
                lat: 36.25,
                lng: 137.64,
                reason: '다른 후보',
              },
            ],
          })),
        });
        return;
      }
      await searchGate;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: CORS,
        body: geminiBody(JSON.stringify(KAMIKOCHI)),
      });
    });
    const page = await context.newPage();
    const input = await openExplore(page, 'ko');
    await input.fill('가미고치');
    await page.keyboard.press('Enter');
    const loading = page.locator('[data-search-ai-loading]');
    await expect(loading).toBeVisible({ timeout: 20_000 });
    await expect(loading).toContainText('목적지를 찾고 있습니다');
    await expect(page.locator('[data-search-popover]')).toHaveCount(0);
    await expect(page.locator('[data-search-typo-row]')).toHaveCount(0);
    await expect(page.getByText('가미코치로 찾으셨나요?')).toHaveCount(0);
    await saveShot(page, `search-direct-open-${shot.id}-loading.png`, shot);
    releaseSearch();
    const notice = page.locator('[data-search-typo-notice]');
    await expect(notice).toBeVisible({ timeout: 20_000 });
    await expect(notice).toContainText("'가미고치' 대신 '가미코치'를 보여 드려요");
    await expect(page.getByText('가미코치', { exact: true }).first()).toBeVisible();
    await expect(loading).toHaveCount(0);
    await expectTypoNoticeSeparator(page, shot);
    await saveShot(page, `search-direct-open-${shot.id}-card.png`, shot);

    await page.locator('[data-search-typo-original]').click();
    await expect(page.locator('[data-explore-no-results]')).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText('가미코치로 찾으셨나요?')).toHaveCount(0);
    await expect(page.locator('[data-search-typo-notice]')).toHaveCount(0);

    await page.goto('/explore?lang=ko', { waitUntil: 'domcontentloaded' });
    const choiceInput = page.locator('input[placeholder*="속초"]').locator('visible=true');
    await choiceInput.fill('가미후보');
    const choices = page.locator('[data-search-typo-choice]');
    await expect(choices).toHaveCount(2, { timeout: 20_000 });
    await expect(page.getByText('가미코치로 찾으셨나요?')).toHaveCount(0);
    for (const choice of await choices.all()) {
      const box = await choice.boundingBox();
      expect(box.height).totoBeGreaterThanOrEqual(40);
    }
    await saveShot(page, `search-direct-open-${shot.id}-choices.png`, shot);
    await choices.first().click();
    await expect(page.locator('[data-search-typo-notice]')).toBeVisible({ timeout: 20_000 });
    await expect.poll(() => blocked.some((line) => line.includes('upsert_search_dictionary'))).toBe(true);
    await context.close();

    const joined = blocked.join('\n');
    expect(joined).not.toMatch(/gemini-proxy/);
    expect(joined).toMatch(/upsert_search_dictionary/);
    fs.writeFileSync(
      path.join(ARTIFACTS, `search-direct-open-${shot.id}-blocked.txt`),
      `blocked ${blocked.length}\n${joined}\n`,
    );
  }
});

async function expectTypoNoticeSeparator(page, shot) {
  await page.evaluate(() => document.fonts.ready);
  const shell = page.locator('.place-summary-shell-enter');
  if (await shell.count()) {
    await shell.first().evaluate((el) => Promise.all(el.getAnimations().map((anim) => anim.finished)));
  }
  const layout = await page.locator('[data-search-typo-notice]').evaluate((el) => {
    const sentence = el.querySelector('[data-search-typo-sentence]');
    const dot = el.querySelector('[data-search-typo-dot]');
    const link = el.querySelector('[data-search-typo-original]');
    const clip = el.querySelector('[data-search-typo-clip]');
    const cr = clip.getBoundingClientRect();
    const sr = sentence.getBoundingClientRect();
    const dr = dot.getBoundingClientRect();
    const lr = link.getBoundingClientRect();
    const visibleWidth = Math.min(dr.right, cr.right) - Math.max(dr.left, cr.left);
    const sentenceMid = (sr.top + sr.bottom) / 2;
    const linkMid = (lr.top + lr.bottom) / 2;
    return {
      linkHeight: lr.height,
      sameLine: Math.abs(sentenceMid - linkMid) < 8,
      dotVisible: visibleWidth > 1 && dr.bottom > cr.top && dr.top < cr.bottom,
      sentenceLeft: sr.left,
      linkLeft: lr.left,
      sentenceRight: sr.right,
      dotLeft: dr.left,
      dotRight: dr.right,
    };
  });
  expect(layout.linkHeight).totoBeGreaterThanOrEqual(40);
  if (layout.sameLine) {
    expect(layout.dotVisible).toBe(true);
    expect(layout.dotLeft).toBeGreaterThanOrEqual(layout.sentenceRight - 1);
    expect(layout.linkLeft).toBeGreaterThanOrEqual(layout.dotRight - 1);
    return;
  }
  expect(layout.dotVisible).toBe(false);
  expect(Math.abs(layout.linkLeft - layout.sentenceLeft)).toBeLessThanOrEqual(1);
}

async function saveShot(page, filename, shot) {
  const clip = { x: 0, y: 0, width: shot.width, height: shot.height };
  await page.screenshot({ path: path.join(ARTIFACTS, filename), clip });
}

const V2_SHOTS = '/opt/cursor/artifacts/gat211-typo-v2';

async function saveV2(page, filename, shot) {
  fs.mkdirSync(V2_SHOTS, { recursive: true });
  await page.screenshot({
    path: path.join(V2_SHOTS, filename),
    clip: { x: 0, y: 0, width: shot.width, height: shot.height },
  });
}

async function stampHeight(page, height) {
  await page.evaluate((px) => {
    document.getElementById('gat211-height')?.remove();
    const badge = document.createElement('div');
    badge.id = 'gat211-height';
    badge.textContent = `제안 줄 높이 ${px}px`;
    badge.style.cssText = [
      'position:fixed',
      'top:12px',
      'right:12px',
      'z-index:2147483647',
      'background:#111827',
      'color:#fff',
      'border-radius:8px',
      'padding:6px 10px',
      'font:700 16px/1.2 sans-serif',
    ].join(';');
    document.body.appendChild(badge);
  }, height);
}

test('가미코치 is a result row, the suggestion is at least 44px, and a failed query is not retried', async ({ page, context }) => {
  const calls = await installGemini(context, async (route) => {
    const raw = route.request().postData() || '';
    const failed = raw.includes('가미고치오류');
    const body = failed
      ? JSON.stringify({ success: false, error: 'upstream' })
      : geminiBody(JSON.stringify(KAMIKOCHI));
    await route.fulfill({
      status: failed ? 500 : 200,
      contentType: 'application/json',
      headers: CORS,
      body,
    });
  });
  const input = await openExplore(page, 'ko');

  await input.fill('가미코치');
  const placeRow = kamikochiResultRow(page);
  await expect(placeRow).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText('가미코치로 찾으셨나요?')).toHaveCount(0);
  await expect(page.locator('[data-search-typo-row]')).toHaveCount(0);
  await expect(page.locator('[data-search-typo-suggestion]')).toHaveCount(0);
  await input.press('Enter');
  await expect(page.locator('[data-explore-no-results]')).toHaveCount(0);
  await expect(page.getByText('가미코치로 찾으셨나요?')).toHaveCount(0);
  await expect(placeRow).toBeVisible();
  await placeRow.click();
  await expect(page.getByText('가미코치', { exact: true }).first()).toBeVisible({ timeout: 20_000 });

  await page.goto('/explore?lang=ko', { waitUntil: 'domcontentloaded' });
  const again = page.locator('input[placeholder*="속초"]').locator('visible=true');
  await again.fill('가미고치');
  const suggestion = page.locator('[data-search-typo-suggestion]');
  await expect(suggestion).toHaveText('가미코치', { timeout: 20_000 });
  await expect(page.locator('[data-search-typo-notice]')).toHaveCount(0);
  await expect(page.locator('[data-search-typo-row]')).toHaveCount(0);
  await expect(page.getByText('가미코치로 찾으셨나요?')).toHaveCount(0);
  await suggestion.click();
  await expect(page.locator('[data-search-typo-notice]')).toContainText(
    "'가미고치' 대신 '가미코치'를 보여 드려요",
    { timeout: 20_000 },
  );

  await page.goto('/explore?lang=ko', { waitUntil: 'domcontentloaded' });
  const errorInput = page.locator('input[placeholder*="속초"]').locator('visible=true');
  const before = calls.length;
  await errorInput.fill('가미고치오류');
  await expect(page.locator('[data-search-typo-error]')).toBeVisible({ timeout: 20_000 });
  const afterTyping = calls.length;
  expect(afterTyping).toBe(before + 1);
  await errorInput.press('Enter');
  await expect(page.locator('[data-explore-no-results] [data-search-typo-error]')).toHaveText(
    '비슷한 지명을 확인하지 못했어요. 잠시 후 다시 시도해 주세요.',
  );
  expect(calls.length).toBe(afterTyping);
  await errorInput.press('Enter');
  expect(calls.length).toBe(afterTyping);
});

test('captures the v2 ko checks at 390 and 1280', async ({ browser }) => {
  const shots = [
    { id: '390', width: 390, height: 844, deviceScaleFactor: 2, isMobile: true },
    { id: '1280', width: 1280, height: 800, deviceScaleFactor: 1, isMobile: false },
  ];
  for (const shot of shots) {
    const context = await browser.newContext({
      viewport: { width: shot.width, height: shot.height },
      deviceScaleFactor: shot.deviceScaleFactor,
      isMobile: shot.isMobile,
      hasTouch: shot.isMobile,
      locale: 'ko-KR',
      timezoneId: 'Asia/Seoul',
    });
    await installReadOnlyGuard(context, []);
    await installOfflineStubs(context);
    const calls = await installGemini(context, async (route) => {
      const raw = route.request().postData() || '';
      const failed = raw.includes('가미고치오류');
      await route.fulfill({
        status: failed ? 500 : 200,
        contentType: 'application/json',
        headers: CORS,
        body: failed
          ? JSON.stringify({ success: false, error: 'upstream' })
          : geminiBody(JSON.stringify(KAMIKOCHI)),
      });
    });
    const page = await context.newPage();
    const input = await openExplore(page, 'ko');

    await input.fill('가미코치');
    await expect(kamikochiResultRow(page)).toBeVisible({ timeout: 20_000 });
    await expect(page.locator('[data-search-typo-row]')).toHaveCount(0);
    await saveV2(page, `ko-${shot.id}-kamikochi.png`, shot);

    await input.fill('가미고치');
    const suggestion = page.locator('[data-search-typo-suggestion]');
    await expect(suggestion).toHaveText('가미코치', { timeout: 20_000 });
    await expect(page.locator('[data-search-typo-notice]')).toHaveCount(0);
    await expect(page.locator('[data-search-typo-row]')).toHaveCount(0);
    await saveV2(page, `ko-${shot.id}-gamigochi.png`, shot);

    await page.goto('/explore?lang=ko', { waitUntil: 'domcontentloaded' });
    const errorInput = page.locator('input[placeholder*="속초"]').locator('visible=true');
    await expect(errorInput).toBeVisible({ timeout: 20_000 });
    const before = calls.length;
    await errorInput.fill('가미고치오류');
    await expect(page.locator('[data-search-typo-error]')).toBeVisible({ timeout: 20_000 });
    expect(calls.length).toBe(before + 1);
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-explore-no-results] [data-search-typo-error]')).toBeVisible();
    expect(calls.length).toBe(before + 1);
    await saveV2(page, `ko-${shot.id}-error-enter.png`, shot);
    await context.close();
  }
});

test('typing a typo for 4s keeps the card closed until Enter or the suggestion click', async ({ browser }) => {
  test.setTimeout(180_000);
  fs.mkdirSync(ARTIFACTS, { recursive: true });
  for (const shot of SHOTS) {
    const blocked = [];
    const context = await browser.newContext({
      viewport: { width: shot.width, height: shot.height },
      deviceScaleFactor: shot.deviceScaleFactor,
      isMobile: shot.isMobile,
      hasTouch: shot.isMobile,
      locale: 'ko-KR',
      timezoneId: 'Asia/Seoul',
    });
    await installReadOnlyGuard(context, blocked);
    await installOfflineStubs(context, { blockWrites: true });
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
    const input = await openExplore(page, 'ko');
    const started = Date.now();
    await input.fill('가미고치');
    const suggestion = page.locator('[data-search-typo-suggestion]');
    await expect(suggestion).toBeVisible({ timeout: 20_000 });
    await expect(suggestion).toHaveText('가미코치');
    const box = await suggestion.boundingBox();
    expect(box.height).totoBeGreaterThanOrEqual(40);
    const mooni = page.locator('[data-search-mooni-row]');
    if (await mooni.count()) {
      const mooniBox = await mooni.boundingBox();
      expect(box.y).toBeLessThan(mooniBox.y);
    }
    const remain = 4000 - (Date.now() - started);
    if (remain > 0) await page.waitForTimeout(remain);
    await expect(page.locator('[data-search-typo-notice]')).toHaveCount(0);
    await expect(page).toHaveURL(/\/explore/);
    await saveShot(page, `search-typing-${shot.id}.png`, shot);

    await input.press('Enter');
    const notice = page.locator('[data-search-typo-notice]');
    await expect(notice).toBeVisible({ timeout: 20_000 });
    await expect(notice).toContainText("'가미고치' 대신 '가미코치'를 보여 드려요");
    await expect(notice).toContainText('원래 검색어로 찾기');
    await saveShot(page, `search-direct-open-${shot.id}-card.png`, shot);

    await page.goto('/explore?lang=ko', { waitUntil: 'domcontentloaded' });
    const again = page.locator('input[placeholder*="속초"]').locator('visible=true');
    await again.fill('가미고치');
    const againRow = page.locator('[data-search-typo-suggestion]');
    await expect(againRow).toHaveText('가미코치', { timeout: 20_000 });
    await expect(page.locator('[data-search-typo-notice]')).toHaveCount(0);
    await againRow.click();
    await expect(page.locator('[data-search-typo-notice]')).toContainText(
      "'가미고치' 대신 '가미코치'를 보여 드려요",
      { timeout: 20_000 },
    );
    await context.close();

    const joined = blocked.join('\n');
    expect(joined).not.toMatch(/gemini-proxy/);
    fs.writeFileSync(
      path.join(ARTIFACTS, `search-typing-${shot.id}-blocked.txt`),
      `blocked ${blocked.length}\n${joined}\n`,
    );
  }
});
