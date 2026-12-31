import { test, expect } from './fixtures.js';

const ARTIFACT_DIR = '/opt/cursor/artifacts/gat39-r5';
const ARRIVAL_FOCUS_MS = 1500;
const TYPE_SAMPLE = '서울';

async function waitGlobe(page) {
  await expect(page.locator('.mapboxgl-canvas, canvas').first()).toBeVisible({ timeout: 120_000 });
}

function shortcutColumn(page) {
  const width = page.viewportSize()?.width ?? 390;
  const testId = width <= 600 ? 'home-mobile-shortcut-column' : 'home-desktop-shortcut-column';
  return page.locator(`[data-testid="${testId}"]:visible`);
}

function sitemapExpandPill(column) {
  return column.getByRole('button', {
    name: /바로가기 메뉴 펼치기|Expand quick links/i,
  });
}

async function expandSitemapMenu(page) {
  const column = shortcutColumn(page);
  const expand = sitemapExpandPill(column);
  await expect(expand).toBeVisible({ timeout: 60_000 });
  await expand.click();
  await expect(column.getByTestId('home-sitemap-menu')).toBeVisible({ timeout: 30_000 });
  return column;
}

async function expectSitemapExpandPillFocused(page) {
  const column = shortcutColumn(page);
  const pill = sitemapExpandPill(column);
  await expect(pill).toBeVisible({ timeout: 15_000 });
  await expect.poll(async () => pill.evaluate((el) => document.activeElement === el), {
    timeout: 5_000,
  }).toBe(true);
}

async function openExploreSearchFromMenu(page) {
  const column = await expandSitemapMenu(page);
  await column.getByTestId('home-sitemap-group-toggle-find').click();
  const link = column.getByRole('link', { name: /^여행지 검색$/ });
  await expect(link).toBeVisible({ timeout: 15_000 });
  await link.click();
  await expect(page).toHaveURL(/\/explore#gateo-sitemap-explore-search/, { timeout: 30_000 });
  return Date.now();
}

function exploreHeaderTestId(page) {
  const width = page.viewportSize()?.width ?? 390;
  return width <= 600 ? 'explore-header-mobile' : 'explore-header-desktop';
}

function visibleExploreSearchInput(page) {
  return page.getByTestId(exploreHeaderTestId(page)).getByTestId('explore-search-input');
}

async function readVisibleExploreSearchFocus(page) {
  const headerTestId = exploreHeaderTestId(page);
  return page.evaluate((id) => {
    const header = document.querySelector(`[data-testid="${id}"]`);
    const input = header?.querySelector('[data-testid="explore-search-input"]');
    if (!(input instanceof HTMLInputElement)) {
      return { ready: false, focused: false, value: '', activeTag: document.activeElement?.tagName || '' };
    }
    const headerVisible = header instanceof HTMLElement && getComputedStyle(header).display !== 'none';
    return {
      ready: headerVisible,
      focused: document.activeElement === input,
      value: input.value,
      activeTag: document.activeElement?.tagName || '',
      activeTestId: document.activeElement?.getAttribute?.('data-testid') || '',
    };
  }, headerTestId);
}

async function expectExploreSearchArrivalFocus(page, arrivedAt) {
  const input = visibleExploreSearchInput(page);
  const remaining = Math.max(1, ARRIVAL_FOCUS_MS - (Date.now() - arrivedAt));
  await expect.poll(async () => {
    const state = await readVisibleExploreSearchFocus(page);
    return state.ready && state.focused;
  }, { timeout: remaining }).toBe(true);
  expect(Date.now() - arrivedAt).toBeLessThanOrEqual(ARRIVAL_FOCUS_MS);

  await expect(input).toBeVisible();
  await page.keyboard.type(TYPE_SAMPLE);
  await expect(input).toHaveValue(TYPE_SAMPLE);
  const afterType = await readVisibleExploreSearchFocus(page);
  expect(afterType.focused).toBe(true);
  expect(afterType.value).toBe(TYPE_SAMPLE);
  await page.waitForTimeout(1000);
  const persisted = await readVisibleExploreSearchFocus(page);
  expect(persisted.focused).toBe(true);
  expect(persisted.value).toBe(TYPE_SAMPLE);
  await expect(input).toHaveValue(TYPE_SAMPLE);
}

async function clipViewport(page, fileName) {
  const { width = 390, height = 844 } = page.viewportSize() ?? {};
  await page.screenshot({
    path: `${ARTIFACT_DIR}/${fileName}`,
    clip: { x: 0, y: 0, width, height },
  });
}

test.describe('GAT-39 sitemap menu — 여행지 검색 포커스', () => {
  test('menu → explore hash focuses visible search and accepts typing', async ({ page }, testInfo) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await waitGlobe(page);
    const arrivedAt = await openExploreSearchFromMenu(page);
    await expectExploreSearchArrivalFocus(page, arrivedAt);
    const tag = testInfo.project.name.includes('1280') ? '1280' : '390';
    await clipViewport(page, `explore-search-focus-${tag}.png`);
  });
});

test.describe('GAT-39 sitemap menu — Esc 포커스 복원', () => {
  test('click open → Esc returns focus to collapsed pill', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await waitGlobe(page);
    await expandSitemapMenu(page);
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('home-sitemap-menu')).toHaveCount(0);
    await expectSitemapExpandPillFocused(page);
  });

  test('Enter open → Esc returns focus to collapsed pill', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await waitGlobe(page);
    const column = shortcutColumn(page);
    const pill = sitemapExpandPill(column);
    await expect(pill).toBeVisible({ timeout: 60_000 });
    await pill.focus();
    await page.keyboard.press('Enter');
    await expect(column.getByTestId('home-sitemap-menu')).toBeVisible({ timeout: 30_000 });
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('home-sitemap-menu')).toHaveCount(0);
    await expectSitemapExpandPillFocused(page);
  });
});

const SCENIC_HUB_HEADING = /^(한국의 명승|Korea scenic sites)$/i;
const SCENIC_CURATED_HEADING = /^(GATEO 선정 명소|GATEO curated spots)$/i;

async function expectScenicHubVisible(page) {
  await expect(page).toHaveURL(/\/korea\/theme\/scenic#korea-scenic-curated-heading/, {
    timeout: 60_000,
  });
  await expect(page.getByTestId('festival-hub-switch')).toBeVisible({ timeout: 120_000 });
  await expect(page.getByRole('heading', { level: 1, name: SCENIC_HUB_HEADING })).toBeVisible({
    timeout: 60_000,
  });
  const scenicTab = page.locator('[data-festival-hub-tab="scenic"]');
  await expect(scenicTab).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('heading', { name: SCENIC_CURATED_HEADING })).toBeVisible({
    timeout: 60_000,
  });
  await expect(page.getByRole('heading', { level: 1, name: /^(한국의 축제|Korea festivals)$/i })).toHaveCount(
    0,
  );
}

async function openKoreaScenicFromSitemapMenu(page) {
  const column = await expandSitemapMenu(page);
  const link = column
    .getByTestId('home-sitemap-group-panel-festival')
    .getByRole('link', { name: /^한국의 명승$/ });
  await expect(link).toBeVisible({ timeout: 15_000 });
  await expect(link).toHaveAttribute('href', /\/korea\/theme\/scenic#korea-scenic-curated-heading/);
  await Promise.all([
    page.waitForURL(/\/korea\/theme\/scenic#korea-scenic-curated-heading/, { timeout: 60_000 }),
    link.click(),
  ]);
}

test.describe('GAT-368 — 명승 딥링크', () => {
  test('직접 열기 /korea#gateo-sitemap-korea-scenic → 명승 탭', async ({ page }) => {
    await page.goto('/korea#gateo-sitemap-korea-scenic', { waitUntil: 'domcontentloaded' });
    await expectScenicHubVisible(page);
  });

  test('통합 메뉴 한국의 명승 → 명승 탭', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await waitGlobe(page);
    await openKoreaScenicFromSitemapMenu(page);
    await expectScenicHubVisible(page);
    await expect(page.locator('.mapboxgl-canvas, canvas').first()).toHaveCount(0);
  });
});

test.describe('GAT-39 sitemap menu — 묶음 Chevron', () => {
  test('collapsed vs expanded group icons', async ({ page }, testInfo) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await waitGlobe(page);
    const column = await expandSitemapMenu(page);
    const tag = testInfo.project.name.includes('1280') ? '1280' : '390';
    await expect(column.getByTestId('home-sitemap-group-panel-festival')).toBeVisible();
    await clipViewport(page, `accordion-festival-default-${tag}.png`);
    await column.getByTestId('home-sitemap-group-toggle-find').click();
    await expect(column.getByTestId('home-sitemap-group-panel-find')).toBeVisible();
    await clipViewport(page, `accordion-find-expanded-${tag}.png`);
  });
});
