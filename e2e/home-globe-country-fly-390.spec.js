import { expect, test } from './fixtures.js';

async function openCountry(page, label, subregion) {
  await page.goto('/');
  await expect(page.locator('.mapboxgl-canvas')).toBeVisible();
  await page.waitForFunction(() => {
    const canvas = document.querySelector('.mapboxgl-canvas');
    return typeof window.__gateoGlobeApi?.getMapView === 'function'
      && canvas
      && canvas.clientWidth >= window.innerWidth - 24
      && canvas.clientHeight >= 600;
  });
  await page.waitForTimeout(400);
  await page.getByRole('button', { name: '휴양', exact: true }).click();
  if (subregion) {
    await page.getByRole('option', { name: subregion, exact: true }).first().click();
  }
  await page.getByRole('option', { name: label, exact: true }).first().click();
}

async function waitForStableView(page, expected) {
  await page.waitForFunction((target) => {
    const view = window.__gateoGlobeApi?.getMapView?.();
    if (!view?.center || !Number.isFinite(view.zoom)) return false;
    const lng = view.center.lng;
    const lat = view.center.lat;
    const onTarget = view.zoom >= target.zoomMin
      && view.zoom < target.zoomMax
      && Math.abs(lng - target.lng) < target.lngTol
      && Math.abs(lat - target.lat) < target.latTol;
    const now = performance.now();
    const prev = window.__gateoCountryFlySample;
    if (!onTarget || !prev
      || Math.abs(prev.zoom - view.zoom) > 0.04
      || Math.abs(prev.lat - lat) > 0.12
      || Math.abs(prev.lng - lng) > 0.2) {
      window.__gateoCountryFlySample = { zoom: view.zoom, lat, lng, at: now };
      return false;
    }
    return now - prev.at >= 800;
  }, expected, { timeout: 20_000 });
}

test('390 country option flies the camera onto that country', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) > 500, '390 only');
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

test('390 large countries stay at zoom 1 with the highlight in frame', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) > 500, '390 only');
  const cases = [
    { label: '중국', lng: 104.15, lat: 38.27, zoomMin: 1, zoomMax: 1.05, lngTol: 0.6, latTol: 0.6 },
    { label: '러시아', lng: 103.5, lat: 64.24, zoomMin: 1, zoomMax: 1.05, lngTol: 0.6, latTol: 0.6 },
  ];
  for (const item of cases) {
    await openCountry(page, item.label);
    await waitForStableView(page, item);
    const settled = await page.evaluate(() => window.__gateoGlobeApi.getMapView());
    expect(settled.zoom).toBeGreaterThanOrEqual(1);
    expect(settled.zoom).toBeLessThan(1.05);
    expect(settled.center.lng).toBeCloseTo(item.lng, 0);
    expect(settled.center.lat).toBeCloseTo(item.lat, 0);
  }
});

test('1280 country focus matches the desktop camera, including China', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) < 1000, '1280 only');
  test.setTimeout(180_000);
  const cases = [
    { label: '중국', sub: null, zoom: 2.5564, lng: 104.15, lat: 38.384, lngTol: 0.35 },
    { label: '태국', sub: '동남아시아', zoom: 4.0665, lng: 101.5, lat: 13.133, lngTol: 0.35 },
    { label: '대만', sub: null, zoom: 4.5043, lng: 120.7, lat: 23.737, lngTol: 0.35 },
    { label: '브루나이', sub: '동남아시아', zoom: 4.2633, lng: 113.5, lat: 2.52, lngTol: 0.35 },
    { label: '러시아', sub: null, zoom: 2.2736, lng: 103.5, lat: 63.85, lngTol: 3, rotate: true },
  ];
  for (const item of cases) {
    await openCountry(page, item.label, item.sub);
    try {
      await page.waitForFunction((expected) => {
        const view = window.__gateoGlobeApi?.getMapView?.();
        if (!view?.center || !Number.isFinite(view.zoom)) return false;
        const close = Math.abs(view.zoom - expected.zoom) < (expected.rotate ? 0.02 : 0.005)
          && Math.abs(view.center.lat - expected.lat) < 0.15
          && Math.abs(view.center.lng - expected.lng) < expected.lngTol;
        const now = performance.now();
        const prev = window.__gateoZoomWatch;
        if (!close || !prev || Math.abs(prev.zoom - view.zoom) > (expected.rotate ? 0.01 : 0.002)) {
          window.__gateoZoomWatch = { zoom: view.zoom, lng: view.center.lng, lat: view.center.lat, at: now };
          return false;
        }
        if (!expected.rotate && now - prev.at < 400) return false;
        window.__gateoArrival = {
          zoom: view.zoom,
          lng: view.center.lng,
          lat: view.center.lat,
        };
        return true;
      }, item, { timeout: 20_000 });
    } catch (error) {
      const last = await page.evaluate(() => {
        const canvas = document.querySelector('.mapboxgl-canvas');
        return {
          watch: window.__gateoZoomWatch || null,
          view: window.__gateoGlobeApi?.getMapView?.() || null,
          canvas: canvas ? { w: canvas.clientWidth, h: canvas.clientHeight } : null,
          inner: { w: window.innerWidth, h: window.innerHeight },
        };
      });
      throw new Error(`${item.label} last=${JSON.stringify(last)} ${error.message}`);
    }
    const settled = await page.evaluate(() => window.__gateoArrival);
    expect(Math.abs(settled.zoom - item.zoom)).toBeLessThan(item.rotate ? 0.02 : 0.005);
    expect(Math.abs(settled.lat - item.lat)).toBeLessThan(item.rotate ? 0.2 : 0.05);
    expect(Math.abs(settled.lng - item.lng)).toBeLessThan(item.lngTol);
  }
});
