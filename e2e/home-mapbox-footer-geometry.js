import { expect } from './fixtures.js';

export function overlaps(a, b) {
  if (!a || !b || a.width < 1 || b.width < 1) return false;
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

export function rectFromBox(box) {
  if (!box) return null;
  const x = Math.round(box.left);
  const y = Math.round(box.top);
  const w = Math.round(box.width);
  const h = Math.round(box.height);
  return { x, y, w, h, right: x + w, bottom: y + h };
}

export async function readBox(locator) {
  return locator.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return {
      left: r.left,
      right: r.right,
      top: r.top,
      bottom: r.bottom,
      width: r.width,
      height: r.height,
    };
  });
}

/** GAT-39 — Mapbox logo fully visible; no overlap with home footer chrome (390 / mobile). */
export async function assertHomeMapboxFooterGeometry(page, { width }) {
  const logo = page.locator('.mapboxgl-ctrl-logo');
  await expect(logo).toBeVisible({ timeout: 20_000 });
  const logoBox = await readBox(logo);
  const viewport = page.viewportSize() || { width: width || 390, height: 844 };

  expect(logoBox.width).toBeGreaterThan(40);
  expect(logoBox.height).toBeGreaterThan(10);
  expect(logoBox.left).toBeGreaterThanOrEqual(-0.5);
  expect(logoBox.top).toBeGreaterThanOrEqual(-0.5);
  expect(logoBox.right).toBeLessThanOrEqual(viewport.width + 0.5);
  expect(logoBox.bottom).toBeLessThanOrEqual(viewport.height + 0.5);

  if (width >= 1280) {
    const about = page.locator('[data-testid="home-about-row"]:visible').first();
    if (await about.count()) {
      const aboutBox = await readBox(about);
      expect(overlaps(logoBox, aboutBox), 'Mapbox logo overlaps About on desktop').toBe(false);
    }
    const mobileOffset = await page.evaluate(() =>
      document.documentElement.style.getPropertyValue('--home-mapbox-ctrl-bottom-offset').trim(),
    );
    expect(mobileOffset, 'desktop keeps default Mapbox inset').toBe('');
    return { logo: rectFromBox(logoBox) };
  }

  const checks = [
    ['home-about-row', page.locator('[data-testid="home-about-row"]:visible').first()],
    ['home-category-bar', page.getByTestId('home-category-bar')],
    ['mooni-fab-open', page.getByTestId('mooni-fab-open')],
    ['home-monthly-entry-link', page.locator('[data-testid="home-monthly-entry-link"]:visible').first()],
    ['home-social-entry-link', page.locator('[data-testid="home-social-entry-link"]:visible').first()],
  ];

  const geometry = { logo: rectFromBox(logoBox), obstacles: {} };

  for (const [id, loc] of checks) {
    if ((await loc.count()) === 0) continue;
    const obstacleBox = await readBox(loc);
    geometry.obstacles[id] = rectFromBox(obstacleBox);
    expect(overlaps(logoBox, obstacleBox), `Mapbox logo overlaps ${id}`).toBe(false);
    if (id === 'home-about-row') {
      expect(logoBox.bottom, 'Mapbox logo sits above About row').toBeLessThanOrEqual(obstacleBox.top + 1);
    }
    if (id === 'home-category-bar') {
      expect(logoBox.bottom, 'Mapbox logo sits above category bar').toBeLessThanOrEqual(obstacleBox.top + 1);
    }
  }

  return geometry;
}