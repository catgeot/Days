// GAT-206 — /explore 모바일·데스크톱 상단: X + 검색바 한 줄 (테마/대륙 토글 없음)
import { test, expect } from './fixtures.js';
import { EXPLORE_MONTHLY_PICKER_FIXTURE_NOW } from '../src/pages/Home/lib/exploreMonthlyPickerFixture.js';

test.use({ ignoreHTTPSErrors: true });

const HANGUL = /[\u3131-\u318e\uac00-\ud7a3]/;
const monthlySection = (page) => page.getByTestId('explore-v2-monthly-section');
const exploreScrollArea = (page) => page.locator('.modal-scroll-area').first();

async function openExplore(page, width, height, lang = 'ko') {
  await page.setViewportSize({ width, height });
  await page.goto(`/explore?lang=${lang}`, { waitUntil: 'domcontentloaded', timeout: 90_000 });
  await expect(exploreScrollArea(page)).toBeVisible({ timeout: 45_000 });
}

function expectHeightNear40(box, label) {
  expect(box, label).toBeTruthy();
  expect(box.height, `${label} height`).toBeGreaterThanOrEqual(39);
  expect(box.height, `${label} height`).toBeLessThanOrEqual(41);
}

function expectControl40Px(box, label) {
  expectHeightNear40(box, label);
  expect(box.width, `${label} width`).toBeGreaterThanOrEqual(39);
  expect(box.width, `${label} width`).toBeLessThanOrEqual(41);
}

function expectHeightsAligned(heights, maxDelta = 2) {
  const base = heights[0];
  for (let i = 1; i < heights.length; i += 1) {
    expect(Math.abs(base - heights[i]), `height delta index ${i}`).toBeLessThanOrEqual(maxDelta);
  }
}

async function scrollExploreShowScrollTop(page) {
  await exploreScrollArea(page).evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  await page.waitForFunction(() => {
    const el = document.querySelector('[data-testid="explore-scroll-to-top"]');
    return el && !el.classList.contains('pointer-events-none');
  });
  await page.waitForTimeout(300);
}

test.describe('explore topbar — close + search one row', () => {
  test('390 — X, ☰ and search share top row; controls 40px aligned', async ({ page }) => {
    await openExplore(page, 390, 844);

    await expect(page.getByRole('button', { name: /대륙별|테마별/ })).toHaveCount(0);

    const header = page.getByTestId('explore-header-mobile');
    const closeIcon = header.getByTestId('explore-header-close-icon');
    const menu = header.getByTestId('gateo-sitemap-menu-trigger');
    const searchForm = header.locator('[data-search-bar-anchor] form');
    await expect(closeIcon).toBeVisible();
    await expect(menu).toBeVisible();
    await expect(searchForm).toBeVisible();

    const closeBox = await closeIcon.boundingBox();
    const menuBox = await menu.boundingBox();
    const searchBox = await searchForm.boundingBox();
    expectControl40Px(closeBox, 'close');
    expectControl40Px(menuBox, 'menu');
    expectHeightNear40(searchBox, 'search');
    expectHeightsAligned([closeBox.height, menuBox.height, searchBox.height]);
    expect(Math.abs(closeBox.y - searchBox.y)).toBeLessThanOrEqual(4);
    expect(searchBox.x).toBeGreaterThan(menuBox.x + menuBox.width - 4);
    expect(searchBox.x + searchBox.width).toBeLessThanOrEqual(374);
  });

  test('390 — focus search does not overlap close', async ({ page }) => {
    await openExplore(page, 390, 844);
    const header = page.getByTestId('explore-header-mobile');
    const close = header.getByTestId('explore-header-close');
    const input = header.locator('[data-search-bar-anchor] input');
    await input.click();
    await expect(input).toBeFocused();
    expect(await page.evaluate(() => window.scrollX)).toBe(0);
    await expect(close).toBeVisible();

    const closeBox = await close.boundingBox();
    const inputBox = await input.boundingBox();
    expect(closeBox).toBeTruthy();
    expect(inputBox).toBeTruthy();
    const overlapX = Math.min(closeBox.x + closeBox.width, inputBox.x + inputBox.width) - Math.max(closeBox.x, inputBox.x);
    expect(overlapX).toBeLessThanOrEqual(2);
  });

  test('1280 — desktop header keeps horizontal close + search (main layout unchanged)', async ({ page }) => {
    await openExplore(page, 1280, 800);
    const header = page.getByTestId('explore-header-desktop');
    const closeIcon = header.getByTestId('explore-header-close-icon');
    const menu = header.getByTestId('gateo-sitemap-menu-trigger');
    const close = header.getByTestId('explore-header-close');
    const searchForm = header.locator('[data-search-bar-anchor] form');
    await expect(close).toBeVisible();
    await expect(closeIcon).toBeVisible();
    await expect(menu).toBeVisible();
    await expect(searchForm).toBeVisible();

    const closeIconBox = await closeIcon.boundingBox();
    const menuBox = await menu.boundingBox();
    const closeBox = await close.boundingBox();
    const searchBox = await searchForm.boundingBox();
    expectControl40Px(closeIconBox, 'close icon');
    expectControl40Px(menuBox, 'menu');
    expectHeightNear40(searchBox, 'search');
    expectHeightsAligned([closeIconBox.height, menuBox.height, searchBox.height]);
    expect(closeBox.height).toBeGreaterThanOrEqual(39);
    expect(closeBox.height).toBeLessThanOrEqual(41);
    expect(Math.abs(closeBox.height - searchBox.height)).toBeLessThanOrEqual(2);
    expect(searchBox.x).toBeGreaterThan(closeBox.x + closeBox.width - 4);
    const rowOverlap =
      searchBox.y < closeBox.y + closeBox.height
      && searchBox.y + searchBox.height > closeBox.y;
    expect(rowOverlap).toBe(true);
  });
});

test.describe('explore monthly — en labels & scroll-top clearance @gat206', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: EXPLORE_MONTHLY_PICKER_FIXTURE_NOW });
  });

  test('ko 390 — Sapporo title uses 삿포로 (not 샷포로)', async ({ page }) => {
    await openExplore(page, 390, 844, 'ko');
    const section = monthlySection(page);
    await expect(section).toBeVisible({ timeout: 45_000 });
    await section.scrollIntoViewIfNeeded();
    const sapporo = section.getByTestId('explore-v2-monthly-card-sapporo');
    await expect(sapporo.locator('h3')).toHaveText(/^삿포로$/);
    await expect(sapporo.locator('h3')).not.toHaveText(/샷포로/);
    const title = await sapporo.locator('h3').innerText();
    expect(title.includes('샷')).toBe(false);
    expect([...title].map((c) => c.codePointAt(0))).toContain(0xc0bf);
  });

  test('en 390 — December pick card titles are not Korean', async ({ page }) => {
    await openExplore(page, 390, 844, 'en');
    const section = monthlySection(page);
    await expect(section).toBeVisible({ timeout: 45_000 });
    await section.scrollIntoViewIfNeeded();

    const sapporo = section.getByTestId('explore-v2-monthly-card-sapporo');
    await expect(sapporo.locator('h3')).toHaveText(/Sapporo/i);
    await expect(sapporo.locator('h3')).not.toHaveText(HANGUL);
    await expect(sapporo.locator('h3')).not.toHaveText(/샷포로/);
    await expect(sapporo.getByText(/Japan/i)).toBeVisible();
  });

  test('en 390 — monthly heading and picker tabs use month names', async ({ page }) => {
    await openExplore(page, 390, 844, 'en');
    const section = monthlySection(page);
    await expect(section).toBeVisible({ timeout: 45_000 });
    await section.scrollIntoViewIfNeeded();
    const heading = section.getByTestId('explore-v2-monthly-heading');
    await expect(heading).toHaveText(/^December destinations$/i);
    await expect(heading).not.toHaveText(/\b12 destinations\b/);
    const picker = page.getByTestId('explore-v2-monthly-picker');
    await expect(picker).toBeVisible();
    await expect(picker).toContainText('Dec');
    await expect(picker).toContainText('Preview January');
    await expect(picker.getByRole('button', { name: /^12$/ })).toHaveCount(0);
    await page.getByTestId('explore-v2-monthly-picker-2027-01').click();
    await expect(heading).toHaveText(/^Preview January destinations$/i);
  });

  test('390 — ko explore pins lang=ko on monthly place (en browser locale)', async ({ browser }) => {
    const context = await browser.newContext({
      locale: 'en-US',
      timezoneId: 'Asia/Seoul',
      viewport: { width: 390, height: 844 },
      ignoreHTTPSErrors: true,
    });
    await context.addInitScript(() => {
      try {
        window.sessionStorage.setItem('gateo_qa', '1');
      } catch {
        /* ignore */
      }
    });
    const page = await context.newPage();
    await page.clock.install({ time: EXPLORE_MONTHLY_PICKER_FIXTURE_NOW });
    await openExplore(page, 390, 844, 'ko');
    const sapporo = monthlySection(page).getByTestId('explore-v2-monthly-card-sapporo');
    await expect(sapporo).toBeVisible({ timeout: 45_000 });
    await expect(sapporo).toHaveAttribute('href', /lang=ko/);
    await sapporo.click();
    await expect(page).toHaveURL(/\/place\/sapporo.*lang=ko/, { timeout: 60_000 });
    await context.close();
  });

  test('390 ko/en — document fits 390px; guide wraps; trending row visible', async ({ page }) => {
    for (const lang of ['ko', 'en']) {
      await openExplore(page, 390, 844, lang);
      const header = page.getByTestId('explore-header-mobile');
      const overflow = await page.evaluate(() => ({
        scrollWidth: Math.max(
          document.documentElement.scrollWidth,
          document.body?.scrollWidth || 0,
        ),
      }));
      expect(overflow.scrollWidth, `scrollWidth (${lang})`).toBeLessThanOrEqual(390);
      const searchForm = header.locator('[data-search-bar-anchor] form');
      const searchBox = await searchForm.boundingBox();
      expect(searchBox.x + searchBox.width, `search right (${lang})`).toBeLessThanOrEqual(374);
      const guide = header.locator('p').filter({ hasText: /.+/ }).first();
      await expect(guide).toBeVisible();
      const guideBox = await guide.boundingBox();
      expect(guideBox.height, `guide height (${lang})`).toBeGreaterThan(26);
      await expect(page.getByTestId('explore-trending-chips-row')).toBeVisible({ timeout: 60_000 });
      const metric = header.getByText(/누적|Popular|popularity|trending/i).first();
      await expect(metric).toBeVisible();
    }
  });

  test('390 ko — scroll-to-top sits ≥8px above monthly pill', async ({ page }) => {
    await openExplore(page, 390, 844, 'ko');
    await monthlySection(page).scrollIntoViewIfNeeded();
    await exploreScrollArea(page).evaluate((el) => {
      el.scrollTop = Math.min(el.scrollHeight, el.scrollTop + 400);
    });
    await scrollExploreShowScrollTop(page);
    const pill = page.getByTestId('explore-v2-monthly-picker-pill');
    await expect(pill).toBeVisible({ timeout: 45_000 });
    const gap = await page.evaluate(() => {
      const btn = document.querySelector('[data-testid="explore-scroll-to-top"]');
      const pillEl = document.querySelector('[data-testid="explore-v2-monthly-picker-pill"]');
      if (!btn || !pillEl) return -999;
      const a = btn.getBoundingClientRect();
      const b = pillEl.getBoundingClientRect();
      return b.top - a.bottom;
    });
    expect(gap).toBeGreaterThanOrEqual(8);
    const overlapArea = await page.evaluate(() => {
      const btn = document.querySelector('[data-testid="explore-scroll-to-top"]');
      const pillEl = document.querySelector('[data-testid="explore-v2-monthly-picker-pill"]');
      if (!btn || !pillEl) return -1;
      const a = btn.getBoundingClientRect();
      const b = pillEl.getBoundingClientRect();
      const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (ox <= 0 || oy <= 0) return 0;
      return ox * oy;
    });
    expect(overlapArea).toBe(0);
  });

  test('390 ko/en — scroll-to-top does not cover Seoul monthly summary', async ({ page }) => {
    for (const lang of ['ko', 'en']) {
      await openExplore(page, 390, 844, lang);
      const section = monthlySection(page);
      await expect(section).toBeVisible({ timeout: 45_000 });
      const seoul = section.getByTestId('explore-v2-monthly-card-seoul');
      await seoul.scrollIntoViewIfNeeded();
      await scrollExploreShowScrollTop(page);

      const area = await page.evaluate(() => {
        const btn = document.querySelector('[data-testid="explore-scroll-to-top"]');
        const summary = document.querySelector(
          '[data-testid="explore-v2-monthly-card-seoul"] [data-testid="explore-v2-monthly-summary"]',
        );
        if (!btn || !summary) return 0;
        const a = btn.getBoundingClientRect();
        const b = summary.getBoundingClientRect();
        const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        const oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (ox <= 0 || oy <= 0) return 0;
        return ox * oy;
      });
      expect(area, `scroll-top overlap Seoul summary (${lang})`).toBe(0);
    }
  });
});