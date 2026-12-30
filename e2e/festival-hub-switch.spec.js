import { test, expect } from './fixtures.js';
import { FESTIVAL_HUB_SWITCH_TABS } from '../src/shared/navigation/festivalHubSwitchTabs.js';

const HUB_PATHS = [
  { path: '/korea', tab: 'festival', heading: /^(한국의 축제|Korea festivals)$/i },
  {
    path: '/world-events',
    tab: 'worldEvents',
    heading: /^(세계 행사 일정|World events)$/i,
  },
  {
    path: '/korea/theme/scenic',
    tab: 'scenic',
    heading: /^(한국의 명승|Korea scenic sites)$/i,
  },
  {
    path: '/korea/theme/courses',
    tab: 'courses',
    heading: /^(여행코스|Travel routes)$/i,
  },
];

function pageTitleHeading(page, pattern) {
  return page.getByRole('heading', { level: 1, name: pattern });
}

async function waitHubSwitch(page) {
  const nav = page.getByTestId('festival-hub-switch');
  await expect(nav).toBeVisible({ timeout: 120_000 });
  return nav;
}

async function expectCurrentTab(page, tabId) {
  const link = page.locator(`[data-festival-hub-tab="${tabId}"]`);
  await expect(link).toHaveAttribute('aria-current', 'page');
  for (const tab of FESTIVAL_HUB_SWITCH_TABS) {
    if (tab.id === tabId) continue;
    await expect(page.locator(`[data-festival-hub-tab="${tab.id}"]`)).not.toHaveAttribute(
      'aria-current',
      'page',
    );
  }
}

async function captureHubHeader(page, testInfo, slug) {
  const width = testInfo.project.use.viewport?.width ?? 390;
  await page.screenshot({
    path: `/opt/cursor/artifacts/ib03-${slug}-${testInfo.project.name}-header.png`,
    clip: { x: 0, y: 0, width, height: Math.min(220, testInfo.project.use.viewport?.height ?? 844) },
  });
}

async function assertSwitchFitsOneRow(page) {
  const metrics = await page.getByTestId('festival-hub-switch').evaluate((el) => {
    const rect = el.getBoundingClientRect();
    const links = [...el.querySelectorAll('a[data-festival-hub-tab]')];
    const tops = links.map((a) => a.getBoundingClientRect().top);
    const maxBottom = Math.max(...links.map((a) => a.getBoundingClientRect().bottom));
    return {
      navWidth: el.clientWidth,
      navScrollWidth: el.scrollWidth,
      navHeight: rect.height,
      topSpread: Math.max(...tops) - Math.min(...tops),
      maxBottom,
      navTop: rect.top,
    };
  });
  expect(metrics.navScrollWidth, 'switch row should not overflow horizontally').toBeLessThanOrEqual(
    metrics.navWidth + 1,
  );
  expect(metrics.topSpread, 'all tabs on one row').toBeLessThan(2);
  expect(metrics.navHeight, 'compact single-line nav').toBeLessThan(48);
  return metrics;
}

async function assertNoOverlapWithHeaderActions(page) {
  const overlap = await page.evaluate(() => {
    const nav = document.querySelector('[data-testid="festival-hub-switch"]');
    if (!nav) return { ok: false, reason: 'missing nav' };
    const navRect = nav.getBoundingClientRect();
    const header = nav.closest('header');
    if (!header) return { ok: false, reason: 'missing header' };
    const actionButtons = [...header.querySelectorAll('button, a[href]')].filter((el) => {
      if (el.closest('[data-testid="festival-hub-switch"]')) return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    });
    let worst = 0;
    for (const el of actionButtons) {
      const r = el.getBoundingClientRect();
      const xOverlap = Math.max(0, Math.min(navRect.right, r.right) - Math.max(navRect.left, r.left));
      const yOverlap = Math.max(0, Math.min(navRect.bottom, r.bottom) - Math.max(navRect.top, r.top));
      worst = Math.max(worst, xOverlap * yOverlap);
    }
    return { ok: worst < 1, worstOverlapPx2: worst, navBottom: navRect.bottom };
  });
  expect(overlap.ok, JSON.stringify(overlap)).toBeTruthy();
}

test.describe('Festival hub switch — navigation', () => {
  test('four-way hub links and browser back', async ({ page }, testInfo) => {
    await page.goto('/korea', { waitUntil: 'domcontentloaded' });
    await waitHubSwitch(page);
    await expect(pageTitleHeading(page, HUB_PATHS[0].heading)).toBeVisible({
      timeout: 120_000,
    });
    await expectCurrentTab(page, 'festival');

    for (let i = 1; i < HUB_PATHS.length; i += 1) {
      const dest = HUB_PATHS[i];
      await page.locator(`[data-festival-hub-tab="${dest.tab}"]`).click();
      await expect(page).toHaveURL(new RegExp(`${dest.path.replace(/\//g, '\\/')}`), {
        timeout: 60_000,
      });
      await waitHubSwitch(page);
      await expectCurrentTab(page, dest.tab);
    }

    await page.goBack();
    await expect(page).toHaveURL(/\/korea\/theme\/scenic/, { timeout: 60_000 });
    await expectCurrentTab(page, 'scenic');
  });
});

test.describe('Festival hub switch — header layout', () => {
  for (const hub of HUB_PATHS) {
    test(`${hub.path} header capture`, async ({ page }, testInfo) => {
      const slug = hub.path.replace(/^\//, '').replace(/\//g, '-') || 'korea';
      await page.goto(hub.path, { waitUntil: 'domcontentloaded' });
      await waitHubSwitch(page);
      await expect(pageTitleHeading(page, hub.heading)).toBeVisible({
        timeout: 120_000,
      });
      await expectCurrentTab(page, hub.tab);

      const width = testInfo.project.use.viewport?.width ?? 390;
      if (width <= 400) {
        await assertSwitchFitsOneRow(page);
        await assertNoOverlapWithHeaderActions(page);
      }
      await captureHubHeader(page, testInfo, slug);
    });
  }
});