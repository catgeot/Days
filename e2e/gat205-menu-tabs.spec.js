/**
 * GAT-205 — overview vs floating toolbar (0px overlap) · onepage header tabs 3개 통일
 */
import { test, expect } from '@playwright/test';

const CORE_TABS_KO = ['여행 스케치', '유튜브 영상', '리뷰'];
const CORE_TABS_EN = ['Travel sketches', 'YouTube videos', 'Reviews'];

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

async function expectNoToolbarTextOverlap(page) {
  const metrics = await overlapGapPx(page);
  expect(metrics.count).toBeGreaterThan(0);
  expect(metrics.gap).toBeGreaterThanOrEqual(-0.5);
}

async function openGallery(page, slug, lang = 'ko') {
  await page.goto(`/place/${slug}?lang=${lang}`, { waitUntil: 'domcontentloaded', timeout: 90_000 });
  await expect(page.locator('[data-place-gallery-scroll]').first()).toBeVisible({ timeout: 60_000 });
  await expect(page.locator('[data-place-gallery-mobile-overview]').first()).toBeVisible({
    timeout: 60_000,
  });
}

test.describe('GAT-205 menu · tabs', () => {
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
    const headerTabs = page.locator('[data-place-header-secondary-tabs]');
    for (const label of CORE_TABS_EN) {
      await expect(headerTab(page, label).first()).toBeVisible();
    }
  });
});