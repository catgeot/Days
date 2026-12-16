/**
 * GAT-205 — overview vs floating toolbar (0px overlap) · onepage header tabs 3개 통일
 */
import { test, expect } from '@playwright/test';

const CORE_TABS_KO = ['여행 스케치', '유튜브 영상', '리뷰'];
const CORE_TABS_EN = ['Travel sketches', 'YouTube videos', 'Reviews'];
const HOME_HINT_KEY = 'gateo.floatingToolbar.homeHintShown.v1';

async function seedHomeHintFresh(page) {
  await page.addInitScript((key) => {
    try {
      localStorage.removeItem(key);
    } catch {
      /* private mode */
    }
  }, HOME_HINT_KEY);
}

const PRAGUE_SSOT_MARKER = '동유럽 야경의 끝판왕';
const PRAGUE_MOONI_KO =
  '체코 프라하는 천년의 역사를 품은 도시로, 블타바 강과 구시가가 여행자를 맞이합니다.';

async function seedPragueMooniIntro(page) {
  const keys = ['프라하', '체코 프라하', 'Prague'];
  await page.route(/phdjnbfitvmrguqzverm/i, (route) => route.abort());
  await page.route(/\/functions\/v1\/tourapi-proxy/i, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ok: true, items: [] }),
    });
  });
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
    { summary: PRAGUE_MOONI_KO, storageKeys: keys },
  );
  await page.route(/\/rest\/v1\/place_chat_intro/i, async (route) => {
    if (route.request().method() !== 'GET') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    }
    const accept = String(route.request().headers().accept || '');
    if (accept.includes('application/vnd.pgrst.object')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/vnd.pgrst.object+json',
        body: JSON.stringify({ summary: PRAGUE_MOONI_KO }),
      });
    }
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([{ destination_key: 'mock-prague', summary: PRAGUE_MOONI_KO }]),
    });
  });
}

async function expectPragueMooniOverview(page, width) {
  const overview =
    width < 1024
      ? page.locator('[data-place-gallery-mobile-overview]')
      : page.locator('[data-place-overview-scroll]');
  await expect(overview).toBeVisible({ timeout: 60_000 });
  await expect(overview).toContainText('천년의 역사', { timeout: 45_000 });
  await expect(overview).not.toContainText(PRAGUE_SSOT_MARKER);
  if (width < 1024) {
    const minHeight = await page
      .locator('[data-place-gallery-overview-body-slot]')
      .evaluate((el) => window.getComputedStyle(el).minHeight);
    expect(minHeight === '0px' || minHeight === 'auto').toBe(true);
  }
}

async function expectHomeHintDoesNotOverlapChrome(page) {
  const hint = page.getByTestId('place-floating-toolbar-home-hint');
  await expect(hint).toBeVisible({ timeout: 15_000 });
  const result = await page.evaluate(() => {
    const hintEl = document.querySelector('[data-testid="place-floating-toolbar-home-hint"]');
    if (!hintEl) return { ok: false, reason: 'missing-hint' };
    const h = hintEl.getBoundingClientRect();
    const selectors = [
      '[data-place-chrome-hit] button',
      '[data-testid="place-header-bookmark"] button',
      '[data-testid="place-header-bookmark-desktop"] button',
      '[data-testid="place-header-chrome-actions"] button',
      '[data-testid="place-header-chrome-actions"] a',
      '[data-place-core-tabs-row] button',
      '[data-place-core-tabs-row] a',
      '[data-testid="place-floating-toolbar"]',
      '[data-place-gallery-overview-lead]',
      '[data-place-gallery-mobile-overview] p',
      '[data-place-overview-scroll] p',
      '[data-place-gallery-overview-skeleton]',
      '[data-testid="place-scenic-gateway"]',
    ];
    for (const sel of selectors) {
      for (const el of document.querySelectorAll(sel)) {
        const r = el.getBoundingClientRect();
        if (r.width < 1 || r.height < 1) continue;
        const overlap =
          h.left < r.right - 0.5 &&
          h.right > r.left + 0.5 &&
          h.top < r.bottom - 0.5 &&
          h.bottom > r.top + 0.5;
        if (overlap) return { ok: false, selector: sel };
      }
    }
    return { ok: true };
  });
  expect(result.ok).toBe(true);
}

function headerTab(page, label) {
  const scope = page.locator('[data-place-header-secondary-tabs]');
  return scope.getByRole('button', { name: label }).or(scope.getByRole('link', { name: label }));
}

async function overlapGapPx(page, proseSelector) {
  return page.evaluate((selector) => {
    const toolbar = document.querySelector('[data-testid="place-floating-toolbar"]');
    const nodes = selector
      ? [...document.querySelectorAll(selector)]
      : [...document.querySelectorAll('[data-place-gallery-mobile-overview] p, [data-place-overview-scroll] p')];
    const toolbarRect = toolbar?.getBoundingClientRect();
    if (!toolbarRect || nodes.length === 0) return { gap: -999, count: 0 };
    let minGap = Infinity;
    for (const el of nodes) {
      const rect = el.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) continue;
      if (rect.bottom < toolbarRect.top || rect.top > toolbarRect.bottom) continue;
      minGap = Math.min(minGap, toolbarRect.left - (rect.left + rect.width));
    }
    return { gap: minGap === Infinity ? 999 : minGap, count: nodes.length };
  }, proseSelector || '');
}

const GALLERY_PROSE_OVERLAP_SELECTOR =
  '[data-place-gallery-mobile-overview] p, [data-place-overview-scroll] p, [data-place-gallery-scroll] section[data-local-info] p, [data-place-gallery-scroll] [data-testid="place-local-info-empty"] p, [data-place-gallery-scroll] [data-place-crosslinks] p, [data-place-gallery-scroll] [data-place-scenic-gateway-blurb]';

async function expectNoToolbarTextOverlap(page, proseSelector = '') {
  const metrics = await overlapGapPx(page, proseSelector || undefined);
  expect(metrics.count).toBeGreaterThan(0);
  expect(metrics.gap).toBeGreaterThanOrEqual(-0.5);
}

async function tabToolbarGapPx(page) {
  return page.evaluate(() => {
    const toolbar = document.querySelector('[data-testid="place-floating-toolbar"]');
    const row = document.querySelector('[data-place-core-tabs-row]');
    if (!toolbar || !row) return { gap: -999, rows: 0 };
    const toolbarRect = toolbar.getBoundingClientRect();
    const pills = [...row.querySelectorAll('button, a')];
    let minGap = Infinity;
    for (const el of pills) {
      const rect = el.getBoundingClientRect();
      if (rect.width < 1) continue;
      const overlapsY = rect.bottom > toolbarRect.top + 1 && rect.top < toolbarRect.bottom - 1;
      if (!overlapsY) continue;
      minGap = Math.min(minGap, toolbarRect.left - rect.right);
    }
    const duplicateScrollChrome = document.querySelectorAll(
      '[data-place-video-scroll-chrome], [data-place-wiki-scroll-chrome], [data-place-reviews-scroll-chrome]',
    ).length;
    return {
      gap: minGap === Infinity ? 999 : minGap,
      rows: document.querySelectorAll('[data-place-core-tabs-row]').length,
      duplicateScrollChrome,
    };
  });
}

async function expectTabsClearToolbar(page) {
  const metrics = await tabToolbarGapPx(page);
  expect(metrics.gap).toBeGreaterThanOrEqual(-0.5);
}

async function expectOnlyOneTabRow(page) {
  const metrics = await tabToolbarGapPx(page);
  expect(metrics.rows).toBe(1);
  expect(metrics.duplicateScrollChrome).toBe(0);
  await expect(page.locator('[data-place-header-secondary-tabs]')).toHaveCount(1);
}

async function openGallery(page, slug, lang = 'ko') {
  await page.goto(`/place/${slug}?lang=${lang}`, { waitUntil: 'domcontentloaded', timeout: 90_000 });
  await expect(page.locator('[data-place-gallery-scroll]').first()).toBeVisible({ timeout: 60_000 });
  await expect(page.locator('[data-place-gallery-mobile-overview]').first()).toBeVisible({
    timeout: 60_000,
  });
}

test.describe('GAT-205 menu · tabs', () => {
  test('390 gongsanseong — scenic gateway visible without 더 보기 fold', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/place/gongsanseong?lang=ko', { waitUntil: 'domcontentloaded', timeout: 90_000 });
    await expect(page.locator('[data-place-gallery-scroll]').first()).toBeVisible({ timeout: 60_000 });
    await expect(page.getByTestId('place-more-fold')).toHaveCount(0);
    const scenic = page.locator('[data-place-gallery-scroll] [data-testid="place-scenic-gateway"]').first();
    await expect(scenic).toBeVisible({ timeout: 30_000 });
    await expect(scenic.getByText(/공산성/)).toBeVisible();
    await expect(scenic.getByText(/상세 해설/)).toBeVisible();
    const inView = await scenic.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      return rect.top >= 0 && rect.top < window.innerHeight && rect.height > 0;
    });
    expect(inView).toBe(true);
  });

  test('390 gyeongpo-beach — scenic gateway visible without 더 보기 fold', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/place/gyeongpo-beach?lang=ko', { waitUntil: 'domcontentloaded', timeout: 90_000 });
    await expect(page.locator('[data-place-gallery-scroll]').first()).toBeVisible({ timeout: 60_000 });
    await expect(page.getByTestId('place-more-fold')).toHaveCount(0);
    await expect(
      page.locator('[data-place-gallery-scroll] [data-testid="place-scenic-gateway"]').first(),
    ).toBeVisible({ timeout: 30_000 });
  });

  test('390 gyeongpo-beach — gallery body copy clears toolbar folded and expanded', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/place/gyeongpo-beach?lang=ko', { waitUntil: 'domcontentloaded', timeout: 90_000 });
    await expect(page.locator('[data-place-gallery-scroll]').first()).toBeVisible({ timeout: 60_000 });
    await expectNoToolbarTextOverlap(page, GALLERY_PROSE_OVERLAP_SELECTOR);

    await page.locator('[data-place-gallery-scroll]').evaluate((el) => {
      el.scrollTop += 100;
    });
    await expect(page.getByTestId('place-floating-more')).toBeVisible({ timeout: 10_000 });
    await expectNoToolbarTextOverlap(page, GALLERY_PROSE_OVERLAP_SELECTOR);

    await page.getByTestId('place-floating-more').click();
    await expect(page.getByTestId('place-floating-share')).toBeVisible({ timeout: 10_000 });
    await expectNoToolbarTextOverlap(page, GALLERY_PROSE_OVERLAP_SELECTOR);
  });

  test('390 chuncheon — overview lines clear toolbar folded and expanded', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openGallery(page, 'chuncheon', 'ko');
    await expect(page.locator('[data-overview-toolbar-inset="1"]')).toBeVisible();
    await expectNoToolbarTextOverlap(page);

    await page.locator('[data-place-gallery-scroll]').evaluate((el) => {
      el.scrollTop += 100;
    });
    await expect(page.getByTestId('place-floating-more')).toBeVisible({ timeout: 10_000 });
    await expectNoToolbarTextOverlap(page);

    await page.getByTestId('place-floating-more').click();
    await expect(page.getByTestId('place-floating-share')).toBeVisible({ timeout: 10_000 });
    await expectNoToolbarTextOverlap(page);
  });

  test('1280 prague — desktop overview clears toolbar', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/place/prague?lang=ko', { waitUntil: 'domcontentloaded', timeout: 90_000 });
    await expect(page.locator('[data-place-overview-scroll]').first()).toBeVisible({ timeout: 60_000 });
    await expect(page.getByTestId('place-floating-toolbar')).toBeVisible();
    const metrics = await overlapGapPx(page, '[data-place-overview-scroll] p');
    expect(metrics.gap).toBeGreaterThanOrEqual(-0.5);
  });

  test('onepage gallery — 3 header tabs, no 더 보기, names unified', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openGallery(page, 'prague', 'ko');
    await expect(page.getByTestId('place-more-fold')).toHaveCount(0);
    const headerTabs = page.locator('[data-place-header-secondary-tabs]');
    await expect(headerTabs).toBeVisible();
    for (const label of CORE_TABS_KO) {
      await expect(headerTab(page, label).first()).toBeVisible();
    }

    await headerTab(page, '여행 스케치').first().click();
    await expect(page.locator('[data-place-wiki-scroll-root]').first()).toBeVisible({ timeout: 30_000 });
    for (const label of CORE_TABS_KO) {
      await expect(headerTab(page, label).first()).toBeVisible();
    }

    await headerTab(page, '유튜브 영상').first().click();
    await expect(page.locator('[data-place-video-scroll-root]').first()).toBeVisible({ timeout: 30_000 });
    await expect(headerTab(page, '유튜브 영상').first()).toBeVisible();

    await headerTab(page, '리뷰').first().click();
    await expect(page.locator('[data-place-reviews-scroll-root]').first()).toBeVisible({ timeout: 30_000 });
    await expect(headerTab(page, '리뷰').first()).toBeVisible();
  });

  test('390 EN — tab labels match travel sketch / YouTube / Reviews', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openGallery(page, 'prague', 'en');
    for (const label of CORE_TABS_EN) {
      await expect(headerTab(page, label).first()).toBeVisible();
    }
    await expectTabsClearToolbar(page);
  });

  test('390 KO·EN — header tabs clear floating toolbar expanded and collapsed', async ({ page }) => {
    for (const lang of ['ko', 'en']) {
      await page.setViewportSize({ width: 390, height: 844 });
      await openGallery(page, 'chuncheon', lang);
      await expectTabsClearToolbar(page);
      await page.locator('[data-place-gallery-scroll]').evaluate((el) => {
        el.scrollTop += 120;
      });
      await expect(page.getByTestId('place-floating-more')).toBeVisible({ timeout: 10_000 });
      await expectTabsClearToolbar(page);
      await page.getByTestId('place-floating-more').click();
      await expectTabsClearToolbar(page);
    }
  });

  test('tab screens — single header tab row only', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openGallery(page, 'chuncheon', 'ko');
    await expectOnlyOneTabRow(page);
    await headerTab(page, '유튜브 영상').first().click();
    await expect(page.locator('[data-place-video-scroll-root]').first()).toBeVisible({ timeout: 30_000 });
    await expectOnlyOneTabRow(page);
    await expectTabsClearToolbar(page);
  });

  test('1280 — core tabs align under place title on the left', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/place/prague?lang=ko', { waitUntil: 'domcontentloaded', timeout: 90_000 });
    await expect(page.locator('[data-place-header-secondary-tabs]')).toBeVisible({ timeout: 60_000 });
    const layout = await page.evaluate(() => {
      const title = document.querySelector('[data-place-chrome-hit] button[class*="font-black"]');
      const tabRow = document.querySelector('[data-place-core-tabs-row]');
      const tabButtons = tabRow
        ? [...tabRow.querySelectorAll('button, a')].filter((el) => el.getBoundingClientRect().width > 0)
        : [];
      const actions = document.querySelector('[data-testid="place-header-chrome-actions"]');
      if (!title || !tabRow || tabButtons.length < 3 || !actions) return null;
      const titleBox = title.getBoundingClientRect();
      const tabRowBox = tabRow.getBoundingClientRect();
      const firstTab = tabButtons[0].getBoundingClientRect();
      const lastTab = tabButtons[tabButtons.length - 1].getBoundingClientRect();
      const actionsBox = actions.getBoundingClientRect();
      const actionsMidX = (actionsBox.left + actionsBox.right) / 2;
      return {
        firstTabLeft: firstTab.left,
        titleLeft: titleBox.left,
        tabsBelowTitle: tabRowBox.top >= titleBox.bottom - 4,
        tabsStartLeftOfActionCluster: firstTab.left < actionsMidX,
      };
    });
    expect(layout).toBeTruthy();
    expect(layout.firstTabLeft).toBeLessThanOrEqual(layout.titleLeft + 48);
    expect(layout.tabsBelowTitle).toBe(true);
    expect(layout.tabsStartLeftOfActionCluster).toBe(true);
  });

  test('390 — home hint bubble does not overlap header chrome, tabs, or overview lead', async ({
    page,
  }) => {
    await seedHomeHintFresh(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/place/gongsanseong?lang=ko', { waitUntil: 'domcontentloaded', timeout: 90_000 });
    await expect(page.locator('[data-place-gallery-scroll]').first()).toBeVisible({ timeout: 60_000 });
    await expect(page.locator('[data-place-gallery-overview-lead]').first()).toBeVisible({
      timeout: 60_000,
    });
    await expectHomeHintDoesNotOverlapChrome(page);
  });

  test('390 gyeongpo-beach — delayed Tour overview: skeleton, hint, scenic gateway do not overlap', async ({
    page,
  }) => {
    const delayedOverview =
      '경포해변은 강릉 동해안을 대표하는 백사장으로 넓은 해변과 소나무 숲이 어우러진 휴양지입니다.';
    const delayMs = 12_000;
    await seedHomeHintFresh(page);
    await page.addInitScript(
      ({ overview, waitMs }) => {
        globalThis.__GAT205_TEST_OVERVIEW__ = { delayMs: waitMs, text: overview };
      },
      { overview: delayedOverview, waitMs: delayMs },
    );

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/place/gyeongpo-beach?lang=ko', {
      waitUntil: 'domcontentloaded',
      timeout: 90_000,
    });
    await expect(page.getByTestId('place-gallery-overview-skeleton')).toBeVisible({
      timeout: 60_000,
    });
    await expect(page.locator('[data-place-gallery-overview-pending="1"]')).toBeVisible();
    await page.waitForTimeout(250);
    const scenicInGallery = page.locator(
      '[data-place-gallery-scroll] [data-place-gallery-mobile-overview] + [data-testid="place-scenic-gateway"]',
    );
    await expect(scenicInGallery).toBeVisible({ timeout: 60_000 });
    await expectHomeHintDoesNotOverlapChrome(page);

    const scenicTopLoading = await scenicInGallery.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return Math.round(r.top);
    });

    await expect(page.locator('[data-place-gallery-overview-lead]').first()).toBeVisible({
      timeout: 90_000,
    });
    await expect(page.getByTestId('place-gallery-overview-skeleton')).toHaveCount(0);

    const scenicTopLoaded = await scenicInGallery.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return Math.round(r.top);
    });
    const scenicShiftPx = Math.abs(scenicTopLoaded - scenicTopLoading);
    expect(scenicShiftPx).toBeLessThanOrEqual(8);
    await page.evaluate((shift) => {
      window.__gat205GyeongpoScenicShiftPx = shift;
    }, scenicShiftPx);
  });

  test('390 prague — SSOT base still hydrates to MOONi intro', async ({ page }) => {
    await seedPragueMooniIntro(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/place/prague?lang=ko', { waitUntil: 'domcontentloaded', timeout: 90_000 });
    await expect(page.locator('[data-place-gallery-scroll]').first()).toBeVisible({ timeout: 60_000 });
    await expect(page.getByTestId('place-gallery-overview-skeleton')).toHaveCount(0);
    await expectPragueMooniOverview(page, 390);
  });

  test('1280 prague — SSOT base still hydrates to MOONi intro', async ({ page }) => {
    await seedPragueMooniIntro(page);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/place/prague?lang=ko', { waitUntil: 'domcontentloaded', timeout: 90_000 });
    await expect(page.locator('[data-place-header-secondary-tabs]')).toBeVisible({ timeout: 60_000 });
    await expectPragueMooniOverview(page, 1280);
  });

  test('1280 — home hint bubble does not overlap header chrome, tabs, or overview lead', async ({
    page,
  }) => {
    await seedHomeHintFresh(page);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/place/prague?lang=ko', { waitUntil: 'domcontentloaded', timeout: 90_000 });
    await expect(page.locator('[data-place-header-secondary-tabs]')).toBeVisible({ timeout: 60_000 });
    await expect(
      page.locator('[data-place-overview-scroll] p, [data-place-gallery-overview-lead]').first(),
    ).toBeVisible({ timeout: 60_000 });
    await expectHomeHintDoesNotOverlapChrome(page);
  });
});