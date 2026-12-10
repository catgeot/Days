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

const SEOUL_MOCK_BASE_ITEMS = [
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
];

function buildSeoulScrollBottomMock() {
  const items = [...SEOUL_MOCK_BASE_ITEMS];
  for (let flatIndex = items.length; flatIndex < 24; flatIndex += 1) {
    const n = flatIndex + 1;
    const id = String(990000 + n);
    items.push({
      contentId: id,
      title: `E2E 서울 스크롤 카드 ${n}`,
      addr1: '서울특별시 강남구',
      eventStartDate: '20261201',
      eventEndDate: '20261228',
      firstimage: n % 2 === 0 ? '/e2e/seoul-thumb-ok.png' : '/e2e/seoul-thumb-2.png',
    });
  }
  items[20] = {
    ...items[20],
    contentId: '990021',
    title: 'E2E 한강페스티벌 stall',
    firstimage: '/e2e/seoul-thumb-stall.png',
  };
  items[23] = {
    ...items[23],
    contentId: '990024',
    title: 'E2E 2026 과학영재교육 페스티벌 stall',
    firstimage: '/e2e/seoul-thumb-stall.png',
  };
  return { ok: true, items };
}

const SEOUL_MOCK = { ok: true, items: SEOUL_MOCK_BASE_ITEMS };

async function installSeoulFestivalMocks(page, { scrollBottom = false } = {}) {
  const payload = scrollBottom ? buildSeoulScrollBottomMock() : SEOUL_MOCK;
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
        body: JSON.stringify(payload),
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

async function installSeoulHangForeverMocks(page) {
  const payload = buildSeoulScrollBottomMock();
  payload.items[22] = {
    ...payload.items[22],
    contentId: '990023',
    title: 'E2E 서울 hang-forever 포스터',
    firstimage: '/e2e/seoul-thumb-hang-forever.png',
  };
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
        body: JSON.stringify(payload),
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
  await page.route('**/e2e/seoul-thumb-hang-forever.png', () => {});
}

async function assertKoreaOnScreenCardsMeetTarget(page) {
  await page.waitForFunction(() => {
    const root = document.querySelector('[data-festival-list-scroll]');
    const grid = document.querySelector('[data-festival-grid]');
    if (!root || !grid) return false;
    const rootRect = root.getBoundingClientRect();
    const cards = [...grid.querySelectorAll('[data-festival-grid-card]')];
    const visible = cards.filter((card) => {
      const rect = card.getBoundingClientRect();
      return rect.bottom > rootRect.top && rect.top < rootRect.bottom && rect.width > 0;
    });
    if (!visible.length) return false;
    return visible.every((card) => {
      if (card.querySelector('[data-festival-grid-thumb-loading]')) return false;
      const title = card.querySelector('p');
      if (!title || !String(title.textContent || '').trim()) return false;
      const photo = card.querySelector('[data-festival-photo]');
      const decoded =
        photo?.getAttribute('data-festival-photo-loaded') === 'true' &&
        photo.naturalWidth > 0;
      const fallback = card.querySelector('[data-festival-grid-thumb-fallback]');
      const noImage = !photo;
      return decoded || (noImage && Boolean(fallback)) || Boolean(fallback);
    });
  }, null, { timeout: 3_000 });
}

const CHAIN_FALLBACK_TILE = {
  id: 'g-chain-fallback',
  width: 400,
  height: 400,
  urls: {
    small: 'https://patrol.gateo.test/chain-404.jpg',
    regular: 'https://patrol.gateo.test/chain-ok.jpg',
  },
};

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
    { id: 'g-fail-404', width: 400, height: 400, urls: { regular: 'https://images.unsplash.com/sokcho-fail-404', small: 'https://images.unsplash.com/sokcho-fail-404?s' } },
    { id: 'g-fail-stall', width: 400, height: 520, urls: { regular: 'https://images.unsplash.com/sokcho-fail-stall', small: 'https://images.unsplash.com/sokcho-fail-stall?s' } },
    { id: 'g-hang-forever', width: 400, height: 520, urls: { regular: 'https://images.unsplash.com/sokcho-hang-forever', small: 'https://images.unsplash.com/sokcho-hang-forever?s' } },
    {
      id: 'g-vk-1691326',
      width: 400,
      height: 520,
      urls: {
        regular: 'https://tong.visitkorea.or.kr/cms2/website/26/1691326.jpg',
        small: 'https://tong.visitkorea.or.kr/cms2/website/26/1691326.jpg',
      },
    },
    {
      id: 'g-vk-1691327',
      width: 400,
      height: 480,
      urls: {
        regular: 'https://tong.visitkorea.or.kr/cms2/website/27/1691327.jpg',
        small: 'https://tong.visitkorea.or.kr/cms2/website/27/1691327.jpg',
      },
    },
    {
      id: 'g-vk-1691328',
      width: 400,
      height: 440,
      urls: {
        regular: 'https://tong.visitkorea.or.kr/cms2/website/28/1691328.jpg',
        small: 'https://tong.visitkorea.or.kr/cms2/website/28/1691328.jpg',
      },
    },
    CHAIN_FALLBACK_TILE,
  ],
}];

async function installSokchoGalleryMocks(
  page,
  { hangForever = false, visitKoreaSlow = false, patrolGalleryUrls = null } = {},
) {
  await page.route('**/api.unsplash.com/**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ results: [], total: 0, total_pages: 0 }),
    });
  });
  await page.route('**/api.pexels.com/**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ photos: [], page: 1, per_page: 30, total_results: 0 }),
    });
  });
  await page.route('**/rest/v1/rpc/gallery_active_exclusion_keys**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([]),
    });
  });
  const patrolUrls = patrolGalleryUrls ?? SOKCHO_GALLERY[0].gallery_urls;
  await page.addInitScript((galleryUrls) => {
    try {
      sessionStorage.clear();
      sessionStorage.setItem('gateo_qa', '1');
      if (Array.isArray(galleryUrls) && galleryUrls.length) {
        sessionStorage.setItem(
          'gateo_patrol_sokcho_gallery',
          JSON.stringify(galleryUrls),
        );
      }
    } catch {
      /* */
    }
  }, patrolUrls);
  await page.route('**/*', async (route) => {
    if (route.request().resourceType() === 'image') {
      const url = route.request().url();
      if (visitKoreaSlow && /\/cms2\/website\/\d+\/\d+\./i.test(url)) {
        await new Promise((resolve) => {
          setTimeout(resolve, 8_000);
        });
        await route.fulfill({ status: 200, contentType: 'image/png', body: PNG });
        return;
      }
      if (url.includes('patrol.gateo.test/chain-404')) {
        await route.fulfill({ status: 404, contentType: 'text/html', body: '<html>404</html>' });
        return;
      }
      if (url.includes('patrol.gateo.test/chain-ok')) {
        await route.fulfill({ status: 200, contentType: 'image/png', body: PNG });
        return;
      }
      if (url.includes('sokcho-fail-404')) {
        await route.fulfill({ status: 404, contentType: 'text/plain', body: 'missing' });
        return;
      }
      if (url.includes('sokcho-fail-stall')) {
        await route.fulfill({ status: 200, contentType: 'image/png', body: PNG });
        return;
      }
      if (url.includes('sokcho-hang-forever')) {
        if (hangForever) {
          await route.abort('failed');
          return;
        }
        await route.fulfill({ status: 200, contentType: 'image/png', body: PNG });
        return;
      }
      await route.fulfill({ status: 200, contentType: 'image/png', body: PNG });
      return;
    }
    await route.continue();
  });
  await page.route('**/functions/v1/tourapi-proxy**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ok: true, images: [] }),
    });
  });
  await page.route('**/rest/v1/**', async (route) => {
    const url = route.request().url();
    if (
      route.request().method() === 'GET'
      && url.includes('/rest/v1/place_stats')
    ) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(SOKCHO_GALLERY),
      });
      return;
    }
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
  // Registered last so it wins over the broad rest/v1 handler (Playwright LIFO).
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
}

async function scrollFestivalListToBottom(page) {
  const scroller = page.locator('[data-festival-list-scroll]');
  await scroller.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  await page.waitForTimeout(150);
  await scroller.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
}

async function assertFestivalListNoBlankCards(page) {
  await page.waitForFunction(() => {
    const root = document.querySelector('[data-festival-list-scroll]');
    const grid = document.querySelector('[data-festival-grid]');
    if (!root || !grid) return false;
    const rootRect = root.getBoundingClientRect();
    const cards = [...grid.querySelectorAll('[data-festival-grid-card]')];
    const visible = cards.filter((card) => {
      const rect = card.getBoundingClientRect();
      return rect.bottom > rootRect.top && rect.top < rootRect.bottom && rect.width > 0;
    });
    if (!visible.length) return false;
    return visible.every((card) => {
      if (card.querySelector('[data-festival-grid-thumb-loading]')) return false;
      const title = card.querySelector('p');
      if (!title || !String(title.textContent || '').trim()) return false;
      const photo = card.querySelector('[data-festival-photo]');
      const decoded =
        photo?.getAttribute('data-festival-photo-loaded') === 'true' &&
        photo.naturalWidth > 0;
      const fallback = card.querySelector('[data-festival-grid-thumb-fallback]');
      const pending = card.querySelector('[data-festival-photo-pending]');
      if (pending) return false;
      return decoded || Boolean(fallback);
    });
  }, null, { timeout: 2_000 });
}

async function scrollGalleryToBottom(page) {
  const scroller = page.locator('[data-place-gallery-scroll]');
  await scroller.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  await page.waitForTimeout(150);
  await scroller.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
}

async function assertGalleryNoEmptyTilesAboveRefresh(page) {
  await page.waitForFunction(() => {
    const tileIsEmpty = (tile) => {
      const rect = tile.getBoundingClientRect();
      if (rect.height < 8 || rect.width < 8) return false;
      if (tile.querySelector('.animate-pulse')) return true;
      if (tile.getAttribute('data-gallery-tile-loaded') === 'false') return true;
      const img = tile.querySelector('img[alt^="place-img"]');
      if (!img) return true;
      const decoded = img.complete && img.naturalWidth > 0;
      const opacity = parseFloat(getComputedStyle(img).opacity || '1');
      return !(decoded && opacity > 0.5);
    };
    const grid = document.querySelector('[data-place-gallery-photo-grid]');
    if (!grid) return false;
    const refresh = [...grid.querySelectorAll('button')].find((btn) =>
      /더 많은 사진/.test(btn.textContent || ''),
    );
    const tiles = [...grid.querySelectorAll('[data-place-gallery-grid-tile]')];
    const paintedTiles = tiles.filter((tile) => {
      const rect = tile.getBoundingClientRect();
      return rect.height >= 8 && rect.width >= 8;
    });
    if (paintedTiles.some((tile) => tileIsEmpty(tile))) return false;
    if (refresh) {
      const refreshRect = refresh.getBoundingClientRect();
      const aboveRefresh = paintedTiles.filter((tile) => {
        const rect = tile.getBoundingClientRect();
        return rect.bottom <= refreshRect.top + 2 && rect.height >= 8;
      });
      if (aboveRefresh.some((tile) => tileIsEmpty(tile))) return false;
    }
    return true;
  }, null, { timeout: 2_000 });
}

async function assertGalleryOnScreenTilesDecoded(page) {
  await page.waitForFunction(() => {
    const scroller = document.querySelector('[data-place-gallery-scroll]');
    if (!scroller) return false;
    const rootRect = scroller.getBoundingClientRect();
    const imgs = [...scroller.querySelectorAll('img[alt^="place-img"]')];
    const visible = imgs.filter((img) => {
      const rect = img.getBoundingClientRect();
      return rect.bottom > rootRect.top && rect.top < rootRect.bottom && rect.width > 0;
    });
    if (!visible.length) return false;
    return visible.every((img) => {
      const decoded = img.complete && img.naturalWidth > 0;
      const opacity = parseFloat(getComputedStyle(img).opacity || '1');
      return decoded && opacity > 0.5;
    });
  }, null, { timeout: 3_000 });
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
      await assertKoreaOnScreenCardsMeetTarget(page);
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
    await assertGalleryOnScreenTilesDecoded(page);
  });

  test('place sokcho mock — no empty gallery placeholder in scrollport @390', async ({ page }) => {
    await installSokchoGalleryMocks(page);
    await page.setViewportSize({ width: 390, height: 844, deviceScaleFactor: 1 });
    await page.goto('/place/sokcho?lang=ko', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('[data-place-gallery-scroll]')).toBeVisible({ timeout: 90_000 });
    await assertGalleryOnScreenTilesDecoded(page);
  });

  for (const viewport of [
    { width: 390, height: 844, label: '390' },
    { width: 1280, height: 900, label: '1280' },
  ]) {
    test(`place sokcho mock — bottom scroll +6s no empty tiles (incl. fail image) @${viewport.label}`, async ({
      page,
    }) => {
      await installSokchoGalleryMocks(page);
      await page.setViewportSize({ ...viewport, deviceScaleFactor: 1 });
      await page.goto('/place/sokcho?lang=ko', { waitUntil: 'domcontentloaded' });
      await expect(page.locator('[data-place-gallery-scroll]')).toBeVisible({ timeout: 90_000 });
      await expect(
        page.locator('[data-place-gallery-scroll] img[alt^="place-img"]').first(),
      ).toBeVisible({ timeout: 90_000 });
      await scrollGalleryToBottom(page);
      await page.waitForTimeout(6_000);
      await assertGalleryNoEmptyTilesAboveRefresh(page);
      await page.waitForTimeout(2_000);
      await assertGalleryNoEmptyTilesAboveRefresh(page);
    });
  }

  for (const viewport of [
    { width: 390, height: 844, label: '390' },
    { width: 1280, height: 900, label: '1280' },
  ]) {
    test(`place sokcho mock — slow VisitKorea cms2 (8s) drop or decode +6s/+8s @${viewport.label}`, async ({
      page,
    }) => {
      test.setTimeout(120_000);
      await installSokchoGalleryMocks(page, { visitKoreaSlow: true });
      await page.setViewportSize({ ...viewport, deviceScaleFactor: 1 });
      await page.goto('/place/sokcho?lang=ko', { waitUntil: 'domcontentloaded' });
      await expect(page.locator('[data-place-gallery-scroll]')).toBeVisible({ timeout: 90_000 });
      await expect(
        page.locator('[data-place-gallery-scroll] img[alt^="place-img"]').first(),
      ).toBeVisible({ timeout: 90_000 });
      await scrollGalleryToBottom(page);
      await page.waitForTimeout(6_000);
      await assertGalleryNoEmptyTilesAboveRefresh(page);
      await page.waitForTimeout(2_000);
      await assertGalleryNoEmptyTilesAboveRefresh(page);
    });

  }

  for (const viewport of [
    { width: 390, height: 844, label: '390' },
    { width: 1280, height: 900, label: '1280' },
  ]) {
    test(`korea 서울 mock — bottom scroll +6s no blank cards @${viewport.label}`, async ({ page }) => {
      await installSeoulFestivalMocks(page, { scrollBottom: true });
      await page.setViewportSize({ ...viewport, deviceScaleFactor: 1 });
      await page.goto('/korea/?area=1&city=all');
      await expect(page.locator('[data-festival-grid]')).toBeVisible({ timeout: 60_000 });
      await scrollFestivalListToBottom(page);
      await page.waitForTimeout(6_000);
      await assertFestivalListNoBlankCards(page);
    });
  }

  for (const viewport of [
    { width: 390, height: 844, label: '390' },
    { width: 1280, height: 900, label: '1280' },
  ]) {
    test(`place sokcho mock — gallery 404 then fallback src shows image @${viewport.label}`, async ({
      page,
    }) => {
      test.setTimeout(90_000);
      await installSokchoGalleryMocks(page, {
        patrolGalleryUrls: [CHAIN_FALLBACK_TILE],
      });
      await page.setViewportSize({ ...viewport, deviceScaleFactor: 1 });
      await page.goto('/place/sokcho?lang=ko', { waitUntil: 'domcontentloaded' });
      await expect(page.locator('[data-place-gallery-scroll]')).toBeVisible({ timeout: 90_000 });
      await expect(
        page.locator('[data-place-gallery-scroll] img[alt="place-img-0"]'),
      ).toHaveAttribute('src', /chain-404/, { timeout: 30_000 });
      const chainTile = page.locator(
        '[data-place-gallery-scroll] img[src*="patrol.gateo.test/chain"]',
      );
      await expect(chainTile.first()).toHaveAttribute('src', /chain-ok/, {
        timeout: 45_000,
      });
      await page.waitForFunction(() => {
        const img = document.querySelector(
          '[data-place-gallery-scroll] img[src*="patrol.gateo.test/chain-ok"]',
        );
        return Boolean(img && img.complete && img.naturalWidth > 0);
      }, null, { timeout: 15_000 });
    });

    test(`place sokcho mock — hang-forever image mount deadline @${viewport.label}`, async ({ page }) => {
      test.setTimeout(90_000);
      await installSokchoGalleryMocks(page, { hangForever: true });
      await page.setViewportSize({ ...viewport, deviceScaleFactor: 1 });
      await page.goto('/place/sokcho?lang=ko', { waitUntil: 'domcontentloaded' });
      await expect(page.locator('[data-place-gallery-scroll]')).toBeVisible({ timeout: 90_000 });
      await expect(
        page.locator('[data-place-gallery-scroll] img[alt^="place-img"]').first(),
      ).toBeVisible({ timeout: 90_000 });
      await scrollGalleryToBottom(page);
      await page.waitForTimeout(6_000);
      await assertGalleryNoEmptyTilesAboveRefresh(page);
      await page.waitForTimeout(2_000);
      await assertGalleryNoEmptyTilesAboveRefresh(page);
    });

    test(`korea 서울 mock — hang-forever thumb mount deadline @${viewport.label}`, async ({ page }) => {
      await installSeoulHangForeverMocks(page);
      await page.setViewportSize({ ...viewport, deviceScaleFactor: 1 });
      await page.goto('/korea/?area=1&city=all');
      await expect(page.locator('[data-festival-grid]')).toBeVisible({ timeout: 60_000 });
      await scrollFestivalListToBottom(page);
      await page.waitForTimeout(6_000);
      await assertFestivalListNoBlankCards(page);
    });
  }
});