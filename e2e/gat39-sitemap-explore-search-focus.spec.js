import { test, expect } from './fixtures.js';

const ARTIFACT_DIR = '/opt/cursor/artifacts/gat39-r4';

async function waitGlobe(page) {
  await expect(page.locator('.mapboxgl-canvas, canvas').first()).toBeVisible({ timeout: 120_000 });
}

function shortcutColumn(page) {
  const width = page.viewportSize()?.width ?? 390;
  const testId = width <= 600 ? 'home-mobile-shortcut-column' : 'home-desktop-shortcut-column';
  return page.locator(`[data-testid="${testId}"]:visible`);
}

async function expandSitemapMenu(page) {
  const column = shortcutColumn(page);
  const expand = column.getByRole('button', {
    name: /바로가기 메뉴 펼치기|Expand quick links/i,
  });
  await expect(expand).toBeVisible({ timeout: 60_000 });
  await expand.click();
  await expect(column.getByTestId('home-sitemap-menu')).toBeVisible({ timeout: 30_000 });
  return column;
}

async function openExploreSearchFromMenu(page) {
  const column = await expandSitemapMenu(page);
  await column.getByTestId('home-sitemap-group-toggle-find').click();
  const link = column.getByRole('link', { name: /^여행지 검색$/ });
  await expect(link).toBeVisible({ timeout: 15_000 });
  await link.click();
  await expect(page).toHaveURL(/\/explore#gateo-sitemap-explore-search/, { timeout: 30_000 });
}

function exploreHeaderTestId(page) {
  const width = page.viewportSize()?.width ?? 390;
  return width <= 600 ? 'explore-header-mobile' : 'explore-header-desktop';
}

function visibleExploreSearchInput(page) {
  return page.getByTestId(exploreHeaderTestId(page)).getByTestId('explore-search-input');
}

async function readExploreSearchFocusState(page) {
  const headerTestId = exploreHeaderTestId(page);
  return page.evaluate((id) => {
    const header = document.querySelector(`[data-testid="${id}"]`);
    const input = header?.querySelector('[data-testid="explore-search-input"]');
    if (!(input instanceof HTMLInputElement)) return 'missing';
    if (document.activeElement === input) return 'focused';
    const anchor = document.getElementById('gateo-sitemap-explore-search');
    if (anchor?.hasAttribute('data-gateo-sitemap-arrival-focus')) return 'highlight';
    return 'idle';
  }, headerTestId);
}

async function expectExploreSearchArrivalFocus(page) {
  const input = visibleExploreSearchInput(page);
  await expect(input).toBeVisible({ timeout: 60_000 });
  await expect.poll(() => readExploreSearchFocusState(page), { timeout: 15_000 }).not.toBe('idle');
  await expect.poll(() => readExploreSearchFocusState(page), { timeout: 15_000 }).not.toBe('missing');
}

async function clipViewport(page, fileName) {
  const { width = 390, height = 844 } = page.viewportSize() ?? {};
  await page.screenshot({
    path: `${ARTIFACT_DIR}/${fileName}`,
    clip: { x: 0, y: 0, width, height },
  });
}

test.describe('GAT-39 sitemap menu — 여행지 검색 포커스', () => {
  test('menu → explore hash focuses search or highlights field', async ({ page }, testInfo) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await waitGlobe(page);
    await openExploreSearchFromMenu(page);
    await expectExploreSearchArrivalFocus(page);
    const tag = testInfo.project.name.includes('1280') ? '1280' : '390';
    await clipViewport(page, `explore-search-focus-${tag}.png`);
  });
});

test.describe('GAT-39 sitemap menu — 묶음 Chevron', () => {
  test('collapsed vs expanded group icons', async ({ page }, testInfo) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await waitGlobe(page);
    const column = await expandSitemapMenu(page);
    const tag = testInfo.project.name.includes('1280') ? '1280' : '390';
    await clipViewport(page, `accordion-collapsed-${tag}.png`);
    await column.getByTestId('home-sitemap-group-toggle-find').click();
    await expect(column.getByTestId('home-sitemap-group-panel-find')).toBeVisible();
    await clipViewport(page, `accordion-find-expanded-${tag}.png`);
  });
});