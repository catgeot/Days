import { test, expect } from './fixtures.js';

const FESTIVAL_ID = '507599';
const FESTIVAL_PATH = `/korea/?festival=${FESTIVAL_ID}`;
const SCENIC_PATH = '/korea/theme/scenic?hub=jongno&spot=cha-1351100670000';
const VIEWED_KEY = 'gateo:korea-festivals:v1:viewed';

const VIEWPORTS = [
  { label: '390', width: 390, height: 844 },
  { label: '1280', width: 1280, height: 800 },
];

function pathnameOf(url) {
  try {
    return new URL(url).pathname.replace(/\/$/, '') || '/';
  } catch {
    return '';
  }
}

async function dismissLocHintIfPresent(page) {
  const hint = page.getByText('위치 허용이 없어 전국 축제 리스트를 보여 드려요');
  if (!(await hint.isVisible().catch(() => false))) return;
  const close = hint
    .locator('xpath=ancestor::*[self::div or self::section][1]')
    .getByRole('button', { name: /^닫기$|^Close$/i })
    .first();
  if (await close.isVisible().catch(() => false)) {
    await close.click({ timeout: 3_000 }).catch(() => {});
  }
}

async function clickMoreCourses(page, sectionSelector) {
  const section = page.locator(sectionSelector);
  await expect(section).toBeAttached({ timeout: 90_000 });
  const button = section.getByRole('button', { name: /여행코스 더보기|More courses/i });
  await button.scrollIntoViewIfNeeded();
  await expect(button).toBeVisible({ timeout: 15_000 });
  await button.click();
}

async function expectCoursesPageStays(page) {
  await expect(page).toHaveURL(/\/korea\/theme\/courses(?:\?|$)/, { timeout: 15_000 });
  await expect(page.getByRole('heading', { name: /^(여행코스|Travel courses)$/i })).toBeVisible({
    timeout: 30_000,
  });
  await page.waitForTimeout(400);
  expect(pathnameOf(page.url())).toBe('/korea/theme/courses');
  expect(page.url()).not.toMatch(/\/korea\/?(?:\?|$)/);
}

function festivalDialog(page) {
  return page.getByRole('dialog').filter({
    has: page.locator('#korea-festival-sheet-title'),
  });
}

async function viewedIdsFromStorage(page) {
  return page.evaluate((key) => {
    try {
      const raw = localStorage.getItem(key);
      const list = raw ? JSON.parse(raw) : [];
      return (Array.isArray(list) ? list : []).map((row) => String(row?.contentId || ''));
    } catch {
      return [];
    }
  }, VIEWED_KEY);
}

async function expectFestivalViewedOnce(page, festivalId) {
  await expect
    .poll(async () => (await viewedIdsFromStorage(page)).filter((id) => id === festivalId).length, {
      timeout: 15_000,
    })
    .toBe(1);
}

async function expectRecentFestivalNotDuplicated(page, festivalId) {
  await expectFestivalViewedOnce(page, festivalId);

  const pin = page.locator('[data-session-pinned-festival]');
  const pinCount = await pin.count();
  expect(pinCount).toBeLessThanOrEqual(1);
  if (pinCount === 1) {
    await expect(pin.getByText('최근 본 축제')).toBeVisible();
    await expect(pin.locator(`[data-festival-id="${festivalId}"]`)).toHaveCount(1);
  }

  await page.getByRole('button', { name: /즐겨찾기·본 항목|Favorites & viewed/i }).click();
  await page.getByRole('button', { name: /^본 항목|^Recently viewed/i }).click();
  await expect(page.locator(`[data-festival-id="${festivalId}"]`)).toHaveCount(1, {
    timeout: 15_000,
  });
}

for (const viewport of VIEWPORTS) {
  test.describe(`courses more-nav ${viewport.label}`, () => {
    test.use({
      viewport: { width: viewport.width, height: viewport.height },
      locale: 'ko-KR',
      timezoneId: 'Asia/Seoul',
    });

    test(`festival more courses stays on list then back @${viewport.label}`, async ({
      page,
    }) => {
      test.setTimeout(180_000);
      await page.goto('/korea/', { waitUntil: 'domcontentloaded', timeout: 60_000 });
      await expect(
        page.getByRole('heading', { name: /^(한국의 축제|Korea festivals)$/i }),
      ).toBeVisible({ timeout: 60_000 });
      await dismissLocHintIfPresent(page);

      await page.goto(FESTIVAL_PATH, { waitUntil: 'domcontentloaded', timeout: 60_000 });
      const dialog = festivalDialog(page);
      await expect(dialog).toBeVisible({ timeout: 90_000 });
      await expectFestivalViewedOnce(page, FESTIVAL_ID);
      await clickMoreCourses(page, '[data-festival-section="nearCourses"]');
      await expectCoursesPageStays(page);

      await page.goBack();
      await expect(page).toHaveURL(new RegExp(`[?&]festival=${FESTIVAL_ID}(?:&|$)`), {
        timeout: 15_000,
      });
      expect(pathnameOf(page.url())).toBe('/korea');
      await expect(dialog).toBeVisible({ timeout: 90_000 });
      await expectFestivalViewedOnce(page, FESTIVAL_ID);

      await page.goBack();
      await expect(page).toHaveURL(/\/korea\/?(?:\?|$)/, { timeout: 15_000 });
      expect(pathnameOf(page.url())).toBe('/korea');
      expect(page.url()).not.toMatch(new RegExp(`[?&]festival=${FESTIVAL_ID}(?:&|$)`));
      await expect(
        page.getByRole('heading', { name: /^(한국의 축제|Korea festivals)$/i }),
      ).toBeVisible({ timeout: 30_000 });
      await expect(dialog).toHaveCount(0);
      await expectRecentFestivalNotDuplicated(page, FESTIVAL_ID);
    });

    test(`scenic more courses stays on list then back @${viewport.label}`, async ({
      page,
    }) => {
      test.setTimeout(180_000);
      await page.goto('/korea/theme/scenic', {
        waitUntil: 'domcontentloaded',
        timeout: 60_000,
      });
      await expect(
        page.getByRole('heading', { name: /한국의 명승|Korea scenic/i }).first(),
      ).toBeVisible({ timeout: 60_000 });

      await page.goto(SCENIC_PATH, { waitUntil: 'domcontentloaded', timeout: 60_000 });
      const dialog = page.getByRole('dialog').filter({
        has: page.locator('#korea-theme-spot-modal-title'),
      });
      await expect(dialog).toBeVisible({ timeout: 90_000 });
      await clickMoreCourses(page, '[data-theme-spot-section="nearCourses"]');
      await expectCoursesPageStays(page);

      await page.goBack();
      await expect(page).toHaveURL(/\/korea\/theme\/scenic/, { timeout: 15_000 });
      expect(pathnameOf(page.url())).toBe('/korea/theme/scenic');
      await expect(
        page.getByRole('heading', { name: /한국의 명승|Korea scenic/i }).first(),
      ).toBeVisible({ timeout: 30_000 });
    });
  });
}
