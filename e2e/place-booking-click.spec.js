/**
 * VITE_GATEO_PLACE_BOOKING_CLICK=1 — stay summary modal partner outbound booking_click.
 *
 * npx playwright test -c playwright.config.place-booking-click.js
 */
import { test, expect } from '@playwright/test';
import { MRT_STAY_IGUAZU_CONTRACT_FIXTURE } from './fixtures/mrtStayIguazuContract.fixture.mjs';

const PLACE_BOOKING_CLICK_KEYS = [
  'festival_id',
  'program_key',
  'provider',
  'link_url',
  'placement',
  'ui_lang',
  'audience',
  'place_slug',
  'service',
  'has_dates',
  'price_shown',
];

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
        usedKeyword: usedKeyword || '이구아수 폭포',
        region: region || { regionId: 9001 },
        totalCount: totalCount ?? items.length,
        items,
      }),
    });
  });
}

async function installGaCapture(page) {
  await page.addInitScript(() => {
    window.__gateoGaEvents = [];
    window.__GATEO_GA_DISABLED__ = true;
    window.gtag = function gtag(cmd, name, params) {
      if (cmd === 'event') window.__gateoGaEvents.push({ name, params });
    };
  });
}

async function openStayPanel(page) {
  await page.goto('/place/iguazu-falls?open=stay&lang=ko', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('region', { name: '숙소 목록' })).toBeVisible({ timeout: 60_000 });
}

test.describe('place booking_click GA4', () => {
  test('flag on — partner stay card emits one booking_click with 11 keys', async ({ page }) => {
    await installGaCapture(page);
    await mockStays(page);
    await openStayPanel(page);

    await page.route(/myrealtrip\.com|my\.link/i, (route) => route.abort('blockedbyclient'));

    const partnerLink = page.locator('[data-partner-booking-handoff="cta"]').first();
    await expect(partnerLink).toBeVisible({ timeout: 60_000 });

    const popupPromise = page.context().waitForEvent('page').catch(() => null);
    await partnerLink.click({ modifiers: ['Meta'] });
    const popup = await popupPromise;
    if (popup) await popup.close().catch(() => {});

    await expect
      .poll(async () => {
        return page.evaluate(() =>
          (window.__gateoGaEvents || []).filter((e) => e.name === 'booking_click').length,
        );
      })
      .toBe(1);

    const events = await page.evaluate(() => window.__gateoGaEvents || []);
    const booking = events.filter((e) => e.name === 'booking_click');
    expect(booking).toHaveLength(1);
    expect(booking[0].params.placement).toBe('place_summary_modal');
    expect(Object.keys(booking[0].params).sort()).toEqual([...PLACE_BOOKING_CLICK_KEYS].sort());
    expect(booking[0].params.place_slug).toBe('iguazu-falls');
    expect(booking[0].params.service).toBe('stay');
    expect(booking[0].params.provider).toBe('mrt');
    expect(typeof booking[0].params.has_dates).toBe('boolean');
    expect(typeof booking[0].params.price_shown).toBe('boolean');
  });

  test('flag off — no place booking_click on partner click', async ({ page }) => {
    await installGaCapture(page);
    await mockStays(page);
    await openStayPanel(page);

    const partnerLink = page.locator('[data-partner-booking-handoff="cta"]').first();
    await expect(partnerLink).toBeVisible({ timeout: 60_000 });
    await partnerLink.click();

    const bookingCount = await page.evaluate(
      () => (window.__gateoGaEvents || []).filter((e) => e.name === 'booking_click').length,
    );
    expect(bookingCount).toBe(0);
  });
});