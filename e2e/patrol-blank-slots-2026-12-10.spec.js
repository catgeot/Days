/**
 * Patrol 2026-12-10 — blank slot regressions (mocked data, local preview).
 *
 * PLAYWRIGHT_BASE_URL=http://127.0.0.1:4173 npx playwright test e2e/patrol-blank-slots-2026-12-10.spec.js --project=chromium
 */
import { test, expect } from './fixtures.js';

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

function isLocalPreviewBase(baseURL) {
  try {
    const host = new URL(String(baseURL || '').trim()).hostname;
    return host === '127.0.0.1' || host === 'localhost';
  } catch {
    return false;
  }
}

const SEOUL_MOCK = {
  ok: true,
  items: [
    {
      contentId: '990001',
      title: 'E2E 서울 포스터 없음',
      addr1: '서울특별시 중구',
      eventStartDate: '20261201',
      eventEndDate: '20261210',
    },
    {
      contentId: '990002',
      title: 'E2E 서울 정상 카드',
      addr1: '서울특별시 종로구',
      eventStartDate: '20261201',
      eventEndDate: '20261215',
      firstimage: '/e2e/seoul-thumb-ok.png',
    },
    {
      contentId: '990003',
      title: 'E2E 서울 캐시 치수만',
      addr1: '서울특별시 용산구',
      eventStartDate: '20261201',
      eventEndDate: '20261220',
      firstimage: '/e2e/seoul-thumb-stall.png',
    },
    {
      contentId: '990004',
      title: 'E2E 서울 두번째 열',
      addr1: '서울특별시 마포구',
      eventStartDate: '20261202',
      eventEndDate: '20261218',
      firstimage: '/e2e/seoul-thumb-2.png',
    },
  ],
};

async function installSeoulFestivalMocks(page) {
  await page.addInitScript(() => {
    sessionStorage.removeItem('gateo:korea-festivals:v2:rolling12:ko');
    localStorage.removeItem('gateo:korea-festivals:v2:rolling12:ko');
    try {
      sessionStorage.setItem('gateo:festival-hub-list-view:v1', 'grid');
    } catch {
      /* */
    }
  });

  await page.route('**/functions/v1/tourapi-proxy**', async (route) => {
    let action = '';
    try {
      action = String(route.request().postDataJSON()?.action || '');
    } catch {
      action = '';
    }
    if (action === 'festivalWindow') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(SEOUL_MOCK),
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ok: true, items: [] }),
    });
  });

  await page.route('**/e2e/seoul-thumb-ok.png', (route) =>
    route.fulfill({ status: 200, contentType: 'image/png', body: PNG }),
  );
  await page.route('**/e2e/seoul-thumb-2.png', (route) =>
    route.fulfill({ status: 200, contentType: 'image/png', body: PNG }),
  );
  await page.route('**/e2e/seoul-thumb-stall.png', async (route) => {
    await new Promise((r) => {
      setTimeout(r, 60_000);
    });
    await route.fulfill({ status: 200, contentType: 'image/png', body: PNG });
  });
}

async function assertKoreaCardsHaveTitleAndVisual(page) {
  const cards = page.locator('[data-festival-grid-card]');
  const count = await cards.count();
  expect(count).toBeGreaterThan(0);
  for (let i = 0; i < count; i += 1) {
    const card = cards.nth(i);
    await expect(card.locator('p').first()).not.toBeEmpty();
    const metrics = await card.evaluate((el) => {
      const frame = el.querySelector('[data-festival-grid-thumb-frame]');
      const fallback = el.querySelector('[data-festival-grid-thumb-fallback]');
      const loading = el.querySelector('[data-festival-grid-thumb-loading]');
      const img = el.querySelector('[data-festival-photo-loaded="true"]');
      return {
        hasFallback: Boolean(fallback),
        hasLoading: Boolean(loading),
        hasDecodedImg: Boolean(img),
      };
    });
    expect(
      metrics.hasFallback || metrics.hasLoading || metrics.hasDecodedImg,
      `card ${i} must show fallback, shimmer, or decoded image`,
    ).toBe(true);
  }
}

const SOKCHO_GALLERY = [{
  place_id: 'sokcho',
  gallery_urls: [
    { id: 'g1', width: 400, height: 520, urls: { regular: 'https://images.unsplash.com/sokcho-1', small: 'https://images.unsplash.com/sokcho-1?s' } },
    { id: 'g2', width: 400, height: 300, urls: { regular: 'https://images.unsplash.com/sokcho-2', small: 'https://images.unsplash.com/sokcho-2?s' } },
    { id: 'g3', width: 400, height: 600, urls: { regular: 'https://images.unsplash.com/sokcho-3', small: 'https://images.unsplash.com/sokcho-3?s' } },
    { id: 'g4', width: 400, height: 400, urls: { regular: 'https://images.unsplash.com/sokcho-4', small: 'https://images.unsplash.com/sokcho-4?s' } },
    { id: 'g5', width: 400, height: 520, urls: { regular: 'https://images.unsplash.com/sokcho-5', small: 'https://images.unsplash.com/sokcho-5?s' } },
    { id: 'g6', width: 400, height: 480, urls: { regular: 'https://images.unsplash.com/sokcho-6', small: 'https://images.unsplash.com/sokcho-6?s' } },
    { id: 'g7', width: 400, height: 360, urls: { regular: 'https://images.unsplash.com/sokcho-7', small: 'https://images.unsplash.com/sokcho-7?s' } },
    { id: 'g8', width: 400, height: 440, urls: { regular: 'https://images.unsplash.com/sokcho-8', small: 'https://images.unsplash.com/sokcho-8?s' } },
  ],
}];

async function installSokchoGalleryMocks(page) {
  await page.addInitScript(() => {
    try {
      for (const key of Object.keys(sessionStorage)) {
        if (key.startsWith('days_gallery_')) sessionStorage.removeItem(key);
      }
    } catch {
      /* */
    }
  });
  await page.route('https://images.unsplash.com/**', (route) =>
    route.fulfill({ status: 200, contentType: 'image/png', body: PNG }),
  );
  await page.route('**/rest/v1/place_stats**', async (route) => {
    if (route.request().method() !== 'GET') {
      await route.continue();
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(SOKCHO_GALLERY),
    });
  });
  await page.route('**/rest/v1/**', async (route) => {
    const url = route.request().url();
    if (url.includes('/rest/v1/place_reviews') || url.includes('/rest/v1/reports')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([]),
      });
      return;
    }
    await route.continue();
  });
}

async function waitForGalleryTilesDecoded(page) {
  await page.waitForFunction(() => {
    const scroller = document.querySelector('[data-place-gallery-scroll]');
    if (!scroller) return false;
    const rootRect = scroller.getBoundingClientRect();
    const imgs = [...scroller.querySelectorAll('img[alt^="place-img"]')];
    const visible = imgs.filter((img) => {
      const rect = img.getBoundingClientRect();
      return rect.bottom > rootRect.top && rect.top < rootRect.bottom && rect.width > 0;
    });
    return visible.length > 0 && visible.every((img) => img.complete && img.naturalWidth > 0);
  }, null, { timeout: 90_000 });
}

async function countVisibleEmptyGalleryTiles(page) {
  return page.evaluate(() => {
    const scroller = document.querySelector('[data-place-gallery-scroll]');
    if (!scroller) return { empty: -1, total: 0 };
    const rootRect = scroller.getBoundingClientRect();
    const imgs = [...scroller.querySelectorAll('img[alt^="place-img"]')];
    let empty = 0;
    let total = 0;
    for (const img of imgs) {
      const rect = img.getBoundingClientRect();
      if (rect.bottom <= rootRect.top || rect.top >= rootRect.bottom) continue;
      total += 1;
      const tile = img.closest('.break-inside-avoid');
      const skeleton = tile?.querySelector('[aria-hidden="true"].animate-pulse');
      const decoded = Boolean(img.complete && img.naturalWidth > 0);
      const visiblePaint = decoded && parseFloat(getComputedStyle(img).opacity || '1') > 0.5;
      if (!visiblePaint || skeleton) empty += 1;
    }
    return { empty, total };
  });
}

test.describe('patrol blank slots 2026-12-10', () => {
  test.use({ ignoreHTTPSErrors: true });

  test.beforeEach(({ baseURL }) => {
    test.skip(
      !isLocalPreviewBase(baseURL),
      'Requires vite preview on 127.0.0.1',
    );
  });

  for (const viewport of [
    { width: 390, height: 844, label: '390' },
    { width: 1280, height: 900, label: '1280' },
  ]) {
    test(`korea 서울 mock — missing image still shows fallback + title @${viewport.label}`, async ({ page }) => {
      await installSeoulFestivalMocks(page);
      await page.setViewportSize({ ...viewport, deviceScaleFactor: 1 });
      await page.goto('/korea/?area=1&city=all');
      await expect(page.locator('[data-festival-grid]')).toBeVisible({ timeout: 60_000 });
      await expect(page.locator('[data-festival-id="990001"]')).toBeVisible({ timeout: 60_000 });
      await page.waitForTimeout(800);
      await assertKoreaCardsHaveTitleAndVisual(page);
      const noImgCard = page.locator('[data-festival-id="990001"]');
      await expect(noImgCard.locator('[data-festival-grid-thumb-fallback]')).toBeVisible();
      await expect(noImgCard.getByText('E2E 서울 포스터 없음')).toBeVisible();
    });
  }

  test('place sokcho mock — no empty gallery placeholder in scrollport @1280', async ({ page }) => {
    await installSokchoGalleryMocks(page);
    await page.setViewportSize({ width: 1280, height: 900, deviceScaleFactor: 1 });
    await page.goto('/place/sokcho?lang=ko', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('[data-place-gallery-scroll]')).toBeVisible({ timeout: 90_000 });
    await expect(
      page.locator('[data-place-gallery-scroll] img[alt^="place-img"]').first(),
    ).toBeVisible({ timeout: 90_000 });
    await waitForGalleryTilesDecoded(page);
    const { empty, total } = await countVisibleEmptyGalleryTiles(page);
    expect(total).toBeGreaterThan(0);
    expect(empty).toBe(0);
  });

  test('place sokcho mock — no empty gallery placeholder in scrollport @390', async ({ page }) => {
    await installSokchoGalleryMocks(page);
    await page.setViewportSize({ width: 390, height: 844, deviceScaleFactor: 1 });
    await page.goto('/place/sokcho?lang=ko', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('[data-place-gallery-scroll]')).toBeVisible({ timeout: 90_000 });
    await waitForGalleryTilesDecoded(page);
    const { empty, total } = await countVisibleEmptyGalleryTiles(page);
    expect(total).toBeGreaterThan(0);
    expect(empty).toBe(0);
  });
});