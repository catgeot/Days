import { test, expect } from './fixtures.js';

const NOVEMBER_AT = '2026-11-25T03:00:00.000Z';

function keepMonthlyFlagOnHome() {
  const keep = (url) => {
    if (url == null) return url;
    try {
      const next = new URL(String(url), window.location.origin);
      if (next.pathname === '/' && !next.searchParams.has('home_monthly_switch')) {
        next.searchParams.set('home_monthly_switch', '1');
        return `${next.pathname}${next.search}${next.hash}`;
      }
    } catch {
      /* keep the original url */
    }
    return url;
  };
  const push = history.pushState.bind(history);
  const replace = history.replaceState.bind(history);
  history.pushState = (state, title, url) => push(state, title, keep(url));
  history.replaceState = (state, title, url) => replace(state, title, keep(url));
}

async function openMonthlyHome(page) {
  await page.clock.install({ time: new Date(NOVEMBER_AT) });
  await page.addInitScript(() => {
    localStorage.setItem('gateo_qa', '1');
    localStorage.setItem('gateo_mooni_intro_seen', '1');
  });
  await page.addInitScript(keepMonthlyFlagOnHome);
  await page.goto('/?home_monthly_switch=1', { waitUntil: 'domcontentloaded' });
}

test('browser back from a monthly card returns the cards, not the place summary', async ({ page }, testInfo) => {
  const width = testInfo.project.use.viewport?.width ?? 390;
  await openMonthlyHome(page);
  const card = page.getByTestId('home-watch-card');
  await expect(card).toBeVisible({ timeout: 60_000 });
  await expect(card).toHaveAttribute('data-monthly-placed', '1', { timeout: 60_000 });
  await expect(card).toHaveAttribute('data-month-key', '2026-11');
  await expect(page.locator('.mapboxgl-canvas')).toBeVisible();

  const link = page.locator('[data-testid="home-watch-slot-destination"] a').first();
  await expect(link).toHaveAttribute('href', /\/place\/kyoto\?monthly=2026-11/);
  if (width < 1280) await link.tap();
  else await link.click();

  await expect.poll(() => new URL(page.url()).pathname.startsWith('/place/')).toBe(true);
  await expect(page.getByRole('button', { name: '뒤로가기' })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId('home-monthly-scroller')).toHaveCount(0);

  await page.goBack();
  await expect.poll(() => new URL(page.url()).pathname).toBe('/');

  const cardAfter = page.getByTestId('home-watch-card');
  await expect(cardAfter).toBeVisible({ timeout: 30_000 });
  await expect(cardAfter).toHaveAttribute('data-monthly-placed', '1');
  await expect(cardAfter).toHaveAttribute('data-month-key', '2026-11');
  await expect(cardAfter).toContainText('11월 여행지');
  await expect(page.getByTestId('home-monthly-scroller')).toBeVisible();
  await expect(page.locator('[data-caption-role="name"]').first()).toContainText('교토');
  await expect(page.getByRole('button', { name: '써머리 닫기' })).toHaveCount(0);
  await expect(page.locator('.place-summary-card')).toHaveCount(0);
  await expect(cardAfter).toBeInViewport();
});
