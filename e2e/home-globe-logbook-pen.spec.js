import { test, expect } from './fixtures.js';

function trackPageErrors(page) {
  const errors = [];
  page.on('pageerror', (err) => errors.push(String(err)));
  return errors;
}

async function mockExternal(page) {
  await page.route(/mapbox\.com|example\.supabase\.co/i, (route) => {
    const url = route.request().url();
    const body = url.includes('/rest/') ? '[]' : '{}';
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body,
    });
  });
}

test('390 pen opens LogBook and does not surface the reels chip', async ({ page }) => {
  const errors = trackPageErrors(page);
  await mockExternal(page);
  await page.goto('/?social_links=1&social_reels=1', { waitUntil: 'domcontentloaded' });

  const pen = page.getByTestId('home-globe-logbook');
  await expect(pen).toBeVisible({ timeout: 30_000 });
  await expect(pen).toHaveAttribute('href', '/blog');

  const chip = page.locator('[data-testid="home-social-entry-link"]:visible');
  await expect(chip).toBeVisible();
  await expect(chip).toHaveAttribute('href', '/social');
  await expect(chip).toHaveText('릴스에 나온 곳');

  const expand = page.getByRole('button', { name: /바로가기 메뉴 펼치기|Expand quick links/i });
  await expect(expand).toBeVisible();
  const targets = await page.evaluate(() => {
    function owns(el) {
      const rect = el.getBoundingClientRect();
      const top = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
      return Boolean(top && el.contains(top));
    }
    return {
      quickLink: owns(document.querySelector('button[title="바로가기 메뉴 펼치기"]')),
      chip: owns(document.querySelector('[data-testid="home-social-entry-link"]')),
    };
  });
  expect(targets.quickLink).toBe(true);
  expect(targets.chip).toBe(true);

  const hit = await page.evaluate(() => {
    const penEl = document.querySelector('[data-testid="home-globe-logbook"]');
    const chipEl = document.querySelector('[data-testid="home-social-entry-link"]');
    const column = document.querySelector('[data-testid="home-mobile-shortcut-column"]');
    const rect = penEl.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const top = document.elementFromPoint(cx, cy);
    const chipRect = chipEl.getBoundingClientRect();
    const chipCoversPen = cx >= chipRect.left && cx <= chipRect.right
      && cy >= chipRect.top && cy <= chipRect.bottom;
    return {
      penOwnsHit: Boolean(top && penEl.contains(top)),
      columnOwnsHit: Boolean(top && column.contains(top)),
      chipCoversPen,
    };
  });
  expect(hit.penOwnsHit).toBe(true);
  expect(hit.columnOwnsHit).toBe(false);
  expect(hit.chipCoversPen).toBe(false);

  await page.screenshot({
    path: '/opt/cursor/artifacts/home-pen-logbook-390-home.png',
    clip: { x: 0, y: 0, width: 390, height: 844 },
  });

  await pen.click();
  await expect(page).toHaveURL(/\/blog$/, { timeout: 30_000 });
  await expect(page.locator('[data-testid="home-social-entry-link"]:visible')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: /LogBook|로그북/ })).toBeVisible({ timeout: 30_000 });

  await page.screenshot({
    path: '/opt/cursor/artifacts/home-pen-logbook-390-logbook.png',
    clip: { x: 0, y: 0, width: 390, height: 844 },
  });

  const removeChild = errors.filter((entry) => /removeChild/i.test(entry));
  expect(removeChild, removeChild.join('\n')).toHaveLength(0);
});

test('390 reels chip still opens /social on its own', async ({ page }) => {
  await mockExternal(page);
  await page.goto('/?social_links=1&social_reels=1', { waitUntil: 'domcontentloaded' });
  const chip = page.locator('[data-testid="home-social-entry-link"]:visible');
  await expect(chip).toBeVisible({ timeout: 30_000 });
  await chip.click();
  await expect(page).toHaveURL(/\/social$/, { timeout: 30_000 });
  await expect(page.getByRole('heading', { name: /릴스·게시물에 나온 곳/ })).toBeVisible({ timeout: 30_000 });
});
