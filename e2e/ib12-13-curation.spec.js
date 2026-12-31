import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { test, expect } from './fixtures.js';
import { buildGeminiProxyMockBody } from './gemini-proxy-mock-response.js';
import {
  OWNER_ID,
  seedAuthSession,
  installLogbookReportRoutes,
} from './fixtures/logbook-owner-edit-mocks.js';
import { createLoggedInSavedTripsMock } from './mooni-festival-logged-in-routes.js';

const OUT_DIR = '/cursor/stores/bot/briefs/2026-12-30-ib12-13-curation/result';

const MOCK_CURATION_PAYLOAD = JSON.stringify({
  location: '이젠 드 카이',
  locationEn: 'Iezen di Kaai, Netherlands',
  title: 'E2E 큐레이션 목',
  description: 'Playwright 목 응답으로 생성된 추천입니다.',
  bestSeason: '5월–9월',
  lat: 52.9591,
  lng: 5.7585,
});

function widthTag(page) {
  return String(page.viewportSize()?.width ?? 390);
}

async function screenshotState(page, name) {
  const width = page.viewportSize()?.width ?? 390;
  const height = page.viewportSize()?.height ?? 844;
  await page.screenshot({
    path: join(OUT_DIR, `${width}-${name}.png`),
    clip: { x: 0, y: 0, width, height: Math.min(height, 720) },
  });
}

async function openResetTasteSurvey(page) {
  await page.getByTestId('curation-taste-detail').click();
  const modal = page.getByTestId('curation-taste-survey-modal');
  await expect(modal).toBeVisible({ timeout: 15_000 });
  await expect(modal.getByRole('heading', { name: /취향을 다시 맞춰 볼까요/ })).toBeVisible();
  return modal;
}

async function confirmCurationFromSurvey(page) {
  await page.getByTestId('curation-taste-survey-confirm').click();
  await expect(page.getByTestId('curation-taste-survey-modal')).toBeHidden({ timeout: 60_000 });
  await expect(page.getByRole('heading', { name: /E2E 큐레이션 목/ })).toBeVisible({ timeout: 60_000 });
}

async function assertResetSurveyFadeDoesNotCoverActionsOnOpen(page) {
  const fade = page.getByTestId('curation-taste-survey-scroll-fade');
  await expect(fade).toHaveAttribute('data-scroll-hint-visible', 'false');

  const confirm = page.getByTestId('curation-taste-survey-confirm');
  const dismiss = page.getByTestId('curation-taste-survey-dismiss');
  await expect(confirm).toBeVisible();
  await expect(dismiss).toBeVisible();

  const overlap = await page.evaluate(() => {
    const fadeEl = document.querySelector('[data-testid="curation-taste-survey-scroll-fade"]');
    const confirmEl = document.querySelector('[data-testid="curation-taste-survey-confirm"]');
    if (!(fadeEl instanceof HTMLElement) || !(confirmEl instanceof HTMLElement)) return true;
    const fadeStyle = getComputedStyle(fadeEl);
    if (fadeStyle.opacity === '0' || fadeStyle.visibility === 'hidden') return false;
    const f = fadeEl.getBoundingClientRect();
    const c = confirmEl.getBoundingClientRect();
    const intersects =
      f.left < c.right && f.right > c.left && f.top < c.bottom && f.bottom > c.top;
    return intersects;
  });
  expect(overlap).toBe(false);
}

async function assertResetSurveyScrollHintAndActions(page) {
  const fade = page.getByTestId('curation-taste-survey-scroll-fade');
  const scroll = page.getByTestId('curation-taste-survey-scroll');
  await expect(fade).toHaveAttribute('data-scroll-hint-visible', 'true');
  await scroll.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  await expect
    .poll(async () => fade.getAttribute('data-scroll-hint-visible'), { timeout: 10_000 })
    .toBe('false');

  const dismiss = page.getByTestId('curation-taste-survey-dismiss');
  await dismiss.scrollIntoViewIfNeeded();
  await dismiss.click();
  await expect(page.getByTestId('curation-taste-survey-modal')).toBeHidden({ timeout: 10_000 });

  await openResetTasteSurvey(page);
  await page.getByTestId('curation-taste-survey-scroll').locator('button').first().click();
  await scroll.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  const confirm = page.getByTestId('curation-taste-survey-confirm');
  await confirm.scrollIntoViewIfNeeded();
  await expect(confirm).toBeEnabled();
  await confirm.click();
  await expect(page.getByTestId('curation-taste-survey-modal')).toBeHidden({ timeout: 60_000 });
}

async function installNetworkMocks(page, stats = { curationCalls: 0 }) {
  await page.route(/\/functions\/v1\/gemini-proxy/i, async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    stats.curationCalls += 1;
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(buildGeminiProxyMockBody(MOCK_CURATION_PAYLOAD)),
    });
  });
  await page.route('**/rest/v1/place_stats**', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }),
  );
  await page.route('**/rest/v1/place_reviews**', (route) => {
    if (route.request().method() !== 'GET') {
      return route.fulfill({ status: 405, contentType: 'application/json', body: '{}' });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  return stats;
}

function shortcutColumn(page) {
  const width = page.viewportSize()?.width ?? 390;
  const testId = width <= 600 ? 'home-mobile-shortcut-column' : 'home-desktop-shortcut-column';
  return page.locator(`[data-testid="${testId}"]:visible`);
}

async function expandSitemapMenu(page) {
  await page.goto('/?lang=ko', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.mapboxgl-canvas, canvas').first()).toBeVisible({ timeout: 120_000 });
  const column = shortcutColumn(page);
  await column
    .getByRole('button', { name: /바로가기 메뉴 펼치기|Expand quick links/i })
    .click();
  await expect(column.getByTestId('home-sitemap-menu')).toBeVisible({ timeout: 30_000 });
  await column.getByTestId('home-sitemap-group-toggle-record').click();
  return column;
}

function historySeedEntries(count) {
  return Array.from({ length: count }, (_, i) => ({
    location: `목적지-${i + 1}`,
    locationEn: `Destination ${i + 1}`,
    title: `제목 ${i + 1}`,
    description: '시드 데이터',
    savedAt: Date.now() - i * 1000,
  }));
}

test.beforeAll(async () => {
  await mkdir(OUT_DIR, { recursive: true });
});

test.describe('IB-12/13 curation @mocked', () => {
  test('390 logged in first visit — taste tap keeps main scroll at top', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'webkit-ib12-13-390', '390 mobile only');
    await installNetworkMocks(page);
    await seedAuthSession(page, OWNER_ID);
    await installLogbookReportRoutes(page, OWNER_ID);
    await page.route('**/rest/v1/saved_trips**', (route) => {
      if (route.request().method() !== 'GET') {
        return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
      }
      return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    });
    await page.addInitScript(() => {
      localStorage.removeItem('gateo_curation_data');
      localStorage.removeItem('gateo_curation_history');
      localStorage.removeItem('gateo_curation_rejected');
      localStorage.removeItem('gateo_curation_taste_survey');
      sessionStorage.removeItem('gateo_curation_data');
    });
    await page.goto('/blog/curation?lang=ko', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('curation-taste-grid')).toBeVisible({ timeout: 60_000 });
    const mainScroll = page.locator('[data-logbook-main-scroll]');
    await mainScroll.evaluate((el) => {
      el.scrollTop = 680;
    });
    await page.getByTestId('curation-taste-card-city').click();
    await expect(page.getByTestId('curation-taste-survey-modal')).toBeVisible({ timeout: 15_000 });
    await confirmCurationFromSurvey(page);
    await expect.poll(
      async () => mainScroll.evaluate((el) => el.scrollTop),
      { timeout: 10_000 },
    ).toBeLessThan(40);
    const heading = page.getByRole('heading', { name: /E2E 큐레이션 목/ });
    await expect(heading).toBeInViewport();
    await expect(page.getByTestId('curation-my-recommendations')).toBeInViewport();
  });

  test('after result — favorite keeps main scroll position', async ({ page }) => {
    const savedTripsMock = createLoggedInSavedTripsMock();
    await savedTripsMock.attach(page);
    await installNetworkMocks(page);
    await seedAuthSession(page, OWNER_ID);
    await installLogbookReportRoutes(page, OWNER_ID);
    await page.addInitScript(() => {
      localStorage.removeItem('gateo_curation_data');
      localStorage.removeItem('gateo_curation_history');
      localStorage.removeItem('gateo_curation_rejected');
      localStorage.removeItem('gateo_curation_taste_survey');
      sessionStorage.removeItem('gateo_curation_data');
    });
    await page.goto('/blog/curation?lang=ko', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('curation-taste-grid')).toBeVisible({ timeout: 60_000 });
    await page.getByTestId('curation-taste-card-city').click();
    await expect(page.getByTestId('curation-taste-survey-modal')).toBeVisible({ timeout: 15_000 });
    await confirmCurationFromSurvey(page);
    await expect
      .poll(
        async () =>
          page.evaluate(() => {
            const prefix = 'sb-';
            const key = Object.keys(localStorage).find(
              (k) => k.startsWith(prefix) && k.endsWith('-auth-token'),
            );
            if (!key) return false;
            try {
              const raw = localStorage.getItem(key);
              return Boolean(JSON.parse(raw || '{}')?.user?.id);
            } catch {
              return false;
            }
          }),
        { timeout: 30_000 },
      )
      .toBe(true);
    const mainScroll = page.locator('[data-logbook-main-scroll]');
    const width = page.viewportSize()?.width ?? 390;
    const desiredScroll = width <= 600 ? 600 : 460;
    const beforeFavorite = await mainScroll.evaluate((el, desired) => {
      const max = Math.max(0, el.scrollHeight - el.clientHeight);
      el.scrollTop = Math.min(desired, max);
      return el.scrollTop;
    }, desiredScroll);
    expect(beforeFavorite).toBeGreaterThan(80);
    const favoriteBtn = page
      .getByTestId('curation-my-recommendations')
      .getByRole('button', { name: /^즐겨찾기$/ })
      .first();
    const saveResponse = page.waitForResponse(
      (res) => /\/rest\/v1\/saved_trips/i.test(res.url()) && res.request().method() === 'POST',
    );
    // Playwright click scrolls the target into view; we assert user scroll position is preserved.
    await favoriteBtn.evaluate((btn) => btn.click());
    const saveRes = await saveResponse;
    expect(saveRes.ok()).toBe(true);
    await expect
      .poll(async () => mainScroll.evaluate((el) => el.scrollTop), { timeout: 10_000 })
      .toBeGreaterThan(beforeFavorite - 20);
    await expect
      .poll(async () => mainScroll.evaluate((el) => el.scrollTop), { timeout: 10_000 })
      .toBeLessThan(beforeFavorite + 20);
  });

  test('first visit — taste card opens survey; confirm runs curation once (mock)', async ({ page }) => {
    const stats = await installNetworkMocks(page);
    await page.addInitScript(() => {
      localStorage.removeItem('gateo_curation_data');
      localStorage.removeItem('gateo_curation_history');
      localStorage.removeItem('gateo_curation_rejected');
      localStorage.removeItem('gateo_curation_taste_survey');
      sessionStorage.removeItem('gateo_curation_data');
    });
    await page.goto('/blog/curation?lang=ko', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('curation-taste-grid')).toBeVisible({ timeout: 60_000 });
    await expect(page.getByTestId('curation-taste-card-sea')).toBeVisible();
    await screenshotState(page, 'curation-first-visit');
    const cityCard = page.getByTestId('curation-taste-card-city');
    await Promise.all([
      page.getByTestId('curation-taste-card-nature').click(),
      cityCard.click(),
    ]);
    await expect(page.getByTestId('curation-taste-survey-modal')).toBeVisible({ timeout: 15_000 });
    expect(stats.curationCalls).toBe(0);
    await confirmCurationFromSurvey(page);
    expect(stats.curationCalls).toBe(1);
  });

  test('taste card — preselects vibe chip; dismiss 0 runs, confirm 1 run', async ({ page }) => {
    const stats = await installNetworkMocks(page);
    await page.addInitScript(() => {
      localStorage.removeItem('gateo_curation_data');
      localStorage.removeItem('gateo_curation_history');
      localStorage.removeItem('gateo_curation_rejected');
      localStorage.removeItem('gateo_curation_taste_survey');
      sessionStorage.removeItem('gateo_curation_data');
    });
    await page.goto('/blog/curation?lang=ko', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('curation-taste-grid')).toBeVisible({ timeout: 60_000 });
    await page.getByTestId('curation-taste-card-city').click();
    await expect(page.getByTestId('curation-taste-survey-modal')).toBeVisible({ timeout: 15_000 });
    const cityChip = page.getByTestId('curation-taste-survey-chip-city');
    await expect(cityChip).toHaveClass(/bg-blue-600/);
    expect(stats.curationCalls).toBe(0);
    await page.getByTestId('curation-taste-survey-dismiss').click();
    await expect(page.getByTestId('curation-taste-survey-modal')).toBeHidden({ timeout: 10_000 });
    expect(stats.curationCalls).toBe(0);
    await page.getByTestId('curation-taste-card-city').click();
    await expect(cityChip).toHaveClass(/bg-blue-600/);
    await confirmCurationFromSurvey(page);
    expect(stats.curationCalls).toBe(1);
  });

  test('with history — no auto run, three slots and more', async ({ page }) => {
    const stats = await installNetworkMocks(page);
    const seed = historySeedEntries(5);
    await page.addInitScript((entries) => {
      const main = entries[0];
      localStorage.setItem('gateo_curation_data', JSON.stringify(main));
      localStorage.setItem('gateo_curation_history', JSON.stringify(entries));
    }, seed);
    await page.goto('/blog/curation?lang=ko', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('curation-my-recommendations')).toBeVisible({ timeout: 60_000 });
    await expect(page.getByRole('heading', { name: seed[0].title })).toBeVisible({ timeout: 30_000 });
    expect(stats.curationCalls).toBe(0);
    await expect(page.getByTestId('curation-history-more')).toBeVisible();
    await screenshotState(page, 'curation-with-history');
  });

  test('390×844 reset survey — scroll hint fades then actions click', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'webkit-ib12-13-390', '390×844 mobile only');
    await installNetworkMocks(page);
    await page.goto('/blog/curation?lang=ko', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('curation-taste-grid')).toBeVisible({ timeout: 60_000 });
    await openResetTasteSurvey(page);
    await page.getByTestId('curation-taste-survey-scroll').locator('button').first().click();
    await assertResetSurveyScrollHintAndActions(page);
  });

  test('390×664 reset survey — scroll hint fades then actions click', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'webkit-ib12-13-390-short', '390×664 mobile only');
    await installNetworkMocks(page);
    await page.goto('/blog/curation?lang=ko', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('curation-taste-grid')).toBeVisible({ timeout: 60_000 });
    await openResetTasteSurvey(page);
    await page.getByTestId('curation-taste-survey-scroll').locator('button').first().click();
    await assertResetSurveyScrollHintAndActions(page);
  });

  test('1280×800 reset survey — action buttons not covered by scroll fade on open', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium-ib12-13-1280', '1280 desktop only');
    const stats = await installNetworkMocks(page);
    const seed = historySeedEntries(1);
    await page.addInitScript((entries) => {
      localStorage.setItem('gateo_curation_data', JSON.stringify(entries[0]));
      localStorage.setItem('gateo_curation_history', JSON.stringify(entries));
    }, seed);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/blog/curation?lang=ko', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('curation-my-recommendations')).toBeVisible({ timeout: 60_000 });
    expect(stats.curationCalls).toBe(0);
    await openResetTasteSurvey(page);
    await assertResetSurveyFadeDoesNotCoverActionsOnOpen(page);
  });

  test('menu, hash redirect, review promo card', async ({ page }) => {
    await installNetworkMocks(page);
    const column = await expandSitemapMenu(page);
    const curationLinks = column.getByRole('link', { name: '큐레이션' });
    await expect(curationLinks).toHaveCount(1);
    await expect(curationLinks).toHaveAttribute('href', '/blog/curation');

    await page.goto('/blog?lang=ko&tab=public&logbook_review_hub=1#gateo-sitemap-logbook-curation', {
      waitUntil: 'domcontentloaded',
    });
    await expect(page).toHaveURL(/\/blog\/curation/, { timeout: 30_000 });

    await page.goto('/blog?lang=ko&tab=public&logbook_review_hub=1', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('logbook-official-review-hub')).toBeVisible({ timeout: 60_000 });
    await expect(page.getByTestId('logbook-curation-promo-card')).toBeVisible();
    await expect(page.getByTestId('logbook-curation-promo-card')).toContainText(/큐레이션/);
    await screenshotState(page, 'blog-review-promo');
  });
});