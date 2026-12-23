import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, expect } from '@playwright/test';

const TOOLKIT_ROWS = JSON.parse(
  readFileSync(
    join(dirname(fileURLToPath(import.meta.url)), 'fixtures/planner-related-spots-toolkit-rows.json'),
    'utf8',
  ),
);

const PARTNER_HOST =
  /myrealtrip\.com|myrealt\.rip|klook\.com|trip\.com|getyourguide\.com|12go\.asia|airalo\.|holafly\.|tiqets\.|bounce\.com|bikesbooking\.|directferries\./i;

async function stubPartnerNoise(page) {
  await page.route('**/*', (route) => {
    const url = route.request().url();
    let host = '';
    try {
      host = new URL(url).hostname;
    } catch {
      return route.continue();
    }
    if (PARTNER_HOST.test(host) || /gemini-proxy|generativelanguage\.googleapis/i.test(url)) {
      return route.abort();
    }
    return route.continue();
  });

  await page.route('https://example.supabase.co/**', async (route) => {
    const rawUrl = decodeURIComponent(route.request().url());
    if (rawUrl.includes('place_toolkit')) {
      const slug = Object.keys(TOOLKIT_ROWS).find((key) => rawUrl.includes(key));
      const row = slug ? TOOLKIT_ROWS[slug] : null;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(row ? [row] : []),
      });
      return;
    }
    const method = route.request().method();
    if (method === 'GET' || method === 'HEAD') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: '[]',
      });
      return;
    }
    await route.fulfill({ status: 204, body: '' });
  });
}

async function plannerStageTabList(page) {
  const tablist = page
    .locator('[data-planner-scroll-root]')
    .getByRole('tablist')
    .filter({ has: page.getByRole('tab', { name: /필수/ }) })
    .first();
  await expect(tablist).toBeVisible({ timeout: 90_000 });
  return tablist;
}

async function tabRowBottom(page) {
  const tablist = await plannerStageTabList(page);
  return tablist.evaluate((el) => el.getBoundingClientRect().bottom);
}

async function openPlanner(page, slug) {
  await page.goto(`/place/${slug}/planner?lang=ko`, { waitUntil: 'domcontentloaded' });
  await expect(
    page.locator('[data-planner-scroll-root]').getByRole('tab', { name: /필수/ }).first(),
  ).toBeVisible({ timeout: 90_000 });
  await page.evaluate(() => {
    try {
      window.scrollTo(0, 0);
    } catch {
      /* ignore */
    }
  });
}

test.describe('Planner stage tabs — related region fold @mocked', () => {
  test.beforeEach(async ({ page }) => {
    await stubPartnerNoise(page);
    await page.addInitScript(() => {
      try {
        window.sessionStorage.setItem('gateo_qa', '1');
      } catch {
        /* ignore */
      }
    });
  });

  test('Fukuoka — stage tab row fits first screen (390)', async ({ page }, testInfo) => {
    test.skip(!testInfo.project.name.includes('390'), '390 viewport only');
    const height = testInfo.project.use.viewport?.height ?? 844;
    await openPlanner(page, 'fukuoka');
    await expect(page.getByTestId('related-spots-region')).toBeVisible();
    await expect(page.getByTestId('related-spots-mobile-toggle')).toBeVisible();
    await expect(page.getByTestId('related-spots-region')).toContainText('구마모토');
    await expect(page.getByTestId('related-spots-region')).toContainText('나가사키');
    const bottom = await tabRowBottom(page);
    expect(bottom).toBeLessThan(height);
  });

  test('Fukuoka — stage tab row fits first screen (360)', async ({ page }, testInfo) => {
    test.skip(!testInfo.project.name.includes('360'), '360 viewport only');
    const height = testInfo.project.use.viewport?.height ?? 780;
    await openPlanner(page, 'fukuoka');
    const bottom = await tabRowBottom(page);
    expect(bottom).toBeLessThan(height);
  });

  test('Fukuoka — expand toggle restores full region block', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name.includes('1280'), 'mobile only');
    await openPlanner(page, 'fukuoka');
    const toggle = page.getByTestId('related-spots-mobile-toggle').first();
    await toggle.click();
    await expect(page.getByText('같은 권역이지만 관문 공항·일정이 다릅니다')).toBeVisible();
    await expect(
      page.locator('[data-testid="related-spots-region"] a[href*="/place/kumamoto/planner"]').first(),
    ).toBeVisible();
  });

  test('Paris — no region card; tab row unchanged', async ({ page }, testInfo) => {
    const height = testInfo.project.use.viewport?.height ?? 844;
    await openPlanner(page, 'paris');
    await expect(page.getByTestId('related-spots-region')).toHaveCount(0);
    const bottom = await tabRowBottom(page);
    expect(bottom).toBeLessThan(height);
    if (testInfo.project.name.includes('390')) {
      expect(bottom).toBeGreaterThan(240);
      expect(bottom).toBeLessThan(700);
    }
  });

  test('Busan — no region card; tab row unchanged', async ({ page }, testInfo) => {
    const height = testInfo.project.use.viewport?.height ?? 844;
    await openPlanner(page, 'busan');
    await expect(page.getByTestId('related-spots-region')).toHaveCount(0);
    const bottom = await tabRowBottom(page);
    expect(bottom).toBeLessThan(height);
  });

  test('Fukuoka 1280 — full region block without mobile toggle', async ({ page }, testInfo) => {
    test.skip(!testInfo.project.name.includes('1280'), 'desktop only');
    await openPlanner(page, 'fukuoka');
    await expect(page.getByText('같은 권역이지만 관문 공항·일정이 다릅니다')).toBeVisible();
    await expect(page.getByTestId('related-spots-mobile-toggle')).toHaveCount(0);
    const bottom = await tabRowBottom(page);
    expect(bottom).toBeLessThan(900);
  });

  test('planner keeps a short footer notice and collapsed visited agencies', async ({ page }) => {
    await openPlanner(page, 'paris');
    await expect(page.getByText('하이브리드 정보 안내')).toHaveCount(0);
    const agenciesToggle = page.getByTestId('planner-visited-agencies-toggle');
    await expect(agenciesToggle).toBeVisible();
    await expect(agenciesToggle).toHaveAttribute('aria-expanded', 'false');
    await expect(agenciesToggle).toContainText('방문한 여행사');
    await expect(page.locator('#planner-connected-agencies')).toHaveCount(0);

    const notice = page.getByTestId('planner-hybrid-notice');
    await notice.scrollIntoViewIfNeeded();
    await expect(notice).toBeVisible();
    await expect(notice).toHaveText('일부 링크는 제휴광고이며, AI가 만든 팁은 시기에 따라 달라질 수 있습니다.');

    await agenciesToggle.click();
    await expect(agenciesToggle).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('#planner-connected-agencies')).toBeVisible();
    await agenciesToggle.click();
    await expect(agenciesToggle).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('#planner-connected-agencies')).toHaveCount(0);
  });
});