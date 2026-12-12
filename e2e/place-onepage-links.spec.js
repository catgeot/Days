/**
 * Both VITE_GATEO_PLACE_ONEPAGE and VITE_GATEO_FLOATING_TOOLBAR.
 * Local-info links, festival-sheet return, one share control.
 *
 * npx playwright test -c playwright.config.place-onepage-links.js
 */
import { test, expect } from '@playwright/test';
import { MRT_STAY_IGUAZU_CONTRACT_FIXTURE } from './fixtures/mrtStayIguazuContract.fixture.mjs';
import { installFestivalPoster1095732Fixtures } from './festival-poster-1095732-fixture.js';

async function mockStays(page) {
  const { items, usedKeyword, region, totalCount } = MRT_STAY_IGUAZU_CONTRACT_FIXTURE;
  await page.route('**/functions/v1/fetch-mrt-stays', async (route) => {
    const body = route.request().postDataJSON?.() || {};
    if (body.geocodeItems) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true, items: body.geocodeItems }),
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        ok: true,
        usedKeyword: usedKeyword || '카오락',
        region: region || { regionId: 9001 },
        totalCount: totalCount ?? items.length,
        items,
      }),
    });
  });
  await page.route('**/*myrealtrip.com/**', (route) => route.abort());
  await page.route('**/*getyourguide.com/**', (route) => route.abort());
  await page.route('**/*trip.com/**', (route) => route.abort());
}

async function galleryScrollTop(page) {
  return page.locator('[data-place-gallery-scroll]').evaluate((el) => el.scrollTop);
}

test.beforeEach(async ({ page }) => {
  page.on('popup', (popup) => popup.close().catch(() => {}));
  await page.addInitScript(() => {
    window.__gateoGaEvents = [];
    window.__sharePayloads = [];
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      writable: true,
      value: async (data) => {
        window.__sharePayloads.push(data);
      },
    });
  });
  await mockStays(page);
});

test('stay link opens the stay window and restores gallery scroll', async ({ page }) => {
  await page.goto('/place/khao-lak?lang=ko', { waitUntil: 'domcontentloaded' });
  const stay = page.getByTestId('place-onepage-local-stay');
  await expect(stay).toBeVisible({ timeout: 60_000 });
  await page.locator('[data-place-gallery-scroll]').evaluate((el) => {
    const row = document.querySelector('[data-testid="place-onepage-local-stay"]');
    if (!row) return;
    const top = row.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop;
    el.scrollTop = Math.max(240, top - 80);
  });
  const before = await galleryScrollTop(page);
  expect(before).toBeGreaterThan(80);
  await stay.click();
  await expect(page.getByRole('dialog', { name: '숙소 전체 목록' })).toBeVisible({ timeout: 60_000 });
  const opens = await page.evaluate(() =>
    (window.__gateoGaEvents || []).filter(
      (event) => event.name === 'service_modal_open' && event.params?.from === 'local_info',
    ),
  );
  expect(opens).toHaveLength(1);
  await page.getByRole('button', { name: '숙소 목록 닫기' }).click();
  await expect(page.getByTestId('place-booking-core')).toBeVisible({ timeout: 30_000 });
  await expect.poll(async () => Math.abs((await galleryScrollTop(page)) - before), {
    timeout: 8_000,
  }).toBeLessThan(80);
});

test('event card opens the festival sheet and restores gallery scroll', async ({ page }) => {
  await installFestivalPoster1095732Fixtures(page);
  await page.goto('/place/seoul?lang=ko', { waitUntil: 'domcontentloaded' });
  const header = page.getByRole('button', { name: /이 도시의 행사/ });
  await expect(header).toBeVisible({ timeout: 60_000 });
  await header.click();
  const card = page.getByTestId('place-world-event-card').filter({ hasText: '서울빛초롱축제' });
  await expect(card).toBeVisible({ timeout: 30_000 });
  await page.locator('[data-place-gallery-scroll]').evaluate((el) => {
    const row = document.querySelector('[data-testid="place-world-event-card"]');
    if (!row) return;
    const top = row.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop;
    el.scrollTop = Math.max(240, top - 40);
  });
  const before = await galleryScrollTop(page);
  expect(before).toBeGreaterThan(80);
  await card.click();
  await expect(page).toHaveURL(/\/korea\?festival=1095732/, { timeout: 60_000 });
  await expect(page.locator('#korea-festival-sheet-title')).toBeVisible({ timeout: 60_000 });
  await page.locator('button.fixed[aria-label="닫기"]').click();
  await expect(page).toHaveURL(/\/place\/seoul/, { timeout: 30_000 });
  await expect.poll(async () => Math.abs((await galleryScrollTop(page)) - before), {
    timeout: 8_000,
  }).toBeLessThan(80);
});

test('one share control, one share_click, and a pickup booking_click', async ({ page }) => {
  await page.goto('/place/khao-lak?lang=ko', { waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('place-booking-core')).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole('toolbar')).toHaveCount(1);
  await expect(page.locator('#place-booking-core')).toHaveCount(1);
  await expect(page.getByRole('button', { name: '이 장소 공유' })).toHaveCount(1);
  await expect(page.getByRole('button', { name: '같이 갈 사람에게 보내기' })).toHaveCount(0);
  await expect(page.getByTestId('place-surface-locale-toggle')).toHaveCount(0);
  await page.getByTestId('place-floating-more').click();
  await expect(page.getByTestId('place-surface-locale-toggle')).toHaveCount(1);

  await page.getByTestId('place-floating-share').click();
  await expect.poll(async () => page.evaluate(() =>
    (window.__gateoGaEvents || []).filter((event) => event.name === 'share_click').length,
  )).toBe(1);
  const share = await page.evaluate(() =>
    (window.__gateoGaEvents || []).find((event) => event.name === 'share_click'),
  );
  expect(share.params?.surface).toBe('place');
  expect(share.params?.method).toBe('share');

  const pickup = page.getByTestId('place-onepage-local-pickup');
  await expect(pickup).toBeVisible();
  await expect(pickup).toHaveAttribute('target', '_blank');
  await expect(pickup).toHaveAttribute('rel', 'sponsored noopener noreferrer');
  await pickup.click();
  const booking = await page.evaluate(() =>
    (window.__gateoGaEvents || []).find(
      (event) =>
        event.name === 'booking_click'
        && event.params?.placement === 'place_onepage_section'
        && event.params?.service === 'pickup',
    ),
  );
  expect(booking).toBeTruthy();
  await expect(page).toHaveURL(/\/place\/khao-lak/);
});
