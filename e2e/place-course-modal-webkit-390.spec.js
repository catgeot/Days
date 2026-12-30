/**
 * /place → 명승 본문「인근 여행코스」→ CourseDetailModal — WebKit 390 mock.
 */
import { mkdirSync } from 'node:fs';
import { test, expect } from './fixtures.js';
import { PNG_1X1 } from './festival-back-overview-fixture.js';

const SPOT_ID = 'gyeongbokgung';
const PLACE_SLUG = 'gyeongbokgung-palace';
const COURSE_ID = '2666401';
const COURSE_TITLE = 'E2E 경복궁 인근 코스';
const SPOT_CONTENT_ID = '126508';

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'POST, OPTIONS',
  'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type',
};

async function dismissLocHint(page) {
  const close = page
    .getByRole('main')
    .getByRole('button', { name: /^닫기$|^Close$/i })
    .first();
  if (!(await close.isVisible().catch(() => false))) return;
  await close.click({ timeout: 3_000, force: true }).catch(() => {});
}

async function installTourapiMock(context) {
  await context.route(/tourapi-proxy/i, async (route) => {
    const method = route.request().method();
    if (method !== 'POST') {
      await route.fulfill({ status: 200, headers: CORS, body: '' });
      return;
    }
    let body = {};
    try {
      body = route.request().postDataJSON() || {};
    } catch {
      body = {};
    }
    const action = String(body.action || '');
    const contentTypeId = String(body.contentTypeId || '').trim();
    const contentId = String(body.contentId || body.contentid || '').trim();

    let payload = { ok: true, items: [], rawCount: 0, fromCache: true };
    if (contentId === SPOT_CONTENT_ID && action === 'detailCommon') {
      payload = {
        ok: true,
        items: [
          {
            contentId: SPOT_CONTENT_ID,
            title: '경복궁',
            overview: `E2E 명승 개요 ${'가'.repeat(400)}`,
            addr1: '서울특별시 종로구 사직로 161',
            mapx: '126.9770000000',
            mapy: '37.5796000000',
          },
        ],
      };
    } else if (contentId === SPOT_CONTENT_ID && action === 'detailImage') {
      payload = { ok: true, items: [] };
    } else if (contentId === SPOT_CONTENT_ID && (action === 'detailIntro' || action === 'detailInfo')) {
      payload = { ok: true, items: [] };
    } else if (action === 'areaBasedList' && contentTypeId === '25') {
      payload = {
        ok: true,
        items: [
          {
            contentId: COURSE_ID,
            title: COURSE_TITLE,
            addr1: '서울특별시 종로구',
            mapx: '126.9770000000',
            mapy: '37.5796000000',
            firstimage: 'https://example.test/course.png',
          },
        ],
        rawCount: 1,
        fromCache: true,
      };
    } else if (contentId === COURSE_ID && action === 'detailCommon') {
      payload = {
        ok: true,
        items: [
          {
            contentId: COURSE_ID,
            title: COURSE_TITLE,
            overview: `E2E 코스 개요 ${'가'.repeat(800)}`,
          },
        ],
      };
    } else if (contentId === COURSE_ID && action === 'detailIntro') {
      payload = {
        ok: true,
        items: [{ contentId: COURSE_ID, theme: '도보', distance: '5km', taketime: '2h' }],
      };
    } else if (contentId === COURSE_ID && action === 'detailInfo') {
      payload = {
        ok: true,
        items: [
          { subnum: 1, subname: '광화문', subdetailoverview: '광화문 광장 '.repeat(30) },
          { subnum: 2, subname: '근정전', subdetailoverview: '근정전 안뜰 '.repeat(30) },
        ],
      };
    } else if (contentId === COURSE_ID && action === 'detailImage') {
      payload = { ok: true, items: [] };
    }

    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: CORS,
      body: JSON.stringify(payload),
    });
  });
}

async function scenicDialog(page) {
  const dialog = page
    .getByRole('dialog')
    .filter({ has: page.locator('#korea-theme-spot-modal-title') });
  await expect(dialog).toBeVisible({ timeout: 120_000 });
  return dialog.first();
}

async function scrollMetrics(page, scenicDialog) {
  return page.evaluate((dialog) => {
    const winY = window.scrollY || document.documentElement?.scrollTop || 0;
    const scrollEl = dialog.querySelector('[data-theme-spot-modal-scroll]') || dialog;
    const sheet =
      scrollEl instanceof HTMLElement ? scrollEl.scrollTop : 0;
    return { winY, sheet };
  }, await scenicDialog.elementHandle());
}

/** WebKit: poll 간격만으로는 같은 틱에서 연속 샘플이 나올 수 있어 rAF 2회 대기. */
async function waitTwoAnimationFrames(page) {
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(resolve);
        });
      }),
  );
}

async function waitSheetSettled(page, spotDialog) {
  await waitTwoAnimationFrames(page);
  await page.waitForTimeout(300);
  return readStableSheet(page, spotDialog);
}

async function wheelUntilCourseInSheet(page, spotDialog, courseBtn) {
  const sheet = spotDialog.locator('[data-theme-spot-modal-scroll]').first();
  const box = await sheet.boundingBox();
  if (box) {
    await page.mouse.move(box.x + box.width / 2, box.y + Math.min(box.height * 0.45, 400));
  }
  await expect
    .poll(
      async () => {
        const inSheet = await courseBtn.evaluate((btn) => {
          const sheetEl = btn.closest('[data-theme-spot-modal-scroll]');
          if (!(sheetEl instanceof HTMLElement)) return false;
          const btnRect = btn.getBoundingClientRect();
          const sheetRect = sheetEl.getBoundingClientRect();
          return btnRect.top >= sheetRect.top + 8 && btnRect.bottom <= sheetRect.bottom - 8;
        });
        if (!inSheet) await page.mouse.wheel(0, 520);
        await waitTwoAnimationFrames(page);
        return inSheet;
      },
      { timeout: 60_000 },
    )
    .toBe(true);
}

async function navigateToScenicCourseSection(page) {
  await page.goto(`/place/${PLACE_SLUG}?lang=ko`, {
    waitUntil: 'domcontentloaded',
    timeout: 120_000,
  });
  await dismissLocHint(page);
  await expect(page.getByText(/경복궁|Gyeongbokgung/i).first()).toBeVisible({ timeout: 90_000 });

  const scenicLink = page.getByRole('link', { name: /명소 본문|상세 해설/i }).first();
  await expect(scenicLink).toBeVisible({ timeout: 60_000 });
  await scenicLink.click();

  await page.waitForURL(/\/korea\/theme\/scenic/, { timeout: 120_000 });
  await dismissLocHint(page);

  if (!(await page.locator('#korea-theme-spot-modal-title').isVisible().catch(() => false))) {
    await page.goto(
      `/korea/theme/scenic?spot=${SPOT_ID}&returnTo=${encodeURIComponent(`/place/${PLACE_SLUG}?lang=ko`)}&lang=ko`,
      { waitUntil: 'domcontentloaded', timeout: 120_000 },
    );
    await dismissLocHint(page);
  }
  await expect(page.locator('#korea-theme-spot-modal-title')).toBeVisible({
    timeout: 120_000,
  });

  const spotDialog = await scenicDialog(page);
  await expect(page.getByText('인근 여행코스').first()).toBeVisible({
    timeout: 120_000,
  });
  const coursesSection = spotDialog.locator('[data-theme-spot-section="nearCourses"]');
  await expect(coursesSection).toBeVisible({ timeout: 30_000 });
  await expect
    .poll(async () => coursesSection.getByRole('button').count(), { timeout: 60_000 })
    .toBeGreaterThan(0);
  const courseBtn = coursesSection.getByRole('button', { name: COURSE_TITLE });
  return { spotDialog, coursesSection, courseBtn };
}

async function readStableSheet(page, spotDialog, consecutive = 3) {
  const readings = [];
  let stable = null;
  await expect
    .poll(
      async () => {
        await waitTwoAnimationFrames(page);
        const { sheet } = await scrollMetrics(page, spotDialog);
        readings.push(sheet);
        if (readings.length > consecutive) readings.shift();
        if (readings.length >= consecutive && readings.every((v) => v === readings[0])) {
          stable = readings[0];
          return stable;
        }
        return null;
      },
      { timeout: 15_000 },
    )
    .not.toBeNull();
  return stable;
}

test.describe('Place scenic course detail modal — backdrop sheet scroll lock', () => {
  test.setTimeout(300_000);

  test.beforeAll(() => {
    mkdirSync('/opt/cursor/artifacts', { recursive: true });
    mkdirSync('/opt/cursor/artifacts/course-modal-1280', { recursive: true });
  });

  test.beforeEach(async ({ context }) => {
    await context.route(/\/functions\/v1\/(gemini-proxy|transport-proxy|fetch-place-videos)/i, async (route) => {
      const path = route.request().url();
      if (path.includes('transport-proxy')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          headers: CORS,
          body: JSON.stringify({ ok: false, status: 'unavailable' }),
        });
        return;
      }
      if (path.includes('fetch-place-videos')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          headers: CORS,
          body: JSON.stringify({ success: true, videos: [] }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: CORS,
        body: JSON.stringify({ ok: true, text: '' }),
      });
    });
    await context.route(/example\.test|tong\.visitkorea\.or\.kr/i, async (route) => {
      await route.fulfill({ status: 200, contentType: 'image/png', body: PNG_1X1 });
    });
    await installTourapiMock(context);
  });

  test('from /place: modal scroll, background winY, chrome under overlay @390 WebKit', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'webkit', '390 WebKit only');

    const { spotDialog, coursesSection, courseBtn } = await navigateToScenicCourseSection(page);
    await coursesSection.scrollIntoViewIfNeeded();
    const sheetBeforeOpen = await waitSheetSettled(page, spotDialog);

    const beforeOpenWinY = (await scrollMetrics(page, spotDialog)).winY;
    await courseBtn.click();

    const courseModal = page.locator('[data-korea-course-modal]');
    await expect(courseModal).toBeVisible({ timeout: 30_000 });
    const sheetWhileOpen = await readStableSheet(page, spotDialog);
    expect(Math.abs(sheetWhileOpen - sheetBeforeOpen)).toBeLessThanOrEqual(1);
    const beforeScrollSheet = sheetWhileOpen;

    const scrollPane = courseModal.locator('[data-korea-course-modal-scroll]');
    const scrollBefore = await scrollPane.evaluate((el) => el.scrollTop);
    await scrollPane.evaluate((el) => {
      el.scrollTop = Math.min(el.scrollHeight, el.scrollTop + 360);
    });
    await expect
      .poll(async () => scrollPane.evaluate((el) => el.scrollTop), { timeout: 5_000 })
      .toBeGreaterThan(scrollBefore);

    const afterScroll = await scrollMetrics(page, spotDialog);
    const afterScrollSheet = await readStableSheet(page, spotDialog);
    expect(afterScroll.winY).toBe(beforeOpenWinY);
    expect(afterScrollSheet).toBe(beforeScrollSheet);

    const modalHit = await page.evaluate(() => {
      const modal = document.querySelector('[data-korea-course-modal]');
      if (!modal) return false;
      const rect = modal.getBoundingClientRect();
      const centerEl = document.elementFromPoint(
        rect.left + rect.width * 0.5,
        rect.top + rect.height * 0.45,
      );
      return modal.contains(centerEl);
    });
    expect(modalHit).toBe(true);

    const scenicScrollUp = page.getByRole('button', { name: /맨 위로/i }).first();
    await expect(scenicScrollUp).toHaveCSS('pointer-events', 'none');
    await expect(scenicScrollUp).toHaveCSS('opacity', '0');

    await courseModal.getByRole('button', { name: /맨 위로|위로/i }).first().click();
    await expect
      .poll(async () => scrollPane.evaluate((el) => el.scrollTop), { timeout: 5_000 })
      .toBeLessThanOrEqual(24);

    if (testInfo.retry === 0) {
      await page.screenshot({
        path: '/opt/cursor/artifacts/place-course-modal-open-390.png',
        clip: { x: 0, y: 0, width: 390, height: 844 },
      });
    }

    await courseModal
      .locator('.border-t')
      .last()
      .getByRole('button', { name: /^닫기$|^Close$/i })
      .click();
    await expect(courseModal).toBeHidden({ timeout: 15_000 });
    const sheetAfterClose = await readStableSheet(page, spotDialog);
    expect(Math.abs(sheetAfterClose - sheetBeforeOpen)).toBeLessThanOrEqual(1);
  });

  for (const variant of ['scrollIntoView', 'manualWheel']) {
    test(`1280 Chromium backdrop sheet Δ ≤ 1px on open (${variant})`, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== 'chromium-1280', '1280 Chromium only');

      const { spotDialog, coursesSection, courseBtn } = await navigateToScenicCourseSection(page);

      if (variant === 'scrollIntoView') {
        await coursesSection.scrollIntoViewIfNeeded();
      } else {
        await wheelUntilCourseInSheet(page, spotDialog, courseBtn);
      }

      const sheetBeforeOpen = await waitSheetSettled(page, spotDialog);
      await courseBtn.click();

      const courseModal = page.locator('[data-korea-course-modal]');
      await expect(courseModal).toBeVisible({ timeout: 30_000 });
      const sheetWhileOpen = await readStableSheet(page, spotDialog);
      const deltaOpen = sheetWhileOpen - sheetBeforeOpen;
      expect(Math.abs(deltaOpen)).toBeLessThanOrEqual(1);

      const scrollPane = courseModal.locator('[data-korea-course-modal-scroll]');
      await scrollPane.evaluate((el) => {
        el.scrollTop = Math.min(el.scrollHeight, el.scrollTop + 360);
      });
      const sheetAfterModalScroll = await readStableSheet(page, spotDialog);
      expect(Math.abs(sheetAfterModalScroll - sheetBeforeOpen)).toBeLessThanOrEqual(1);

      if (testInfo.retry === 0 && variant === 'scrollIntoView') {
        await page.screenshot({
          path: '/opt/cursor/artifacts/course-modal-1280/open-scrollIntoView.png',
          clip: { x: 0, y: 0, width: 1280, height: 900 },
        });
      }
      if (testInfo.retry === 0 && variant === 'manualWheel') {
        await page.screenshot({
          path: '/opt/cursor/artifacts/course-modal-1280/open-manualWheel.png',
          clip: { x: 0, y: 0, width: 1280, height: 900 },
        });
      }

      await courseModal
        .locator('.border-t')
        .last()
        .getByRole('button', { name: /^닫기$|^Close$/i })
        .click();
      await expect(courseModal).toBeHidden({ timeout: 15_000 });
      const sheetAfterClose = await readStableSheet(page, spotDialog);
      expect(Math.abs(sheetAfterClose - sheetBeforeOpen)).toBeLessThanOrEqual(1);
    });
  }
});