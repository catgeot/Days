/**
 * 세로 지도 툴바 — 지구본 홈만 · 장소 카드는 통합 메뉴 상단 빠른 줄(공유·홈·EN).
 */
import fs from 'node:fs';
import path from 'node:path';
import { test, expect } from './fixtures.js';
import { installExploreTourapiMock } from './explore-tourapi-mock.js';
import { expectPlaceSitemapMenuTopRowLayout } from './helpers.js';

const MENU_TOP_ARTIFACTS = '/opt/cursor/artifacts/menu-top-row';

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
    const placeId = /place_id=eq\.([^&]+)/.exec(url)?.[1]?.replace(/"/g, '') || 'paris';
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([
        {
          place_id: placeId,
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
  await target.route(/images\.unsplash\.com|images\.pexels\.com/i, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'image/png',
      body: GALLERY_PNG,
    });
  });
}

const PLACE_PATH = '/place/okinawa?lang=ko';
const PLACE_TITLE = /오키나와|Okinawa/i;
const PLACE_SLUG = 'okinawa';

async function openPlaceSitemapMenu(page) {
  const trigger = page.locator('[data-testid="gateo-sitemap-menu-trigger"]:visible').first();
  await expect(trigger).toBeVisible({ timeout: 60_000 });
  await trigger.click();
  await expect(page.getByTestId('home-sitemap-menu')).toBeVisible({ timeout: 30_000 });
}

test.beforeEach(async ({ context }) => {
  await installExploreTourapiMock(context);
  await installPlaceGalleryMocks(context);
});

async function waitPlaceReady(page, title = /오키나와|부산|파리/i) {
  await expect(page.getByRole('button', { name: title }).first()).toBeVisible({ timeout: 90_000 });
  await expect(page.locator('[data-testid="gateo-sitemap-menu-trigger"]:visible').first()).toBeVisible({
    timeout: 30_000,
  });
}

test.describe('vertical menu placement', () => {
  test('globe home shows map toolbar; place card does not', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/?lang=ko', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('home-globe-map-toolbar')).toBeVisible({ timeout: 60_000 });

    await page.goto(PLACE_PATH, { waitUntil: 'domcontentloaded' });
    await waitPlaceReady(page, PLACE_TITLE);
    await expect(page.getByTestId('home-globe-map-toolbar')).toHaveCount(0);
    await expect(page.getByTestId('place-floating-toolbar')).toHaveCount(0);
  });

  test('place sitemap quick row — share invokes navigator.share', async ({ page }) => {
    await page.addInitScript(() => {
      window.__gateoShareCalls = [];
      if (navigator.share) {
        navigator.share = async (data) => {
          window.__gateoShareCalls.push(data);
        };
      } else {
        navigator.share = async (data) => {
          window.__gateoShareCalls.push(data);
        };
      }
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(PLACE_PATH, { waitUntil: 'domcontentloaded' });
    await waitPlaceReady(page, PLACE_TITLE);
    await openPlaceSitemapMenu(page);
    await expect(page.getByTestId('home-sitemap-menu-place-quick-row')).toBeVisible();
    await page.getByTestId('home-sitemap-menu-place-share').click();
    await expect
      .poll(async () => page.evaluate(() => window.__gateoShareCalls?.length ?? 0))
      .toBeGreaterThan(0);
    const calls = await page.evaluate(() => window.__gateoShareCalls);
    expect(String(calls[0]?.url || calls[0]?.title || '')).toMatch(/okinawa/i);
  });

  test('place sitemap EN toggle keeps same slug', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(PLACE_PATH, { waitUntil: 'domcontentloaded' });
    await waitPlaceReady(page, PLACE_TITLE);
    await openPlaceSitemapMenu(page);
    const localeBtn = page
      .getByTestId('home-sitemap-menu-place-locale')
      .getByRole('button');
    await expect(localeBtn).toBeVisible();
    await localeBtn.click();
    await expect(page).toHaveURL(new RegExp(`/place/${PLACE_SLUG}`), { timeout: 15_000 });
    await expect(page).toHaveURL(/lang=en/);
  });

  for (const viewport of [
    { width: 390, height: 844, label: '390' },
    { width: 1280, height: 900, label: '1280' },
  ]) {
    test(`${viewport.label} — place home via sitemap quick row`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto(PLACE_PATH, { waitUntil: 'domcontentloaded' });
      await waitPlaceReady(page, PLACE_TITLE);
      await openPlaceSitemapMenu(page);
      await page.getByTestId('home-sitemap-menu-place-home').click();
      await page.waitForURL((url) => new URL(url).pathname === '/', { timeout: 15_000 });
    });

    for (const lang of ['ko', 'en']) {
      test(`${viewport.label} ${lang} — top row buttons do not overlap (40px)`, async ({ page }) => {
        await page.setViewportSize(viewport);
        await page.goto(`/place/${PLACE_SLUG}?lang=${lang}`, { waitUntil: 'domcontentloaded' });
        await waitPlaceReady(page, PLACE_TITLE);
        await openPlaceSitemapMenu(page);
        await expect(page.getByTestId('home-sitemap-menu-top-row')).toBeVisible();
        await expectPlaceSitemapMenuTopRowLayout(page);
        if (viewport.label === '390' && lang === 'ko') {
          fs.mkdirSync(MENU_TOP_ARTIFACTS, { recursive: true });
          await page.screenshot({
            path: path.join(MENU_TOP_ARTIFACTS, `place-menu-open-${viewport.label}-ko.png`),
            clip: { x: 0, y: 0, width: viewport.width, height: Math.min(viewport.height, 420) },
          });
        }
      });
    }
  }
});