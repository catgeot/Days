/**
 * Mobile gallery — MOONi overview 4-line fold @390; desktop @1280 no toggle.
 * Mock place_chat_intro only (no gemini-proxy).
 */
import { test, expect } from '@playwright/test';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const shotsDir =
  process.env.PLACE_MOONI_FOLD_SHOTS_DIR ||
  join(dirname(fileURLToPath(import.meta.url)), '..', 'qa', 'place-summary-review-regression', 'screenshots');

const LONG_KO_SUFFIX =
  ' 메디나 골목, 다르 바하 광장, 향신료 시장, 리아드 숙소, 아틀라스 산맥 일일투어까지 여행자의 발길이 이어집니다.';

const FIXTURES = {
  marrakechKoLong: {
    slug: 'marrakech',
    locale: 'ko',
    nameHint: '마라케시',
    keys: ['마라케시', '모로코 마라케시', 'Marrakech'],
    mooni:
      '붉은 성벽으로 둘러싸인 모로코 마라케시는 천년의 역사가 살아 숨 쉬는 곳입니다.' +
      LONG_KO_SUFFIX.repeat(3),
    expectToggle: true,
    expandLabels: { expand: '더 보기', collapse: '접기' },
    shotFolded: 'marrakech-390-folded.png',
    shotExpanded: 'marrakech-390-expanded.png',
    shot1280: 'marrakech-1280.png',
  },
  pragueKoShort: {
    slug: 'prague',
    locale: 'ko',
    nameHint: '프라하',
    keys: ['프라하', '체코 프라하', 'Prague'],
    mooni: '프라하는 블타바 강과 구시가가 한눈에 들어오는 동유럽의 보석 같은 도시입니다.',
    expectToggle: false,
    expandLabels: { expand: '더 보기', collapse: '접기' },
    shotFolded: 'prague-390-folded.png',
  },
  pragueEnLong: {
    slug: 'prague',
    locale: 'en',
    nameHint: 'Prague',
    keys: ['Prague', '프라하', '체코 프라하'],
    mooni:
      'Prague pairs the Vltava River with skyline domes, bridges, and café terraces that reward slow walks.' +
      ' Old Town, Malá Strana, and Prague Castle layer Gothic, Baroque, and modern culture in one compact center.' +
      ' Seasonal markets, classical concerts, and beer gardens fill the evenings after museum mornings.',
    enIntro: true,
    expectToggle: true,
    expandLabels: { expand: 'More', collapse: 'Less' },
    shotFolded: 'prague-en-390-folded.png',
    shotExpanded: 'prague-en-390-expanded.png',
    shot1280: 'prague-en-1280.png',
  },
};

async function blockLiveSupabase(page) {
  await page.route(/phdjnbfitvmrguqzverm/i, (route) => route.abort());
}

async function blockTourHydrate(page) {
  await page.route(/\/functions\/v1\/tourapi-proxy/i, async (route) => {
    const body = JSON.stringify({ response: { body: { items: { item: [] } } } });
    return route.fulfill({ status: 200, contentType: 'application/json', body });
  });
}

async function blockGeminiProxy(page) {
  await page.route(/\/functions\/v1\/gemini-proxy/i, (route) => route.abort());
}

async function seedIntro(page, mooniSummary, keys, { enIntro = false } = {}) {
  await page.addInitScript(
    ({ summary, storageKeys, en }) => {
      const stamp = { savedAt: Date.now() };
      for (const key of storageKeys) {
        const storageKey = en ? `${key}@en` : key;
        localStorage.setItem(
          `days_place_chat_intro:${encodeURIComponent(storageKey)}`,
          JSON.stringify({ summary, ...stamp }),
        );
      }
    },
    {
      summary: mooniSummary,
      storageKeys: keys,
      en: enIntro,
    },
  );
}

function mockIntroRoute(page, mooniSummary, { enIntro = false } = {}) {
  return page.route(/\/rest\/v1\/place_chat_intro/i, async (route) => {
    if (route.request().method() !== 'GET') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    }
    const url = decodeURIComponent(route.request().url());
    const isEn = /@en/.test(url) || /destination_key=eq\.[^&]*@en/i.test(url);
    const accept = String(route.request().headers().accept || '');
    const summary = isEn && enIntro ? mooniSummary : isEn ? null : mooniSummary;
    if (isEn && !enIntro) {
      if (accept.includes('application/vnd.pgrst.object')) {
        return route.fulfill({
          status: 200,
          contentType: 'application/vnd.pgrst.object+json',
          body: 'null',
        });
      }
      return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    }
    if (!summary) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    }
    if (accept.includes('application/vnd.pgrst.object')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/vnd.pgrst.object+json',
        body: JSON.stringify({ summary }),
      });
    }
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([{ destination_key: 'mock', summary }]),
    });
  });
}

async function openPlaceGallery(page, cfg) {
  const lang = cfg.locale === 'en' ? 'en' : 'ko';
  await page.goto(`/place/${cfg.slug}?lang=${lang}`, {
    waitUntil: 'domcontentloaded',
    timeout: 90_000,
  });
  await expect(
    page
      .getByRole('button', { name: new RegExp(cfg.nameHint, 'i') })
      .or(page.locator('[data-place-gallery-scroll]'))
      .first(),
  ).toBeVisible({ timeout: 60_000 });
  const galleryTab = page.getByRole('button', { name: /^(갤러리|Gallery)$/i });
  if ((await galleryTab.count()) > 0) {
    await galleryTab.first().click();
  }
  const overview = page.locator('[data-place-gallery-mobile-overview]');
  await overview.scrollIntoViewIfNeeded({ timeout: 90_000 });
  await expect(overview).toContainText(cfg.mooni.slice(0, 20), { timeout: 45_000 });
  return overview;
}

async function overviewMetrics(page) {
  return page.evaluate(() => {
    const clampHost = document.querySelector('[data-place-gallery-overview-clamp]');
    const clampedEl = clampHost?.firstElementChild;
    const toggle = document.querySelector('[data-place-gallery-overview-toggle]');
    const stories = document.querySelector('[data-visit-stories]');
    const travelogue = document.querySelector('[data-place-editorial-travelogue]');
    const grid = document.querySelector('[data-place-gallery-photo-grid]');
    const next =
      stories || travelogue || grid;
    const viewportH = window.innerHeight;
    return {
      hasClamp: Boolean(clampedEl?.classList.contains('line-clamp-4')),
      toggleVisible: Boolean(toggle && toggle.offsetParent !== null),
      overflow: clampedEl ? clampedEl.scrollHeight > clampedEl.clientHeight + 1 : false,
      nextTop: next ? next.getBoundingClientRect().top : null,
      viewportH,
      fullTextInDom: clampHost ? (clampHost.innerText?.length || 0) > 0 : false,
    };
  });
}

async function saveShot(page, name) {
  await page.screenshot({
    path: join(shotsDir, name),
    clip: { x: 0, y: 0, width: Math.min(page.viewportSize()?.width ?? 390, 1280), height: 844 },
  });
}

for (const [id, cfg] of Object.entries(FIXTURES)) {
  test.describe(`MOONi summary fold — ${id}`, () => {
    test.beforeEach(async ({ page }) => {
      await blockLiveSupabase(page);
      await blockTourHydrate(page);
      await blockGeminiProxy(page);
      await seedIntro(page, cfg.mooni, cfg.keys, { enIntro: cfg.enIntro });
      await mockIntroRoute(page, cfg.mooni, { enIntro: cfg.enIntro });
    });

    test('390 — fold behaviour', async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await openPlaceGallery(page, cfg);

      const toggle = page.locator('[data-place-gallery-overview-toggle]');
      if (cfg.expectToggle) {
        await expect(toggle).toBeVisible({ timeout: 30_000 });
        await expect(toggle).toHaveAttribute('aria-expanded', 'false');
        await expect(toggle).toHaveText(cfg.expandLabels.expand);

        const folded = await overviewMetrics(page);
        expect(folded.hasClamp).toBe(true);
        expect(folded.overflow).toBe(true);
        expect(folded.nextTop).not.toBeNull();
        expect(folded.nextTop).toBeLessThan(folded.viewportH);

        if (cfg.shotFolded) await saveShot(page, cfg.shotFolded);

        await toggle.click();
        await expect(toggle).toHaveAttribute('aria-expanded', 'true');
        await expect(toggle).toHaveText(cfg.expandLabels.collapse);

        const expanded = await overviewMetrics(page);
        expect(expanded.hasClamp).toBe(false);
        expect(expanded.overflow).toBe(false);

        if (cfg.shotExpanded) await saveShot(page, cfg.shotExpanded);

        await toggle.click();
        await expect(toggle).toHaveAttribute('aria-expanded', 'false');
      } else {
        await expect(toggle).toHaveCount(0);
        const metrics = await overviewMetrics(page);
        expect(metrics.overflow).toBe(false);
        if (cfg.shotFolded) await saveShot(page, cfg.shotFolded);
      }
    });

    if (cfg.shot1280) {
      test('1280 — full overview without toggle', async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 900 });
        await page.goto(`/place/${cfg.slug}?lang=${cfg.locale === 'en' ? 'en' : 'ko'}`, {
          waitUntil: 'domcontentloaded',
          timeout: 90_000,
        });
        await expect(page.locator('[data-place-overview-scroll]').first()).toBeVisible({
          timeout: 60_000,
        });
        await expect(page.locator('[data-place-gallery-overview-toggle]')).toHaveCount(0);
        await expect(page.locator('[data-place-gallery-mobile-overview]')).toBeHidden();
        const desktop = page.locator('[data-place-overview-scroll]');
        await expect(desktop).toContainText(cfg.mooni.slice(0, 24), { timeout: 45_000 });
        await saveShot(page, cfg.shot1280);
      });
    }
  });
}

test.describe('MOONi summary fold — prague KO 1280', () => {
  const cfg = FIXTURES.pragueKoShort;
  test.beforeEach(async ({ page }) => {
    await blockLiveSupabase(page);
    await blockTourHydrate(page);
    await blockGeminiProxy(page);
    await seedIntro(page, cfg.mooni, cfg.keys);
    await mockIntroRoute(page, cfg.mooni);
  });

  test('1280 — no mobile toggle chrome', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(`/place/${cfg.slug}?lang=ko`, { waitUntil: 'domcontentloaded', timeout: 90_000 });
    await expect(page.locator('[data-place-overview-scroll]').first()).toBeVisible({ timeout: 60_000 });
    await expect(page.locator('[data-place-gallery-overview-toggle]')).toHaveCount(0);
    await saveShot(page, 'prague-1280.png');
  });
});