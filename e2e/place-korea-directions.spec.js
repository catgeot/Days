/**
 * Place gallery — Korea Naver/Kakao directions (mock, flag on).
 */
import { test, expect } from '@playwright/test';

test.use({ ignoreHTTPSErrors: true });

async function blockLiveSupabase(page) {
  await page.route(/phdjnbfitvmrguqzverm/i, (route) => route.abort());
}

async function blockTourOverviewHydrate(page) {
  await page.route(/\/functions\/v1\/tourapi-proxy/i, async (route) => {
    const body = JSON.stringify({ response: { body: { items: { item: [] } } } });
    return route.fulfill({ status: 200, contentType: 'application/json', body });
  });
}

async function expectDirectionsButtonInsideOverviewScroll(locator) {
  await locator.scrollIntoViewIfNeeded({ timeout: 90_000 });
  const visible = await locator.evaluate((link) => {
    const scroller =
      link.closest('[data-place-overview-scroll]') || link.closest('.overflow-y-auto');
    if (!link || !scroller) {
      return { ok: false, reason: 'missing-scroller-or-link' };
    }
    const pad = 1;
    const sr = scroller.getBoundingClientRect();
    const lr = link.getBoundingClientRect();
    return {
      ok: lr.top >= sr.top - pad && lr.bottom <= sr.bottom + pad,
      lrBottom: lr.bottom,
      srBottom: sr.bottom,
    };
  });
  expect(visible.ok, JSON.stringify(visible)).toBe(true);
}

async function revealMobileGalleryOverview(page) {
  const galleryTab = page.getByRole('button', { name: /^(갤러리|Gallery)$/i });
  if ((await galleryTab.count()) > 0) {
    await galleryTab.first().click();
  }
  const scroller = page.locator('[data-place-gallery-scroll]');
  await scroller.evaluate((el) => {
    el.scrollTop = 0;
  });
  const directionsStrip = page.locator('[data-place-gallery-mobile-directions]:visible');
  await expect(directionsStrip).toBeVisible({ timeout: 90_000 });
  await directionsStrip.scrollIntoViewIfNeeded({ timeout: 90_000 });
  return directionsStrip;
}

test.describe('place korea local directions @390 mock', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844, deviceScaleFactor: 2 });
    await blockLiveSupabase(page);
    await blockTourOverviewHydrate(page);
  });

  test('KR place shows naver and kakao destination links when flag on', async ({ page }) => {
    await page.goto('/place/saha-dadaepo-beach?place_directions=1', {
      waitUntil: 'domcontentloaded',
      timeout: 90_000,
    });
    const strip = await revealMobileGalleryOverview(page);
    const naver = strip.locator('[data-naver-map-directions]').first();
    const kakao = strip.locator('[data-kakao-map-directions]').first();
    await expect(naver).toBeVisible({ timeout: 60_000 });
    await expect(kakao).toBeVisible({ timeout: 30_000 });
    const naverHref = await naver.getAttribute('href');
    const kakaoHref = await kakao.getAttribute('href');
    expect(naverHref).toMatch(/map\.naver\.com\/p\/directions\/-\//);
    expect(naverHref).not.toMatch(/slat|slng|origin/i);
    expect(kakaoHref).toMatch(/map\.kakao\.com\/link\/to\//);
    expect(kakaoHref).toMatch(/35\.0\d+,128\.9\d+/);
    await expect(page.locator('[data-google-maps-directions]')).toHaveCount(1);
    await expect(page.locator('[data-naver-map-directions]')).toHaveCount(1);
    await expect(page.locator('[data-kakao-map-directions]')).toHaveCount(1);
    await expect(page.locator('[data-place-gallery-mobile-directions]')).toHaveCount(1);
    await expect(page.locator('[data-place-gallery-desktop-directions]')).toHaveCount(0);
    await expect(page.locator('[data-naver-map-directions]').first()).toBeVisible();
  });

  test('non-KR place shows no naver/kakao when flag on', async ({ page }) => {
    await page.goto('/place/khao-lak?place_directions=1', {
      waitUntil: 'domcontentloaded',
      timeout: 90_000,
    });
    const strip = await revealMobileGalleryOverview(page);
    const google = strip.locator('[data-google-maps-directions]').first();
    await expect(google).toBeVisible({ timeout: 60_000 });
    await expect(strip.locator('[data-naver-map-directions]')).toHaveCount(0);
    await expect(strip.locator('[data-kakao-map-directions]')).toHaveCount(0);
  });

  test('KR place hides supplemental links when flag off', async ({ page }) => {
    await page.goto('/place/saha-dadaepo-beach', {
      waitUntil: 'domcontentloaded',
      timeout: 90_000,
    });
    await expect(page.getByRole('button', { name: /다대포|Dadaepo/i }).first()).toBeVisible({
      timeout: 60_000,
    });
    await expect(page.locator('[data-naver-map-directions]')).toHaveCount(0);
    await expect(page.locator('[data-kakao-map-directions]')).toHaveCount(0);
    await expect(page.locator('[data-google-maps-directions]')).toHaveCount(0);
  });
});

async function expectDesktopKoreaDirectionsLayout(page) {
  const desktop = page.locator('[data-place-gallery-desktop-directions]');
  await expect(desktop).toBeVisible({ timeout: 90_000 });
  await expect(page.locator('[data-place-gallery-mobile-directions]')).toHaveCount(0);
  await expect(page.locator('[data-google-maps-directions]')).toHaveCount(1);
  await expect(page.locator('[data-naver-map-directions]')).toHaveCount(1);
  await expect(page.locator('[data-kakao-map-directions]')).toHaveCount(1);
  await expect(desktop.locator('[data-naver-map-directions]').first()).toBeVisible();
}

test.describe('place korea local directions @1280 mock', () => {
  test.beforeEach(async ({ page }) => {
    await blockLiveSupabase(page);
    await blockTourOverviewHydrate(page);
  });

  test('KR place — left overview only; kakao fully inside scroll box @1280x800', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/place/saha-dadaepo-beach?place_directions=1', {
      waitUntil: 'domcontentloaded',
      timeout: 90_000,
    });
    await expectDesktopKoreaDirectionsLayout(page);
    const kakao = page.locator('[data-place-gallery-desktop-directions] [data-kakao-map-directions]').first();
    await expectDirectionsButtonInsideOverviewScroll(kakao);
  });
});

test.describe('place korea local directions @1440 mock', () => {
  test.beforeEach(async ({ page }) => {
    await blockLiveSupabase(page);
    await blockTourOverviewHydrate(page);
  });

  test('KR palace — kakao fully inside overview scroll @1440x900', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/place/gyeongbokgung-palace?place_directions=1&lang=ko', {
      waitUntil: 'domcontentloaded',
      timeout: 90_000,
    });
    await expectDesktopKoreaDirectionsLayout(page);
    const kakao = page.locator('[data-place-gallery-desktop-directions] [data-kakao-map-directions]').first();
    await expectDirectionsButtonInsideOverviewScroll(kakao);
  });
});