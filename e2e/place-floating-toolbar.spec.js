import { test, expect } from './fixtures.js';
import { installExploreTourapiMock } from './explore-tourapi-mock.js';

const GALLERY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAIAAAD8GO2jAAAAKklEQVR42mPQqDhBU8QwasGoBaMWjFowasGoBaMWjFowasGoBaMWDBULAIuXoExJIezsAAAAAElFTkSuQmCC',
  'base64',
);

function galleryPhotoMock(n) {
  return {
    id: `e2e-paris-${n}`,
    source: 'pexels',
    width: 1200,
    height: 800,
    alt: 'paris cityscape landmark',
    alt_description: 'paris cityscape landmark',
    description: 'paris cityscape landmark',
    urls: {
      regular: `https://images.unsplash.com/photo-e2e-paris-${n}?w=800`,
      small: `https://images.unsplash.com/photo-e2e-paris-${n}?w=400`,
      full: `https://images.unsplash.com/photo-e2e-paris-${n}?w=1200`,
    },
    user: { name: 'E2E', links: { html: 'https://unsplash.com/@e2e' } },
    links: { html: `https://unsplash.com/photos/e2e-paris-${n}` },
  };
}

function unsplashGalleryResults() {
  return [1, 2, 3, 4, 5, 6, 7, 8].map((n) => galleryPhotoMock(n));
}

async function installPlaceGalleryMocks(target) {
  await target.route('**/rest/v1/place_stats**', async (route) => {
    if (route.request().method() !== 'GET') {
      await route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
      return;
    }
    const url = route.request().url();
    if (!/gallery_urls/.test(url)) {
      await route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([
        {
          place_id: 'paris',
          gallery_urls: unsplashGalleryResults(),
        },
      ]),
    });
  });
  await target.route('https://api.unsplash.com/**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ results: unsplashGalleryResults() }),
    });
  });
  await target.route('https://api.pexels.com/**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ photos: [] }),
    });
  });
  await target.route('**/functions/v1/pexels-proxy**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, images: unsplashGalleryResults() }),
    });
  });
  await target.route(/images\.unsplash\.com|images\.pexels\.com/i, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'image/png',
      body: GALLERY_PNG,
    });
  });
}

test.beforeEach(async ({ context }) => {
  await installExploreTourapiMock(context);
  await installPlaceGalleryMocks(context);
});

const PARIS = '/place/paris?lang=ko';
const BUSAN = '/place/busan?lang=ko';

async function waitPlaceReady(page, title = /부산|파리|Paris/i) {
  await expect(page.locator('[data-testid="gateo-sitemap-menu-trigger"]:visible').first()).toBeVisible({
    timeout: 120_000,
  });
  await expect(page.getByRole('button', { name: title }).first()).toBeVisible({ timeout: 30_000 });
}

async function openPlaceSitemapQuickRow(page) {
  const trigger = page.locator('[data-testid="gateo-sitemap-menu-trigger"]:visible').first();
  await expect(trigger).toBeVisible({ timeout: 30_000 });
  await trigger.click();
  await expect(page.getByTestId('home-sitemap-menu')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId('home-sitemap-menu-place-quick-row')).toBeVisible();
}

async function assertNoPlaceFloatingToolbar(page) {
  await expect(page.getByTestId('place-floating-toolbar')).toHaveCount(0);
  await expect(page.getByTestId('place-floating-share')).toHaveCount(0);
  await expect(page.getByTestId('place-floating-more')).toHaveCount(0);
}

test.describe('@floating-toolbar-on', () => {
  test('390 — place card has no floating vertical toolbar', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(PARIS, { waitUntil: 'domcontentloaded' });
    await waitPlaceReady(page, /파리/);
    await assertNoPlaceFloatingToolbar(page);
  });

  test('1280 — place card has no floating vertical toolbar', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(PARIS, { waitUntil: 'domcontentloaded' });
    await waitPlaceReady(page, /파리/);
    await assertNoPlaceFloatingToolbar(page);
  });

  test('header globe home button absent', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(PARIS, { waitUntil: 'domcontentloaded' });
    await waitPlaceReady(page, /파리/);
    await expect(page.getByRole('button', { name: '홈으로 이동' })).toHaveCount(0);
  });

  for (const viewport of [
    { width: 390, height: 844, label: '390' },
    { width: 1280, height: 900, label: '1280' },
  ]) {
    test(`${viewport.label} — home via sitemap quick row`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto(BUSAN, { waitUntil: 'domcontentloaded' });
      await waitPlaceReady(page, /부산/);
      await openPlaceSitemapQuickRow(page);
      await page.getByTestId('home-sitemap-menu-place-home').click();
      await page.waitForURL((url) => new URL(url).pathname === '/', { timeout: 15_000 });
    });
  }

  test('390 — gallery lightbox does not show floating toolbar', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(PARIS, { waitUntil: 'domcontentloaded' });
    await waitPlaceReady(page, /파리/);
    await assertNoPlaceFloatingToolbar(page);
    const scroll = page.locator('[data-place-gallery-scroll]').first();
    await expect(scroll).toBeVisible({ timeout: 60_000 });
    await expect.poll(async () => scroll.locator('[data-place-gallery-photo-grid]').count()).toBeGreaterThan(0);
    const tile = scroll.locator('[data-place-gallery-photo-grid] img[alt^="place-img"]').first();
    await expect(tile).toBeVisible({ timeout: 60_000 });
    await tile.evaluate((img) => {
      const tileRoot = img.closest('.break-inside-avoid') || img;
      tileRoot.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    });
    await expect(page.locator('[data-place-lightbox]')).toBeVisible({ timeout: 15_000 });
    await assertNoPlaceFloatingToolbar(page);
  });

  test('390 — reviews tab has no floating toolbar', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(PARIS, { waitUntil: 'domcontentloaded' });
    await waitPlaceReady(page, /파리/);
    await page
      .locator('[data-place-gallery-scroll]')
      .getByRole('link', { name: /리뷰|Reviews?/i })
      .click();
    await expect(page).toHaveURL(/\/reviews/, { timeout: 30_000 });
    await assertNoPlaceFloatingToolbar(page);
    await openPlaceSitemapQuickRow(page);
    await expect(page.getByTestId('home-sitemap-menu-place-share')).toBeVisible();
  });

  test('390 — planner tab has no floating toolbar', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(PARIS, { waitUntil: 'domcontentloaded' });
    await waitPlaceReady(page, /파리/);
    await page.getByRole('button', { name: /여행 플래너|Planner/i }).first().click();
    await expect(page).toHaveURL(/\/planner/, { timeout: 30_000 });
    await assertNoPlaceFloatingToolbar(page);
  });

  test('390 — EN in sitemap quick row keeps slug', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(PARIS, { waitUntil: 'domcontentloaded' });
    await waitPlaceReady(page, /파리/);
    await openPlaceSitemapQuickRow(page);
    await page
      .getByTestId('home-sitemap-menu-place-locale')
      .getByRole('button')
      .click();
    await expect(page).toHaveURL(/\/place\/paris/, { timeout: 15_000 });
    await expect(page).toHaveURL(/lang=en/);
  });

  test('1280 fez reviews — no floating toolbar overlap with header', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/place/fez/reviews?lang=ko', { waitUntil: 'domcontentloaded' });
    await waitPlaceReady(page, /페즈|Fez/i);
    await assertNoPlaceFloatingToolbar(page);
    await openPlaceSitemapQuickRow(page);
    await expect(page.getByTestId('home-sitemap-menu-place-share')).toBeVisible();
  });
});