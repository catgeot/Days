/**
 * VITE_GATEO_PLACE_BOOKING_CLICK=1 — stay summary modal partner outbound booking_click.
 *
 * npx playwright test -c playwright.config.place-booking-click.js
 */
import { test, expect } from '@playwright/test';
import { MRT_STAY_IGUAZU_CONTRACT_FIXTURE } from './fixtures/mrtStayIguazuContract.fixture.mjs';
import { MRT_TNA_HAEUNDAE_CONTRACT_FIXTURE } from './fixtures/mrtTnaHaeundaeContract.fixture.mjs';

const JEJU_PLANNER_TOOLKIT_ROW = {
  place_id: 'jeju',
  essential_guide: {
    categories: {
      airport_transfer: { advice: '제주국제공항에서 렌터카·대중교통으로 이동하세요.' },
    },
    journey_timeline: [],
    primary_arrival_airports_iata: ['CJU'],
  },
  toolkit_updated_at: '2026-06-01T00:00:00.000Z',
};

function viewportOf(testInfo, page) {
  return page.viewportSize() || testInfo.project.use.viewport || { width: 1280, height: 900 };
}

async function expectTourPanelOpen(page, viewport) {
  if (viewport.width < 1024) {
    await expect(page.getByRole('dialog', { name: '투어 전체 목록' })).toBeVisible({
      timeout: 60_000,
    });
  } else {
    await expect(page.getByRole('region', { name: '투어 목록' })).toBeVisible({ timeout: 60_000 });
  }
}

async function expectStayPanelOpen(page, viewport) {
  if (viewport.width < 1024) {
    await expect(page.getByRole('dialog', { name: '숙소 전체 목록' })).toBeVisible({
      timeout: 60_000,
    });
  } else {
    await expect(page.getByRole('region', { name: '숙소 목록' })).toBeVisible({ timeout: 60_000 });
  }
}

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

async function mockTnas(page) {
  await page.route('**/functions/v1/fetch-mrt-tnas', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(MRT_TNA_HAEUNDAE_CONTRACT_FIXTURE),
    });
  });
}

async function fulfillJejuToolkit(route) {
  if (route.request().method() !== 'GET') {
    await route.continue();
    return;
  }
  await route.fulfill({
    status: 200,
    contentType: 'application/json',
    headers: { 'content-range': '0-0/1' },
    body: JSON.stringify([JEJU_PLANNER_TOOLKIT_ROW]),
  });
}

async function mockJejuPlannerToolkit(page) {
  const supabaseBase = process.env.VITE_SUPABASE_URL || 'https://example.supabase.co';
  const fulfillToolkitGet = async (route) => {
    const rawUrl = decodeURIComponent(route.request().url());
    if (!rawUrl.includes('place_toolkit')) {
      await route.continue();
      return;
    }
    await fulfillJejuToolkit(route);
  };
  await page.route('**/rest/v1/place_toolkit**', fulfillToolkitGet);
  await page.route(`${supabaseBase}/**`, async (route) => {
    const rawUrl = decodeURIComponent(route.request().url());
    if (rawUrl.includes('place_toolkit') && route.request().method() === 'GET') {
      await fulfillJejuToolkit(route);
      return;
    }
    const method = route.request().method();
    if (method === 'GET' || method === 'HEAD') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: '[]',
      });
      return;
    }
    await route.fulfill({ status: 204, body: '' });
  });
}

async function waitForPlannerShell(page) {
  await expect(
    page.locator('[data-planner-scroll-root]').getByRole('tab', { name: /필수/ }).first(),
  ).toBeVisible({ timeout: 90_000 });
}

async function blockPartnerPopups(page) {
  await page.route(/myrealtrip\.com|my\.link|klook\.com/i, (route) => route.abort('blockedbyclient'));
}

async function clickPartnerHandoff(page, _viewport, root = page) {
  const partnerLink = root.locator('[data-partner-booking-handoff="cta"]').first();
  await expect(partnerLink).toBeVisible({ timeout: 60_000 });
  await partnerLink.dispatchEvent('click');
}

function tourPartnerRoot(page, viewport) {
  return viewport.width < 1024
    ? page.getByRole('dialog', { name: '투어 전체 목록' })
    : page.getByRole('region', { name: '투어 목록' });
}

async function expectOnePlaceBookingClick(page, assertParams = () => {}) {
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
  expect(Object.keys(booking[0].params).sort()).toEqual([...PLACE_BOOKING_CLICK_KEYS].sort());
  assertParams(booking[0].params);
}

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
    document.addEventListener(
      'click',
      (event) => {
        const node = event.target;
        if (!(node instanceof Element)) return;
        const anchor = node.closest('a[href]');
        if (!anchor) return;
        let host = '';
        try {
          host = new URL(anchor.href, window.location.href).hostname;
        } catch {
          return;
        }
        if (!/gateo\.kr|localhost|127\.0\.0\.1/i.test(host)) event.preventDefault();
      },
      true,
    );
  });
}

async function openStayPanel(page, viewport) {
  await page.goto('/place/iguazu-falls?open=stay&lang=ko', { waitUntil: 'domcontentloaded' });
  await expectStayPanelOpen(page, viewport);
}

test.describe('place booking_click GA4', () => {
  test('flag on — partner stay card emits one booking_click with 11 keys', async ({ page }, testInfo) => {
    const viewport = viewportOf(testInfo, page);
    await installGaCapture(page);
    await mockStays(page);
    await openStayPanel(page, viewport);
    await blockPartnerPopups(page);
    await clickPartnerHandoff(page, viewport);
    await expectOnePlaceBookingClick(page, (params) => {
      expect(params.placement).toBe('place_summary_modal');
      expect(params.place_slug).toBe('iguazu-falls');
      expect(params.service).toBe('stay');
      expect(params.provider).toBe('mrt');
      expect(typeof params.has_dates).toBe('boolean');
      expect(typeof params.price_shown).toBe('boolean');
    });
  });

  test('flag on — tour modal MRT card emits one booking_click with 11 keys', async ({ page }, testInfo) => {
    const viewport = viewportOf(testInfo, page);
    await installGaCapture(page);
    await mockTnas(page);
    await blockPartnerPopups(page);
    await page.goto('/place/jeju?open=tour&lang=ko', { waitUntil: 'domcontentloaded' });
    await expectTourPanelOpen(page, viewport);
    await clickPartnerHandoff(page, viewport, tourPartnerRoot(page, viewport));
    await expectOnePlaceBookingClick(page, (params) => {
      expect(params.placement).toBe('place_summary_modal');
      expect(params.place_slug).toBe('jeju');
      expect(params.service).toBe('tour');
      expect(params.provider).toBe('mrt');
      expect(params.price_shown).toBe(true);
    });
  });

  test('flag on — planner Jeju Klook transfer CTA emits one booking_click with 11 keys', async ({
    page,
  }, testInfo) => {
    const viewport = viewportOf(testInfo, page);
    await installGaCapture(page);
    await blockPartnerPopups(page);
    await page.route('**/*klook.com/**', (route) => route.abort('blockedbyclient'));
    await mockJejuPlannerToolkit(page);
    await page.goto('/place/jeju/planner?lang=ko#planner-arrival-transfer', {
      waitUntil: 'domcontentloaded',
    });
    await waitForPlannerShell(page);
    await page.getByRole('tab', { name: /이동·통신/ }).click();
    await expect(page.getByRole('heading', { name: '공항 → 항구/목적지 이동' })).toBeVisible({
      timeout: 60_000,
    });
    const klookLink = page.getByRole('link', { name: 'Klook 렌터카 페이지 열기' }).first();
    await expect(klookLink).toBeVisible({ timeout: 60_000 });
    await klookLink.dispatchEvent('click');
    await expectOnePlaceBookingClick(page, (params) => {
      expect(params.placement).toBe('place_planner');
      expect(params.place_slug).toBe('jeju');
      expect(params.service).toBe('transfer');
      expect(params.provider).toBe('klook');
    });
  });

  test('flag off — no place booking_click on partner stay click', async ({ page }, testInfo) => {
    await installGaCapture(page);
    await mockStays(page);
    await openStayPanel(page, viewportOf(testInfo, page));
    const partnerLink = page.locator('[data-partner-booking-handoff="cta"]').first();
    await expect(partnerLink).toBeVisible({ timeout: 60_000 });
    await partnerLink.click();
    const bookingCount = await page.evaluate(
      () => (window.__gateoGaEvents || []).filter((e) => e.name === 'booking_click').length,
    );
    expect(bookingCount).toBe(0);
  });

  test('flag off — no place booking_click on tour modal MRT card click', async ({ page }, testInfo) => {
    const viewport = viewportOf(testInfo, page);
    await installGaCapture(page);
    await mockTnas(page);
    await page.goto('/place/jeju?open=tour&lang=ko', { waitUntil: 'domcontentloaded' });
    await expectTourPanelOpen(page, viewport);
    const partnerLink = tourPartnerRoot(page, viewport)
      .locator('[data-partner-booking-handoff="cta"]')
      .first();
    await expect(partnerLink).toBeVisible({ timeout: 60_000 });
    await partnerLink.dispatchEvent('click');
    const bookingCount = await page.evaluate(
      () => (window.__gateoGaEvents || []).filter((e) => e.name === 'booking_click').length,
    );
    expect(bookingCount).toBe(0);
  });

  test('flag off — no place booking_click on planner Klook transfer click', async ({ page }) => {
    await installGaCapture(page);
    await blockPartnerPopups(page);
    await page.route('**/*klook.com/**', (route) => route.abort('blockedbyclient'));
    await mockJejuPlannerToolkit(page);
    await page.goto('/place/jeju/planner?lang=ko#planner-arrival-transfer', {
      waitUntil: 'domcontentloaded',
    });
    await waitForPlannerShell(page);
    await page.getByRole('tab', { name: /이동·통신/ }).click();
    await expect(page.getByRole('heading', { name: '공항 → 항구/목적지 이동' })).toBeVisible({
      timeout: 60_000,
    });
    const klookLink = page.getByRole('link', { name: 'Klook 렌터카 페이지 열기' }).first();
    await expect(klookLink).toBeVisible({ timeout: 60_000 });
    await klookLink.dispatchEvent('click');
    const bookingCount = await page.evaluate(
      () => (window.__gateoGaEvents || []).filter((e) => e.name === 'booking_click').length,
    );
    expect(bookingCount).toBe(0);
  });
});