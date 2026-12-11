// 검색 결과 카드 — 세로 드래그는 스크롤만, 짧은 탭만 장소로 이동 (iPhone Safari 회귀)
import { mkdirSync } from 'node:fs';
import { test, expect } from './fixtures.js';
import { installExploreClarkSearchMock, seedClarkSearchChrome } from './explore-clark-search-mock.js';

function shotPath(name) {
  const preferred = '/opt/cursor/artifacts';
  try {
    mkdirSync(preferred, { recursive: true });
    return `${preferred}/${name}`;
  } catch {
    const fallback = 'test-results/search-scroll-tap';
    mkdirSync(fallback, { recursive: true });
    return `${fallback}/${name}`;
  }
}

async function openClarkResults(page) {
  await page.goto('/explore?lang=ko', { waitUntil: 'domcontentloaded' });
  const input = page.getByRole('textbox', { name: /예: 속초|e\.g\. Sokcho/i }).first();
  await expect(input).toBeVisible({ timeout: 60_000 });
  await input.fill('클락');
  await input.press('Enter');
  const city = page.locator('[data-search-result-card][data-search-result-name="클락"]');
  const clarksdale = page.locator('[data-search-result-card][data-search-result-name="클락스데일"]');
  await expect(city).toBeVisible({ timeout: 30_000 });
  await expect(clarksdale).toBeVisible();
  await expect(page.locator('[data-search-result-name="클락스토어"]')).toHaveCount(0);
  await expect(page.locator('[data-search-result-name="카페 오 클락"]')).toHaveCount(0);
  await expect(page.locator('[data-search-result-count]')).toHaveText('검색 결과 2건');
  await expect(page.locator('[data-search-result-count]')).toHaveAttribute('data-search-result-count', '2');
  await expect(page.locator('[data-search-mooni-row]')).toHaveCount(0);
  return { city, clarksdale };
}

async function verticalTouchDrag(page, locator, dy) {
  const box = await locator.boundingBox();
  expect(box).toBeTruthy();
  const x = Math.round(box.x + Math.min(box.width / 2, box.width - 8));
  const y = Math.round(box.y + Math.min(Math.max(box.height * 0.35, 12), box.height - 8));
  const viewport = page.viewportSize();
  const maxY = Math.max(20, (viewport?.height || 800) - 12);
  const targetY = Math.max(12, Math.min(y + dy, maxY));
  expect(Math.abs(targetY - y)).toBeGreaterThan(10);
  const client = await page.context().newCDPSession(page);
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x, y, id: 0 }],
  });
  const steps = 8;
  for (let i = 1; i <= steps; i += 1) {
    const nextY = y + ((targetY - y) * i) / steps;
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x, y: nextY, id: 0 }],
    });
  }
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchEnd',
    touchPoints: [],
  });
  await client.detach();
}

async function scrollMetrics(page) {
  return page.locator('.modal-scroll-area').evaluate((el) => ({
    top: el.scrollTop,
    overflow: el.scrollHeight - el.clientHeight,
  }));
}

test.describe('explore search scroll does not open a result', () => {
  test.beforeEach(async ({ context }) => {
    await seedClarkSearchChrome(context);
    await installExploreClarkSearchMock(context);
  });

  test('세로 드래그는 목록만 움직이고 짧은 탭은 클락으로 이동', async ({ page }) => {
    const { city, clarksdale } = await openClarkResults(page);
    const width = page.viewportSize()?.width || 0;
    const shot = shotPath(width <= 400 ? 'search-clark-390.png' : 'search-clark-1280.png');
    if (width <= 400) {
      await page.screenshot({ path: shot, clip: { x: 0, y: 0, width: 390, height: 844 } });
    } else {
      await page.screenshot({ path: shot });
    }

    const before = await scrollMetrics(page);
    await verticalTouchDrag(page, city, -160);
    await page.waitForTimeout(800);
    await expect(page).toHaveURL(/\/explore/);
    await expect(city).toBeVisible();
    await expect(clarksdale).toBeVisible();
    const afterDrag = await scrollMetrics(page);
    if (before.overflow > 80) {
      expect(afterDrag.top).toBeGreaterThan(before.top + 8);
    }

    const more = city.locator('[data-search-result-more]');
    await expect(more).toBeVisible();
    await verticalTouchDrag(page, more, -120);
    await page.waitForTimeout(400);
    await expect(page).toHaveURL(/\/explore/);
    await expect(city).toBeVisible();

    await verticalTouchDrag(page, clarksdale, -140);
    await page.waitForTimeout(400);
    await expect(page).toHaveURL(/\/explore/);
    await expect(clarksdale).toBeVisible();

    await city.tap();
    await expect(page).toHaveURL(/\/place\/clark(?:\/|$|\?)/, { timeout: 30_000 });
    await expect(page.getByText('팜팡가').filter({ visible: true }).first()).toBeVisible({ timeout: 30_000 });
  });

  test('MOONi 행과 검색 칩도 세로 드래그로는 열리지 않고 짧은 탭으로 열린다', async ({ page }) => {
    await openClarkResults(page);

    const chip = page.locator('[data-search-quick-chip="searches"]:visible');
    await expect(chip).toBeVisible();
    await verticalTouchDrag(page, chip, -100);
    await page.waitForTimeout(500);
    await expect(page.locator('[data-quick-section-popover]')).toHaveCount(0);
    await expect(page).toHaveURL(/\/explore/);

    await chip.tap();
    await expect(page.locator('[data-quick-section-popover]')).toBeVisible({ timeout: 30_000 });
    await chip.tap();
    await expect(page.locator('[data-quick-section-popover]')).toHaveCount(0);

    const input = page.getByRole('textbox', { name: /예: 속초|e\.g\. Sokcho/i }).first();
    await input.fill('클락스데일');
    await input.press('Enter');
    const mooni = page.locator('[data-search-mooni-row]');
    await expect(page.getByRole('heading', { name: /클락스데일/ })).toContainText('도시·명소·여행지');
    await expect(page.locator('[data-search-result-name="클락스데일"]')).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('[data-search-result-name="클락스데일 박물관"]')).toBeVisible();
    await expect(page.locator('[data-search-result-count]')).toHaveText('검색 결과 2건');
    await expect(mooni).toBeVisible();
    await verticalTouchDrag(page, mooni, -140);
    await page.waitForTimeout(800);
    await expect(page).toHaveURL(/\/explore/);
    await expect(mooni).toBeVisible();
    await expect(page.locator('[data-testid="mooni-chat-main-header"]')).toHaveCount(0);

    await mooni.tap();
    await expect(page).not.toHaveURL(/\/explore/, { timeout: 30_000 });
    await expect(page.locator('[data-testid="mooni-chat-main-header"]')).toBeVisible({ timeout: 30_000 });
  });
});
