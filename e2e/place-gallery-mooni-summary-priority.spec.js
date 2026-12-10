/**
 * Gallery overview — MOONi place_chat_intro mock wins over SSOT desc (no DB writes).
 */
import { test, expect } from '@playwright/test';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const fixturesDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'qa', 'place-summary-review-regression');
const shotsDir = join(fixturesDir, 'screenshots');

const PLACES = {
  marrakech: {
    slug: 'marrakech',
    ssotMarker: '천일야화',
    mooni: '붉은 성벽으로 둘러싸인 모로코 마라케시는 천년의 역사가 살아 숨 쉬는 곳입니다.',
    keys: ['마라케시', '모로코 마라케시', 'Marrakech'],
  },
  london: {
    slug: 'london',
    ssotMarker: '타워브리지',
    mooni: '런던은 강과 왕실, 박물관이 겹쳐 있는 유럽의 상징적인 수도로 여행자들이 사계절 찾습니다.',
    keys: ['런던', '영국 런던', 'London'],
  },
  prague: {
    slug: 'prague',
    ssotMarker: '동유럽 야경의 끝판왕',
    mooni: '프라하는 블타바 강과 구시가가 한눈에 들어오는 동유럽의 보석 같은 도시입니다.',
    keys: ['프라하', '체코 프라하', 'Prague'],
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

async function seedKoIntro(page, mooniSummary, keys) {
  await page.addInitScript(
    ({ summary, storageKeys }) => {
      const stamp = { savedAt: Date.now() };
      for (const key of storageKeys) {
        localStorage.setItem(
          `days_place_chat_intro:${encodeURIComponent(key)}`,
          JSON.stringify({ summary, ...stamp }),
        );
      }
    },
    {
      summary: mooniSummary,
      storageKeys: keys.map((k) => k),
    },
  );
}

function mockIntroRoute(page, mooniSummary) {
  return page.route(/\/rest\/v1\/place_chat_intro/i, async (route) => {
    if (route.request().method() !== 'GET') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    }
    const url = decodeURIComponent(route.request().url());
    const isEn = /@en/.test(url) || /destination_key=eq\.[^&]*@en/i.test(url);
    const accept = String(route.request().headers().accept || '');
    if (isEn) {
      if (accept.includes('application/vnd.pgrst.object')) {
        return route.fulfill({
          status: 200,
          contentType: 'application/vnd.pgrst.object+json',
          body: 'null',
        });
      }
      return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    }
    if (accept.includes('application/vnd.pgrst.object')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/vnd.pgrst.object+json',
        body: JSON.stringify({ summary: mooniSummary }),
      });
    }
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([{ destination_key: 'mock', summary: mooniSummary }]),
    });
  });
}

async function openPlaceGallery(page, slug, nameHint) {
  await page.goto(`/place/${slug}?lang=ko`, { waitUntil: 'domcontentloaded', timeout: 90_000 });
  await expect(
    page
      .getByRole('button', { name: new RegExp(nameHint, 'i') })
      .or(page.locator('[data-place-gallery-scroll]'))
      .first(),
  ).toBeVisible({ timeout: 60_000 });
  const galleryTab = page.getByRole('button', { name: /^(갤러리|Gallery)$/i });
  if ((await galleryTab.count()) > 0) {
    await galleryTab.first().click();
  }
}

async function overviewLocator(page, width) {
  if (width < 1024) {
    const mobile = page.locator('[data-place-gallery-mobile-overview]');
    await mobile.scrollIntoViewIfNeeded({ timeout: 90_000 });
    return mobile;
  }
  const desktop = page.locator('[data-place-overview-scroll]');
  await expect(desktop).toBeVisible({ timeout: 90_000 });
  return desktop;
}

async function assertMooniOverview(page, cfg, width) {
  const overview = await overviewLocator(page, width);
  await expect(overview).toContainText(cfg.mooni.slice(0, 24), { timeout: 45_000 });
  await expect(overview).not.toContainText(cfg.ssotMarker);
}

async function saveShot(page, name) {
  await page.screenshot({
    path: join(shotsDir, name),
    clip: { x: 0, y: 0, width: Math.min(1280, page.viewportSize()?.width ?? 390), height: 844 },
  });
}

for (const [id, cfg] of Object.entries(PLACES)) {
  test.describe(`MOONi summary priority — ${id}`, () => {
    test.beforeEach(async ({ page }) => {
      await blockLiveSupabase(page);
      await blockTourHydrate(page);
      await seedKoIntro(page, cfg.mooni, cfg.keys);
      await mockIntroRoute(page, cfg.mooni);
    });

    test(`390 — ${id}`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await openPlaceGallery(page, cfg.slug, cfg.keys[0]);
      await assertMooniOverview(page, cfg, 390);
      await saveShot(page, `${id}-390.png`);
    });

    test(`1280 — ${id}`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 900 });
      await openPlaceGallery(page, cfg.slug, cfg.keys[0]);
      await assertMooniOverview(page, cfg, 1280);
      await saveShot(page, `${id}-1280.png`);
    });
  });
}