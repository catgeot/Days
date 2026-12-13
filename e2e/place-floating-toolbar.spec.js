import { test, expect } from '@playwright/test';
import { installExploreTourapiMock } from './explore-tourapi-mock.js';

const HOME_HINT_KEY = 'gateo.floatingToolbar.homeHintShown.v1';

test.beforeEach(async ({ context }) => {
  await installExploreTourapiMock(context);
});

const PARIS = '/place/paris?lang=ko';
const BUSAN = '/place/busan?lang=ko';

async function waitPlaceReady(page, title = /부산|파리/) {
  await expect(page.getByRole('button', { name: title }).first()).toBeVisible({ timeout: 60_000 });
}

async function seedGaCapture(page) {
  await page.addInitScript(() => {
    window.__gateoGaEvents = [];
  });
}

async function readFloatingToolbarGa(page) {
  return page.evaluate(() =>
    (window.__gateoGaEvents || []).filter((entry) => entry?.name === 'floating_toolbar_click'),
  );
}

async function openFirstGalleryLightbox(page) {
  const tile = page.locator('[data-place-gallery-scroll] img').first();
  await expect(tile).toBeVisible({ timeout: 60_000 });
  await tile.evaluate((img) => {
    const tileRoot = img.closest('.break-inside-avoid') || img;
    tileRoot.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
  });
  await expect(page.locator('[data-place-lightbox]')).toBeVisible({ timeout: 15_000 });
}

test.describe('@floating-toolbar-on', () => {
  test('390 — single toolbar under measured header', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(PARIS, { waitUntil: 'domcontentloaded' });
    await waitPlaceReady(page, /파리/);
    await expect(page.getByRole('toolbar')).toHaveCount(1);
    const toolbar = page.getByTestId('place-floating-toolbar');
    await expect(toolbar).toBeVisible();
    const box = await toolbar.boundingBox();
    expect(box).toBeTruthy();
    expect(box.x + box.width).toBeLessThanOrEqual(390);
    expect(box.x).toBeGreaterThanOrEqual(390 - box.width - 16);
    const chromeBottom = await page.evaluate(() => {
      const chrome = document.querySelector('[data-place-chrome-hit]');
      return chrome ? chrome.getBoundingClientRect().bottom : 0;
    });
    expect(box.y).toBeGreaterThanOrEqual(chromeBottom - 2);
  });

  test('1280 — toolbar row at header band, not collapsed', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(PARIS, { waitUntil: 'domcontentloaded' });
    await waitPlaceReady(page, /파리/);
    const toolbar = page.getByTestId('place-floating-toolbar');
    await expect(toolbar).toBeVisible();
    await expect(page.getByTestId('place-floating-share')).toBeVisible();
    await expect(page.getByTestId('place-floating-more')).toBeVisible();
    const box = await toolbar.boundingBox();
    expect(box.y).toBeGreaterThanOrEqual(28);
    expect(box.y).toBeLessThanOrEqual(48);
  });

  test('390 — gallery scroll collapses to more only without changing scrollTop', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(PARIS, { waitUntil: 'domcontentloaded' });
    await waitPlaceReady(page, /파리/);
    await expect(page.getByTestId('place-floating-share')).toBeVisible();
    const scrollBefore = await page.evaluate(() => {
      const el = document.querySelector('[data-place-gallery-scroll]');
      if (!el) return { top: 0, before: 0 };
      const before = el.scrollTop;
      el.scrollTop = before + 80;
      return { top: el.scrollTop, before };
    });
    expect(scrollBefore.top).toBe(scrollBefore.before + 80);
    await expect(page.getByTestId('place-floating-share')).toBeHidden({ timeout: 10_000 });
    await expect(page.getByTestId('place-floating-more')).toBeVisible();
    await page.getByTestId('place-floating-more').click();
    await expect(page.getByTestId('place-floating-share')).toBeVisible({ timeout: 10_000 });
  });

  test('390 — planner scroll collapses via data-planner-scroll-root', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(PARIS, { waitUntil: 'domcontentloaded' });
    await waitPlaceReady(page, /파리/);
    await page.getByRole('button', { name: /여행 플래너|Planner/i }).first().click();
    await expect(page).toHaveURL(/\/planner/, { timeout: 30_000 });
    await expect(page.getByTestId('place-floating-toolbar')).toHaveAttribute(
      'data-floating-page-type',
      'planner',
      { timeout: 30_000 },
    );
    await expect(page.getByTestId('place-floating-toolbar')).toHaveAttribute('data-floating-folded', 'true');
    const scrollRoot = page.locator('[data-planner-scroll-root]').first();
    await expect(scrollRoot).toBeAttached({ timeout: 60_000 });
    await scrollRoot.evaluate((el) => {
      const pad = document.createElement('div');
      pad.setAttribute('data-e2e-scroll-pad', '1');
      pad.style.height = '2400px';
      pad.style.width = '1px';
      pad.style.pointerEvents = 'none';
      el.appendChild(pad);
    });
    await scrollRoot.hover();
    await page.mouse.wheel(0, 120);
    await expect(page.getByTestId('place-floating-share')).toBeHidden({ timeout: 10_000 });
    await expect(page.getByTestId('place-floating-more')).toBeVisible();
  });

  test('locate shows distance bubble with mocked geolocation', async ({ page, context }) => {
    await context.grantPermissions(['geolocation']);
    await context.setGeolocation({ latitude: 37.5665, longitude: 126.978 });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(PARIS, { waitUntil: 'domcontentloaded' });
    await waitPlaceReady(page, /파리/);
    await page.getByTestId('place-floating-locate').click();
    const bubble = page.getByTestId('place-floating-toolbar-bubble');
    await expect(bubble).toBeVisible({ timeout: 15_000 });
    await expect(bubble).toContainText(/km|거리/i);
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
    test(`${viewport.label} — home tap navigates immediately (fresh localStorage)`, async ({ page }) => {
      await page.addInitScript((key) => {
        try {
          localStorage.removeItem(key);
        } catch {
          /* ignore */
        }
      }, HOME_HINT_KEY);
      await seedGaCapture(page);
      await page.setViewportSize(viewport);
      await page.goto(BUSAN, { waitUntil: 'domcontentloaded' });
      await waitPlaceReady(page, /부산/);
      await page.getByTestId('place-floating-home').click();
      await page.waitForURL((url) => new URL(url).pathname === '/', { timeout: 15_000 });
    });

    test(`${viewport.label} — home tap navigates immediately (hint already seen)`, async ({ page }) => {
      await page.addInitScript((key) => {
        try {
          localStorage.setItem(key, '1');
        } catch {
          /* ignore */
        }
      }, HOME_HINT_KEY);
      await page.setViewportSize(viewport);
      await page.goto(BUSAN, { waitUntil: 'domcontentloaded' });
      await waitPlaceReady(page, /부산/);
      await page.getByTestId('place-floating-home').click();
      await page.waitForURL((url) => new URL(url).pathname === '/', { timeout: 15_000 });
    });
  }

  test('390 — toolbar hidden when gallery lightbox is open', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(PARIS, { waitUntil: 'domcontentloaded' });
    await waitPlaceReady(page, /파리/);
    await expect(page.getByTestId('place-floating-toolbar')).toBeVisible();
    await openFirstGalleryLightbox(page);
    await expect(page.getByTestId('place-floating-toolbar')).toHaveCount(0, { timeout: 10_000 });
  });

  test('floating_toolbar_click — place gallery page_type', async ({ page, context }) => {
    await context.grantPermissions(['geolocation']);
    await context.setGeolocation({ latitude: 37.5665, longitude: 126.978 });
    await seedGaCapture(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(PARIS, { waitUntil: 'domcontentloaded' });
    await waitPlaceReady(page, /파리/);
    await page.getByTestId('place-floating-locate').click();
    await expect(page.getByTestId('place-floating-toolbar-bubble')).toBeVisible({ timeout: 15_000 });
    await page.getByTestId('place-floating-more').click();
    let events = await readFloatingToolbarGa(page);
    expect(events.some((e) => e.params?.button === 'locate' && e.params?.page_type === 'place')).toBe(true);
    expect(events.some((e) => e.params?.button === 'more' && e.params?.page_type === 'place')).toBe(true);
    await page.getByTestId('place-floating-logbook').click();
    events = await readFloatingToolbarGa(page);
    expect(events.some((e) => e.params?.button === 'logbook' && e.params?.page_type === 'place')).toBe(true);
  });

  test('390 — reviews tab enters folded (more only) after gallery was expanded', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(PARIS, { waitUntil: 'domcontentloaded' });
    await waitPlaceReady(page, /파리/);
    await expect(page.getByTestId('place-floating-share')).toBeVisible();
    await page.getByRole('button', { name: /리뷰|Review/i }).first().click();
    await expect(page).toHaveURL(/\/reviews/, { timeout: 30_000 });
    const toolbar = page.getByTestId('place-floating-toolbar');
    await expect(toolbar).toBeVisible();
    await expect(toolbar).toHaveAttribute('data-floating-folded', 'true');
    await expect(toolbar).toHaveAttribute('data-floating-dock', 'bottom');
    await expect(page.getByTestId('place-floating-share')).toBeHidden();
    await expect(page.getByTestId('place-floating-more')).toBeVisible();
    const overlap = await page.evaluate(() => {
      const more = document.querySelector('[data-testid="place-floating-more"]');
      const pill = document.querySelector('[data-place-reviews-scroll-chrome] a, [data-place-reviews-scroll-chrome] button');
      if (!more || !pill) return false;
      const a = more.getBoundingClientRect();
      const b = pill.getBoundingClientRect();
      return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
    });
    expect(overlap).toBe(false);
  });

  test('390 — reviews scroll collapses toolbar like gallery', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${PARIS.replace('paris', 'paris/reviews')}`, { waitUntil: 'domcontentloaded' });
    await waitPlaceReady(page, /파리/);
    await page.getByTestId('place-floating-more').click();
    await expect(page.getByTestId('place-floating-share')).toBeVisible({ timeout: 10_000 });
    const scrollRoot = page.locator('[data-place-reviews-scroll-root]');
    await scrollRoot.evaluate((el) => {
      el.scrollTop = 120;
    });
    await expect(page.getByTestId('place-floating-share')).toBeHidden({ timeout: 10_000 });
  });

  test('floating_toolbar_click — planner page_type', async ({ page }) => {
    await seedGaCapture(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(PARIS, { waitUntil: 'domcontentloaded' });
    await waitPlaceReady(page, /파리/);
    await page.getByRole('button', { name: /여행 플래너|Planner/i }).first().click();
    await expect(page).toHaveURL(/\/planner/, { timeout: 30_000 });
    await page.getByTestId('place-floating-more').click();
    await page.getByTestId('place-floating-home').click();
    const events = await readFloatingToolbarGa(page);
    expect(events.some((e) => e.params?.button === 'more' && e.params?.page_type === 'planner')).toBe(true);
    expect(events.some((e) => e.params?.button === 'home' && e.params?.page_type === 'planner')).toBe(true);
  });

  test('390 — gallery home restores expanded toolbar from reviews', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${PARIS.replace('paris', 'paris/reviews')}`, { waitUntil: 'domcontentloaded' });
    await waitPlaceReady(page, /파리/);
    await expect(page.getByTestId('place-floating-toolbar')).toHaveAttribute('data-floating-folded', 'true');
    await page.getByRole('link', { name: /사진 보기|View photos/i }).first().click();
    await expect(page).toHaveURL(/\/place\/paris(?:\?|$)/, { timeout: 30_000 });
    await expect(page.getByTestId('place-floating-share')).toBeVisible({ timeout: 10_000 });
  });
});