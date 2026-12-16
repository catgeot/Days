import fs from 'node:fs';
import { expect, test } from './fixtures.js';
import { MRT_STAY_IGUAZU_CONTRACT_FIXTURE } from './fixtures/mrtStayIguazuContract.fixture.mjs';

const OUT = '/opt/cursor/artifacts/gat193-home-monthly';
const suffix = process.env.GAT193_CAPTURE_SUFFIX || 'after';
const DECEMBER = '2026-12-02T03:00:00.000Z';
async function waitGlobe(page) {
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(9000);
}

async function shot(page, file, w, h) {
  fs.mkdirSync(OUT, { recursive: true });
  await page.screenshot({ path: `${OUT}/${file}`, clip: { x: 0, y: 0, width: w, height: h } });
}

const ICELAND_PIN = { lat: 64.96, lng: -19.02 };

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
        usedKeyword: usedKeyword || '아이슬란드',
        region: region || { regionId: 9001 },
        totalCount: totalCount ?? items.length,
        items,
      }),
    });
  });
  await page.route('**/*myrealtrip.com/**', (route) => route.abort());
  await page.route('**/*getyourguide.com/**', (route) => route.abort());
}

async function openIcelandSummaryOnHome(page) {
  await page.waitForFunction(() => typeof window.__gateoGlobeApi?.flyToAndPin === 'function');
  await page.evaluate(({ lat, lng }) => {
    window.__gateoGlobeApi.flyToAndPin(lat, lng, '아이슬란드', 'travel', {
      placeCardOffset: false,
      location: { lat, lng, name: '아이슬란드', slug: 'iceland', category: 'travel' },
    });
  }, ICELAND_PIN);
  await page.waitForTimeout(2500);
  const canvas = page.locator('.mapboxgl-canvas');
  const mapBox = await canvas.boundingBox();
  expect(mapBox).toBeTruthy();
  await page.mouse.click(mapBox.x + mapBox.width / 2, mapBox.y + mapBox.height / 2);
  await expect(page.locator('.place-summary-card')).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(1200);
}

function overlaps(a, b) {
  if (!a || !b || a.width < 1 || b.width < 1) return false;
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

async function box(locator) {
  return locator.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height };
  });
}

test.describe('gat193 capture', () => {
  test('home and explore', async ({ page }, testInfo) => {
    const w = testInfo.project.use.viewport.width;
    const h = testInfo.project.use.viewport.height;
    const tag = w === 390 ? '390' : '1280';
    await page.clock.install({ time: new Date(DECEMBER) });
    await page.goto('/?home_monthly_switch=1', { waitUntil: 'domcontentloaded' });
    await waitGlobe(page);
    await shot(page, `home-${suffix}-${tag}.png`, w, h);

    const entry = page.locator('[data-testid="home-monthly-entry-link"]:visible').first();
    if (await entry.count()) {
      await entry.click();
      await page.waitForURL(/\/explore/, { timeout: 30_000 });
      await page.waitForSelector('[data-testid="explore-v2-monthly-section"]', { timeout: 45_000 });
      await waitGlobe(page);
      await shot(page, `explore-monthly-${suffix}-click-${tag}.png`, w, h);
    }
  });

  test('iceland summary and place-card events', async ({ page }, testInfo) => {
    const w = testInfo.project.use.viewport.width;
    const h = testInfo.project.use.viewport.height;
    const tag = w === 390 ? '390' : '1280';
    await page.clock.install({ time: new Date(DECEMBER) });
    await page.goto('/?home_monthly_switch=1&lang=ko', { waitUntil: 'domcontentloaded' });
    await waitGlobe(page);
    await openIcelandSummaryOnHome(page);
    await shot(page, `summary-iceland-${suffix}-${tag}.png`, w, h);

    if (tag === '390') {
      const monthly = page.locator('[data-testid="home-monthly-entry-link"]:visible').first();
      const social = page.locator('[data-testid="home-social-entry-link"]:visible').first();
      const summary = page.locator('.place-summary-card');
      const mBox = await box(monthly);
      const sBox = await box(summary);
      expect(overlaps(mBox, sBox)).toBe(false);
      if (await social.count()) {
        expect(overlaps(await box(social), sBox)).toBe(false);
      }
    }

    await mockStays(page);
    await page.goto('/place/iceland?lang=ko', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('place-booking-core')).toBeVisible({ timeout: 60_000 });
    const eventsHeader = page.getByRole('button', { name: /이 도시의 행사/ }).first();
    await expect(eventsHeader).toBeVisible({ timeout: 60_000 });
    await shot(page, `place-iceland-events-${suffix}-${tag}.png`, w, h);
  });
});