import { expect, test } from './fixtures.js';

test('390 country option flies the camera onto that country', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.mapboxgl-canvas')).toBeVisible();
  await page.waitForFunction(() => typeof window.__gateoGlobeApi?.getMapView === 'function');

  await page.getByRole('button', { name: '휴양', exact: true }).click();
  const taiwan = page.getByRole('option', { name: '대만', exact: true });
  await expect(taiwan.first()).toBeVisible();

  const before = await page.evaluate(() => window.__gateoGlobeApi.getMapView());
  await taiwan.first().click();

  await page.waitForFunction(() => {
    const view = window.__gateoGlobeApi?.getMapView?.();
    if (!view?.center || !Number.isFinite(view.zoom)) return false;
    const lng = view.center.lng;
    const onTaiwan = view.zoom > 4.2
      && view.center.lat < 32
      && view.center.lat > 15
      && lng > 112
      && lng < 128;
    const now = performance.now();
    const prev = window.__gateoCountryFlySample;
    if (!onTaiwan || !prev
      || Math.abs(prev.zoom - view.zoom) > 0.04
      || Math.abs(prev.lat - view.center.lat) > 0.12
      || Math.abs(prev.lng - lng) > 0.2) {
      window.__gateoCountryFlySample = { zoom: view.zoom, lat: view.center.lat, lng, at: now };
      return false;
    }
    return now - prev.at >= 800;
  }, null, { timeout: 20_000 });

  const settled = await page.evaluate(() => window.__gateoGlobeApi.getMapView());
  expect(settled.zoom).toBeGreaterThan(4.2);
  expect(settled.zoom).toBeGreaterThan(before.zoom + 1.5);
  expect(settled.center.lat).toBeLessThan(32);
  expect(settled.center.lng).toBeGreaterThan(112);
  expect(settled.center.lng).toBeLessThan(128);
});
