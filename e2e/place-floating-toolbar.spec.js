import { test, expect } from '@playwright/test';
import { installExploreTourapiMock } from './explore-tourapi-mock.js';

const HOME_HINT_KEY = 'gateo.floatingToolbar.homeHintShown.v1';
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

async function openFloatingToolbarMenu(page) {
  const more = page.getByTestId('place-floating-more');
  if (await more.isVisible().catch(() => false)) {
    await more.click();
  }
  await expect(page.getByTestId('place-floating-share')).toBeVisible({ timeout: 10_000 });
}

async function openFirstGalleryLightbox(page) {
  const scroll = page.locator('[data-place-gallery-scroll]').first();
  await expect(scroll).toBeVisible({ timeout: 60_000 });
  await expect.poll(async () => scroll.locator('[data-place-gallery-photo-grid]').count()).toBeGreaterThan(0);
  const tile = scroll.locator('[data-place-gallery-photo-grid] img[alt^="place-img"]').first();
  await expect(tile).toBeVisible({ timeout: 60_000 });
  await expect
    .poll(async () =>
      tile.evaluate((img) => (img.complete && img.naturalWidth > 10 ? img.naturalWidth : 0)),
    )
    .toBeGreaterThan(10);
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
    await expect(toolbar).toHaveAttribute('data-floating-dock', 'overview');
    await expect
      .poll(async () =>
        page.evaluate(() => {
          const toolbar = document.querySelector('[data-testid="place-floating-toolbar"]');
          const tabs = document.querySelector('[data-place-core-tabs-row]');
          let inSlot = false;
          if (toolbar) {
            for (const slot of document.querySelectorAll('[data-place-overview-menu-slot]')) {
              const rect = slot.getBoundingClientRect();
              if (rect.width >= 40 && rect.height >= 40 && slot.contains(toolbar)) {
                inSlot = true;
                break;
              }
            }
          }
          return {
            inSlot,
            inTabs: Boolean(tabs && toolbar && tabs.contains(toolbar)),
          };
        }),
      )
      .toEqual({ inSlot: true, inTabs: false });
    const box = await toolbar.boundingBox();
    expect(box).toBeTruthy();
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
  });

  test('1280 — vertical menu inside the overview block, not collapsed', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(PARIS, { waitUntil: 'domcontentloaded' });
    await waitPlaceReady(page, /파리/);
    const toolbar = page.getByTestId('place-floating-toolbar');
    await expect(toolbar).toBeVisible();
    await expect(toolbar).toHaveAttribute('data-floating-dock', 'overview');
    await expect(toolbar).toHaveAttribute('data-floating-folded', 'false');
    await expect(page.getByTestId('place-floating-more')).toHaveCount(0);
    await expect(page.getByTestId('place-floating-share')).toBeVisible();
    await expect(page.getByTestId('place-floating-locale')).toBeVisible();
    const inSlot = await page.evaluate(() => {
      const slot = document.querySelector('[data-place-overview-prose-block] [data-place-overview-menu-slot]');
      const toolbarEl = document.querySelector('[data-testid="place-floating-toolbar"]');
      return Boolean(slot && toolbarEl && slot.contains(toolbarEl));
    });
    expect(inSlot).toBe(true);
  });

  test('390 — gallery scroll collapses to more only without changing scrollTop', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(PARIS, { waitUntil: 'domcontentloaded' });
    await waitPlaceReady(page, /파리/);
    await expect(page.getByTestId('place-floating-share')).toBeVisible();
    await expect(page.getByTestId('place-floating-more')).toHaveCount(0);
    const scrollBefore = await page.evaluate(() => {
      const el = document.querySelector('[data-place-gallery-scroll]');
      if (!el) return { top: 0, before: 0 };
      const before = el.scrollTop;
      el.scrollTop = before + 80;
      return { top: el.scrollTop, before };
    });
    expect(scrollBefore.top).toBe(scrollBefore.before + 80);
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
    await openFloatingToolbarMenu(page);
    await page.getByTestId('place-floating-locate').click();
    const bubble = page.getByTestId('place-floating-toolbar-bubble');
    await expect(bubble).toBeVisible({ timeout: 15_000 });
    await expect(bubble).toContainText(/km|거리/i);
    await expect(bubble).toHaveAttribute('data-floating-bubble-kind', 'distance');
    const box = await bubble.boundingBox();
    expect(box?.x ?? 0).toBeGreaterThanOrEqual(8);
    const whiteSpace = await bubble.evaluate((el) => getComputedStyle(el).whiteSpace);
    expect(whiteSpace).toBe('nowrap');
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
      await openFloatingToolbarMenu(page);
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
      await openFloatingToolbarMenu(page);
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
    await openFloatingToolbarMenu(page);
    await page.getByTestId('place-floating-locate').click();
    await expect(page.getByTestId('place-floating-toolbar-bubble')).toBeVisible({ timeout: 15_000 });
    await page.evaluate(() => {
      const el = document.querySelector('[data-place-gallery-scroll]');
      if (!el) return;
      el.scrollTop = 120;
      el.dispatchEvent(new Event('scroll', { bubbles: true }));
    });
    await expect(page.getByTestId('place-floating-more')).toBeVisible({ timeout: 10_000 });
    await page.getByTestId('place-floating-more').click();
    let events = await readFloatingToolbarGa(page);
    expect(events.some((e) => e.params?.button === 'locate' && e.params?.page_type === 'place')).toBe(true);
    expect(events.some((e) => e.params?.button === 'more' && e.params?.page_type === 'place')).toBe(true);
    await page.getByTestId('place-floating-logbook').click();
    events = await readFloatingToolbarGa(page);
    expect(events.some((e) => e.params?.button === 'logbook' && e.params?.page_type === 'place')).toBe(true);
  });

  test('390 — reviews tab enters expanded at top (no bottom dock)', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(PARIS, { waitUntil: 'domcontentloaded' });
    await waitPlaceReady(page, /파리/);
    await expect(page.getByTestId('place-floating-share')).toBeVisible();
    await expect(page.getByTestId('place-floating-toolbar')).toHaveAttribute('data-floating-dock', 'overview');
    await page
      .locator('[data-place-gallery-scroll]')
      .getByRole('link', { name: /리뷰|Reviews?/i })
      .click();
    await expect(page).toHaveURL(/\/reviews/, { timeout: 30_000 });
    const toolbar = page.getByTestId('place-floating-toolbar');
    await expect(toolbar).toBeVisible();
    await expect(toolbar).toHaveAttribute('data-floating-folded', 'false');
    await expect(toolbar).toHaveAttribute('data-floating-dock', 'top');
    await openFloatingToolbarMenu(page);
    await expect(page.getByTestId('place-floating-share')).toBeVisible();
    await expect(page.getByTestId('place-floating-locale')).toBeVisible();
    const overlap = await page.evaluate(() => {
      const buttons = [
        'place-floating-share',
        'place-floating-logbook',
        'place-floating-locate',
        'place-floating-home',
        'place-floating-locale',
      ]
        .map((id) => document.querySelector(`[data-testid="${id}"]`))
        .filter(Boolean);
      const targets = [
        ...document.querySelectorAll('[data-place-reviews-scroll-chrome] a, [data-place-reviews-scroll-chrome] button'),
        ...document.querySelectorAll(
          '[data-place-reviews-scroll-root] .border-b.border-gray-100 p.text-\\[10px\\].text-gray-500',
        ),
      ];
      const intersect = (a, b) => {
        const left = Math.max(a.left, b.left);
        const top = Math.max(a.top, b.top);
        const right = Math.min(a.right, b.right);
        const bottom = Math.min(a.bottom, b.bottom);
        if (right <= left || bottom <= top) return 0;
        return (right - left) * (bottom - top);
      };
      let max = 0;
      for (const btn of buttons) {
        const ar = btn.getBoundingClientRect();
        for (const t of targets) {
          max = Math.max(max, intersect(ar, t.getBoundingClientRect()));
        }
      }
      return max;
    });
    expect(overlap).toBe(0);
  });

  test('390 — reviews scroll collapses toolbar like gallery', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${PARIS.replace('paris', 'paris/reviews')}`, { waitUntil: 'domcontentloaded' });
    await waitPlaceReady(page, /파리/);
    await openFloatingToolbarMenu(page);
    const scrollRoot = page.locator('[data-place-reviews-scroll-root]');
    await scrollRoot.evaluate((el) => {
      let pad = el.querySelector('[data-e2e-scroll-pad]');
      if (!pad) {
        pad = document.createElement('div');
        pad.setAttribute('data-e2e-scroll-pad', '1');
        pad.style.height = '2400px';
        pad.style.width = '1px';
        pad.style.pointerEvents = 'none';
        el.appendChild(pad);
      }
      el.scrollTop = 120;
    });
    await expect(page.getByTestId('place-floating-toolbar-menu')).toHaveCount(0);
    await expect(page.getByTestId('place-floating-more')).toBeVisible();
  });

  test('floating_toolbar_click — planner page_type', async ({ page }) => {
    await seedGaCapture(page);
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
    await expect(page.locator('[data-planner-scroll-root]').first()).toBeAttached({ timeout: 60_000 });
    const toolbar = page.getByTestId('place-floating-toolbar');
    await expect(toolbar).toHaveAttribute('data-floating-folded', /^(true|false)$/);
    if ((await toolbar.getAttribute('data-floating-folded')) === 'true') {
      const more = page.getByTestId('place-floating-more');
      await expect(more).toBeVisible({ timeout: 10_000 });
      await more.click();
    }
    const home = page.getByTestId('place-floating-home');
    await expect(home).toBeAttached();
    await expect(home).toBeVisible({ timeout: 10_000 });
    await Promise.all([
      page.waitForFunction(
        () => {
          const events = (window.__gateoGaEvents || []).filter((entry) => entry?.name === 'floating_toolbar_click');
          const moreOk = events.some((e) => e.params?.button === 'more' && e.params?.page_type === 'planner');
          const homeOk = events.some((e) => e.params?.button === 'home' && e.params?.page_type === 'planner');
          return moreOk && homeOk;
        },
        null,
        { timeout: 15_000 },
      ),
      home.click(),
    ]);
    const events = await readFloatingToolbarGa(page);
    expect(events.some((e) => e.params?.button === 'more' && e.params?.page_type === 'planner')).toBe(true);
    expect(events.some((e) => e.params?.button === 'home' && e.params?.page_type === 'planner')).toBe(true);
  });

  test('390 — expanded locale FAB (no …), collapsed red … only', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(PARIS, { waitUntil: 'domcontentloaded' });
    await waitPlaceReady(page, /파리/);
    await expect(page.getByTestId('place-floating-toolbar')).toHaveAttribute('data-floating-folded', 'false');
    await expect(page.getByTestId('place-floating-more')).toHaveCount(0);
    await expect(page.getByTestId('place-floating-locale')).toBeVisible();
    await openFloatingToolbarMenu(page);
    const localeBtn = page.locator('[data-testid="place-surface-locale-toggle"]:visible button').first();
    await expect(localeBtn).toBeVisible();
    await expect(localeBtn).toHaveText(/EN|영문/i);
    const shareBg = await page.getByTestId('place-floating-share').evaluate((el) => getComputedStyle(el).backgroundColor);
    const localeBg = await localeBtn.evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(localeBg).toBe(shareBg);
    await localeBtn.click();
    await expect(page).toHaveURL(/\?lang=en/, { timeout: 15_000 });
    await expect(localeBtn).toHaveText(/한|KO/i);
    await localeBtn.click();
    await expect(page).not.toHaveURL(/\?lang=en/, { timeout: 15_000 });
    await expect(localeBtn).toHaveText(/EN|영문/i);

    await page.evaluate(() => {
      const el = document.querySelector('[data-place-gallery-scroll]');
      if (!el) return;
      let pad = el.querySelector('[data-e2e-scroll-pad]');
      if (!pad) {
        pad = document.createElement('div');
        pad.setAttribute('data-e2e-scroll-pad', '1');
        pad.style.height = '2400px';
        pad.style.width = '1px';
        pad.style.pointerEvents = 'none';
        el.appendChild(pad);
      }
      el.scrollTop = 120;
      el.dispatchEvent(new Event('scroll', { bubbles: true }));
    });
    await expect(page.getByTestId('place-floating-toolbar-menu')).toHaveCount(0);
    await expect(page.getByTestId('place-floating-more')).toBeVisible();
    const moreCollapsedBg = await page
      .getByTestId('place-floating-more')
      .evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(moreCollapsedBg).toBe('rgb(229, 57, 53)');
  });

  test('1280 fez reviews — desktop header text does not overlap floating toolbar', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/place/fez/reviews?lang=ko', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('place-floating-toolbar')).toBeVisible({ timeout: 60_000 });
    await page.locator('[data-place-reviews-desktop-header]').waitFor({ timeout: 60_000 });
    await openFloatingToolbarMenu(page);
    const overlap = await page.evaluate(() => {
      const intersect = (a, b) => {
        const left = Math.max(a.left, b.left);
        const top = Math.max(a.top, b.top);
        const right = Math.min(a.right, b.right);
        const bottom = Math.min(a.bottom, b.bottom);
        if (right <= left || bottom <= top) return 0;
        return (right - left) * (bottom - top);
      };
      const buttons = [
        'place-floating-share',
        'place-floating-locate',
        'place-floating-home',
        'place-floating-locale',
      ]
        .map((id) => document.querySelector(`[data-testid="${id}"]`))
        .filter(Boolean);
      const targets = [
        ...document.querySelectorAll('[data-place-reviews-desktop-header] h3'),
        ...document.querySelectorAll('[data-place-reviews-desktop-header] p'),
        ...document.querySelectorAll('[data-place-reviews-desktop-header] [data-place-reviews-stats-summary]'),
        ...document.querySelectorAll('[data-place-reviews-desktop-header] [data-place-reviews-stats-summary] *'),
      ];
      let max = 0;
      for (const btn of buttons) {
        const ar = btn.getBoundingClientRect();
        for (const t of targets) {
          max = Math.max(max, intersect(ar, t.getBoundingClientRect()));
        }
      }
      return max;
    });
    expect(overlap).toBe(0);
    await expect(page.getByTestId('place-floating-share')).toBeVisible({ timeout: 10_000 });
    const shareBg = await page.getByTestId('place-floating-share').evaluate((el) => getComputedStyle(el).backgroundColor);
    const localeBg = await page
      .getByTestId('place-floating-locale')
      .evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(localeBg).toBe(shareBg);
  });

  test('390 — reviews tab toolbar top stable at 0ms · 300ms · 1500ms', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(PARIS, { waitUntil: 'domcontentloaded' });
    await waitPlaceReady(page, /파리/);
    const tops = await page.evaluate(async () => {
      const nav = document.querySelector('[data-place-gallery-scroll] a[href*="/reviews"]');
      if (nav instanceof HTMLElement) nav.click();
      const readTop = () => {
        const el = document.querySelector('[data-testid="place-floating-toolbar"]');
        return el ? Math.round(el.getBoundingClientRect().top * 10) / 10 : null;
      };
      const waitForReviews = () =>
        new Promise((resolve) => {
          const started = Date.now();
          const tick = () => {
            if (window.location.pathname.includes('/reviews') && readTop() != null) {
              resolve();
              return;
            }
            if (Date.now() - started > 60_000) {
              resolve();
              return;
            }
            requestAnimationFrame(tick);
          };
          tick();
        });
      await waitForReviews();
      const samples = [readTop()];
      await new Promise((r) => setTimeout(r, 300));
      samples.push(readTop());
      await new Promise((r) => setTimeout(r, 1200));
      samples.push(readTop());
      return samples;
    });
    expect(tops[0]).not.toBeNull();
    expect(tops[1]).toBe(tops[0]);
    expect(tops[2]).toBe(tops[0]);
  });

  test('390 — gallery home restores expanded toolbar from reviews', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${PARIS.replace('paris', 'paris/reviews')}`, { waitUntil: 'domcontentloaded' });
    await waitPlaceReady(page, /파리/);
    await expect(page.getByTestId('place-floating-toolbar')).toHaveAttribute('data-floating-folded', 'false');
    await expect(page.getByTestId('place-floating-toolbar')).toHaveAttribute('data-floating-dock', 'top');
    await openFloatingToolbarMenu(page);
    const scrollRoot = page.locator('[data-place-reviews-scroll-root]');
    await scrollRoot.evaluate((el) => {
      let pad = el.querySelector('[data-e2e-scroll-pad]');
      if (!pad) {
        pad = document.createElement('div');
        pad.setAttribute('data-e2e-scroll-pad', '1');
        pad.style.height = '2400px';
        pad.style.width = '1px';
        pad.style.pointerEvents = 'none';
        el.appendChild(pad);
      }
      el.scrollTop = 120;
    });
    await expect(page.getByTestId('place-floating-toolbar-menu')).toHaveCount(0);
    const reviewsRoot = page.locator('[data-place-reviews-scroll-root]');
    await reviewsRoot
      .getByRole('link', { name: /^리뷰$|^Reviews$/i })
      .or(reviewsRoot.getByRole('button', { name: /^리뷰$|^Reviews$/i }))
      .first()
      .click();
    await expect(page).toHaveURL(/\/place\/paris(?:\?|$)/, { timeout: 30_000 });
    await openFloatingToolbarMenu(page);
    await expect(page.getByTestId('place-floating-share')).toBeVisible({ timeout: 10_000 });
  });
});