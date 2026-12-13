// VITE_GATEO_PLACE_INTRO_OVER_SSOT=1 — mock DB intro. 다른 도시 문단은 저장하지 않는다.
import { test, expect } from './fixtures.js';

const PROD_SUPABASE_HOST = 'phdjnbfitvmrguqzverm';
const MOCK_INTRO =
  '야프 섬은 전통 돌화폐와 해양 문화로 알려진 미크로네시아 서부의 조용한 여행지입니다. 맑은 바다와 산책로를 즐길 수 있습니다.';
const OTHER_CITY_INTRO =
  '도쿄는 첨단 기술과 오랜 전통이 어우러져 독특한 매력을 뽐내는 활기찬 대도시입니다. 눈부신 빌딩 숲 사이로 고즈넉한 신사와 아름다운 정원이 자리해 다채로운 분위기를 선사합니다. 최신 유행을 선도하는 쇼핑 거리, 세계적인 미식 경험, 그리고 깊이 있는 문화 체험까지, 도쿄는 방문객에게 잊지 못할 순간을 선물할 것입니다.';
const YAP_STATIC_MARKER = '전통 댄스로 유명합니다';
const KHAO_STATIC_SNIPPET = '시미란';

const INTRO_STORAGE_KEYS = ['미크로네시아 연방 야프', '야프'];

let geminiIntroCalls = 0;

function storageKey(destinationKey) {
  return `days_place_chat_intro:${encodeURIComponent(destinationKey)}`;
}

async function seedIntroLocalStorage(page) {
  await page.addInitScript(() => {
    try {
      Object.defineProperty(navigator, 'webdriver', {
        get: () => false,
        configurable: true,
      });
    } catch {
      // ignore
    }
  });
  await page.addInitScript(
    ({ intro, keys }) => {
      const payload = JSON.stringify({ summary: intro, savedAt: Date.now() });
      for (const key of keys) {
        localStorage.setItem(
          `days_place_chat_intro:${encodeURIComponent(key)}`,
          payload,
        );
      }
    },
    { intro: MOCK_INTRO, keys: INTRO_STORAGE_KEYS },
  );
}

async function installIntroMocks(page, options = {}) {
  geminiIntroCalls = 0;
  const saveCounter = options.saveCounter || null;
  const geminiText = options.geminiText;
  const summaryText = options.summary || MOCK_INTRO;
  const matchKeys = options.matchKeys === undefined ? INTRO_STORAGE_KEYS : options.matchKeys;
  await page.route(new RegExp(PROD_SUPABASE_HOST, 'i'), (route) => route.abort());
  await page.route(/\/rest\/v1\/place_chat_intro/i, async (route) => {
    const url = decodeURIComponent(route.request().url());
    if (/summary=eq\./.test(url)) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    }
    const hit = matchKeys.find((key) => url.includes(encodeURIComponent(key)) || url.includes(key));
    const body = hit
      ? JSON.stringify({ destination_key: hit, summary: summaryText })
      : 'null';
    const accept = route.request().headers().accept || '';
    if (accept.includes('application/vnd.pgrst.object+json')) {
      return route.fulfill({ status: 200, contentType: 'application/json', body });
    }
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: hit ? JSON.stringify([{ destination_key: hit, summary: summaryText }]) : '[]',
    });
  });
  await page.route(/\/rpc\/save_place_chat_intro/i, async (route) => {
    if (saveCounter) saveCounter.count += 1;
    return route.fulfill({ status: 200, contentType: 'application/json', body: 'true' });
  });
  await page.route(/\/functions\/v1\/gemini-proxy/i, async (route) => {
    const post = route.request().postData() || '';
    if (/place_intro/i.test(post)) {
      geminiIntroCalls += 1;
      if (geminiText) {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ success: true, text: geminiText }),
        });
      }
      return route.fulfill({ status: 500, body: 'place_intro blocked in QA' });
    }
    return route.continue();
  });
}

async function openPlaceSummary(page, slug, viewport) {
  await page.setViewportSize(viewport);
  await seedIntroLocalStorage(page);
  await installIntroMocks(page);
  await page.goto(`/place/${slug}?lang=ko`, { waitUntil: 'domcontentloaded', timeout: 90_000 });
  await expect(page.getByText(/야프|카오락|비래바위|Yap|Khao/i).first()).toBeVisible({ timeout: 60_000 });
}

async function pageBodyText(page) {
  return page.evaluate(() => document.body.innerText.slice(0, 6000));
}

test.describe('place intro over SSOT (flag-on build)', () => {
  test('390 — yap first visit shows mock MOONi intro without gemini', async ({ page }) => {
    await openPlaceSummary(page, 'yap', { width: 390, height: 844 });
    await expect.poll(async () => pageBodyText(page), { timeout: 45_000 }).toContain('조용한 여행지');
    const text = await pageBodyText(page);
    expect(text).not.toContain(YAP_STATIC_MARKER);
    expect(geminiIntroCalls).toBe(0);
  });

  test('390 — yap re-entry keeps mock intro', async ({ page }) => {
    await openPlaceSummary(page, 'yap', { width: 390, height: 844 });
    await expect.poll(async () => pageBodyText(page), { timeout: 45_000 }).toContain('해양 문화');
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await openPlaceSummary(page, 'yap', { width: 390, height: 844 });
    const text = await pageBodyText(page);
    expect(text).toContain('조용한 여행지');
    expect(text).not.toContain(YAP_STATIC_MARKER);
  });

  test('390 — other-city overview is not saved and SSOT stays', async ({ page }) => {
    const saveCounter = { count: 0 };
    await page.addInitScript(() => {
      try {
        Object.defineProperty(navigator, 'webdriver', {
          get: () => false,
          configurable: true,
        });
      } catch {
        // ignore
      }
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await installIntroMocks(page, { geminiText: OTHER_CITY_INTRO, saveCounter, matchKeys: [] });
    await page.goto('/place/yap?lang=ko', { waitUntil: 'domcontentloaded', timeout: 90_000 });
    await expect.poll(() => geminiIntroCalls, { timeout: 45_000 }).toBe(3);
    expect(saveCounter.count).toBe(0);
    const text = await pageBodyText(page);
    expect(text).toContain(YAP_STATIC_MARKER);
    expect(text).not.toContain('도쿄는');
  });

  test('390 — bad DB overview falls back to SSOT', async ({ page }) => {
  const saveCounter = { count: 0 };
  await page.addInitScript(() => {
    try {
      Object.defineProperty(navigator, 'webdriver', {
        get: () => false,
        configurable: true,
      });
    } catch {
      // ignore
    }
  });
  await page.addInitScript(
    ({ intro, keys }) => {
      const payload = JSON.stringify({ summary: intro, savedAt: Date.now() });
      for (const key of keys) {
        localStorage.setItem(`days_place_chat_intro:${encodeURIComponent(key)}`, payload);
      }
    },
    { intro: OTHER_CITY_INTRO, keys: INTRO_STORAGE_KEYS },
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await installIntroMocks(page, {
    summary: OTHER_CITY_INTRO,
    saveCounter,
    matchKeys: INTRO_STORAGE_KEYS,
  });
  await page.goto('/place/yap?lang=ko', { waitUntil: 'domcontentloaded', timeout: 90_000 });
  await expect.poll(async () => pageBodyText(page), { timeout: 45_000 }).toContain(YAP_STATIC_MARKER);
  await page.waitForTimeout(1500);
  const text = await pageBodyText(page);
  expect(text).toContain(YAP_STATIC_MARKER);
  expect(text).not.toContain('도쿄는');
  expect(geminiIntroCalls).toBe(0);
  expect(saveCounter.count).toBe(0);
  const cached = await page.evaluate(
    (keys) => keys.map((key) => localStorage.getItem(`days_place_chat_intro:${encodeURIComponent(key)}`)),
    INTRO_STORAGE_KEYS,
  );
  expect(cached).toEqual([null, null]);
});

test('390 — khao-lak keeps SSOT copy (locked)', async ({ page }) => {
    await openPlaceSummary(page, 'khao-lak', { width: 390, height: 844 });
    const text = await pageBodyText(page);
    expect(text).toContain(KHAO_STATIC_SNIPPET);
    expect(text).not.toContain('조용한 여행지');
  });

  test('1280 — yap mock intro on desktop summary', async ({ page }) => {
    await openPlaceSummary(page, 'yap', { width: 1280, height: 720 });
    await expect.poll(async () => pageBodyText(page), { timeout: 45_000 }).toContain('미크로네시아 서부');
    expect(geminiIntroCalls).toBe(0);
  });

  test('1280 — birae palgyeong hub keeps synthetic hub desc without mock', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await seedIntroLocalStorage(page);
    await installIntroMocks(page);
    await page.goto('/place/birae-rock?lang=ko', { waitUntil: 'domcontentloaded', timeout: 90_000 });
    await expect(page.getByText(/비래바위|Birae/i).first()).toBeVisible({ timeout: 60_000 });
    const text = await pageBodyText(page);
    expect(text).not.toContain('조용한 여행지');
    expect(text).toMatch(/비래바위|화천/);
  });
});
