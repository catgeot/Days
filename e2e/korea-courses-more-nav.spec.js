import { test, expect } from './fixtures.js';

const FESTIVAL_PATH = '/korea/?festival=507599';
const SCENIC_PATH = '/korea/theme/scenic?hub=jongno&spot=cha-1351100670000';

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
      const dialog = page.getByRole('dialog').filter({
        has: page.locator('#korea-festival-sheet-title'),
      });
      await expect(dialog).toBeVisible({ timeout: 90_000 });
      await clickMoreCourses(page, '[data-festival-section="nearCourses"]');
      await expectCoursesPageStays(page);

      await page.goBack();
      await expect(page).toHaveURL(/\/korea\/?(?:\?|$)/, { timeout: 15_000 });
      expect(pathnameOf(page.url())).toBe('/korea');
      await expect(
        page.getByRole('heading', { name: /^(한국의 축제|Korea festivals)$/i }),
      ).toBeVisible({ timeout: 30_000 });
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
