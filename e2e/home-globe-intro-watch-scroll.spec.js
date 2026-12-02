import { test, expect } from './fixtures.js';

const DECEMBER_KST = '2026-12-02T03:00:00.000Z';

async function leftmostVisibleDestinationSlug(page) {
  return page.evaluate(() => {
    const scroller = document.querySelector('[data-testid="home-monthly-scroller"]')
      || document.querySelector('[data-testid="home-watch-row-scroller"]');
    if (!scroller) return null;
    const view = scroller.getBoundingClientRect();
    const items = [...scroller.querySelectorAll('li[data-slot-type="destination"]')];
    for (const li of items) {
      const rect = li.getBoundingClientRect();
      if (rect.right <= view.left + 1) continue;
      if (rect.left >= view.right - 1) continue;
      return {
        slug: li.getAttribute('data-slug'),
        scrollLeft: scroller.scrollLeft,
      };
    }
    return { slug: null, scrollLeft: scroller.scrollLeft };
  });
}

test.describe('home globe intro watch scroll', () => {
  test('reorder pins vienna as the leftmost visible monthly card at 390', async ({ page }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'webkit-theme-monthly-390',
      'globe intro monthly scroll QA is WebKit 390 only',
    );
    const width = testInfo.project.use.viewport?.width ?? 390;
    const height = testInfo.project.use.viewport?.height ?? 844;
    test.skip(width !== 390 || height !== 844, 'requires 390x844');

    await page.clock.install({ time: new Date(DECEMBER_KST) });
    await page.addInitScript(() => {
      try {
        localStorage.removeItem('gateo_globe_intro_seen_v1');
        localStorage.removeItem('gateo:home-watch-card:dismissed-until');
      } catch {
        /* ignore */
      }
    });
    await page.goto('/?globe_intro=1&home_monthly_switch=1', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('home-watch-card')).toBeVisible({ timeout: 60_000 });
    await expect(page.getByTestId('home-monthly-scroller')).toBeVisible({ timeout: 60_000 });

    await expect
      .poll(() => page.evaluate(() => Boolean(window.__gateoGlobeIntroWatchQa?.setArrivalSlug)))
      .toBe(true);

    await page.getByTestId('home-monthly-scroller').evaluate((el) => {
      el.scrollLeft = 114;
    });

    await page.evaluate(() => {
      window.__gateoGlobeIntroWatchQa.setArrivalSlug('vienna');
    });

    await expect.poll(async () => leftmostVisibleDestinationSlug(page), { timeout: 30_000 }).toMatchObject({
      slug: 'vienna',
    });
    const { scrollLeft } = await leftmostVisibleDestinationSlug(page);
    expect(scrollLeft, 'intro reorder must reset horizontal scroll').toBeLessThanOrEqual(4);
  });
});