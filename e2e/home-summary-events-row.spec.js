import { expect, test } from './fixtures.js';
import { homeMonthlyEntryLink } from './home-monthly-entry.js';

const ICELAND_PIN = { lat: 64.96, lng: -19.02 };
const DECEMBER = '2026-12-02T03:00:00.000Z';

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

async function waitGlobe(page) {
  const map = page.locator('.mapboxgl-map').first();
  await expect(map).toBeVisible({ timeout: 60_000 });
  await page.waitForLoadState('networkidle').catch(() => {});
  await expect
    .poll(
      async () =>
        page.evaluate(async () => {
          const api = window.__gateoGlobeApi;
          if (!api) return 'pending';
          if (typeof api.whenGlobeFocusReady === 'function') {
            const ok = await api.whenGlobeFocusReady({ timeoutMs: 4_000 });
            if (ok) return 'ready';
          }
          if (api.isGlobeFocusReady?.()) return 'ready';
          if (typeof api.flyToAndPin === 'function') return 'ready';
          return 'pending';
        }),
      { timeout: 90_000, intervals: [500, 1000, 2000] },
    )
    .toBe('ready');
}

async function openIcelandSummaryOnHome(page) {
  await expect
    .poll(() => page.evaluate(() => typeof window.__gateoGlobeApi?.flyToAndPin === 'function'))
    .toBe(true);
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
}

test.describe('home summary events row (GAT-194)', () => {
  test('iceland summary has four CTAs and no below-card events fold', async ({ page }, testInfo) => {
    const width = testInfo.project.use.viewport?.width ?? 390;
    await page.clock.install({ time: new Date(DECEMBER) });
    await page.goto('/?home_monthly_switch=1&lang=ko', { waitUntil: 'domcontentloaded' });
    await waitGlobe(page);
    await openIcelandSummaryOnHome(page);

    const summary = page.locator('.place-summary-card');
    await expect(summary.locator('[data-place-crosslinks]')).toHaveCount(0);
    await expect(summary.getByRole('button', { name: /이 도시의 행사/ })).toHaveCount(0);

    const summaryRoot = summary.locator('xpath=ancestor::div[contains(@class,"z-[60]")][1]');
    await expect(summaryRoot.getByRole('button', { name: /이 도시의 행사/ })).toHaveCount(0);

    await expect(summary.getByRole('button', { name: /숙소|3D 투어|여행 플래너|항공/ })).not.toHaveCount(0);

    if (width === 390) {
      const monthly = homeMonthlyEntryLink(page);
      await expect(monthly).toBeVisible();
      const social = page.locator('[data-testid="home-social-entry-link"]:visible').first();
      const sBox = await box(summary);
      expect(overlaps(await box(monthly), sBox)).toBe(false);
      if (await social.count()) {
        expect(overlaps(await box(social), sBox)).toBe(false);
      }
    }
  });
});