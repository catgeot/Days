import { test, expect } from '@playwright/test';
import { clearFestivalListSessionCache } from './mooni-festival-chip-helpers.js';

const FILTER_CHIP_ACTIVE_BG = 'rgb(180, 83, 9)';

async function expectPeriodChipPainted(page, activeId, idleId) {
  await expect(page.locator(`[data-period-id="${activeId}"]`)).toHaveCSS(
    'background-color',
    FILTER_CHIP_ACTIVE_BG,
  );
  await expect(page.locator(`[data-period-id="${idleId}"]`)).toHaveCSS(
    'background-color',
    'rgb(255, 255, 255)',
  );
}

const PROMO_SOCIAL_DETAIL_STUBS = {
  '2048902': {
    ok: true,
    contentId: '2048902',
    intro: {
      contentId: '2048902',
      eventStartDate: '20261128',
      eventEndDate: '20270110',
      eventplace: '해운대해수욕장',
    },
    common: {
      contentId: '2048902',
      title: '해운대 빛축제',
      addr1: '부산광역시 해운대구 해운대해변로 264',
      mapx: '129.160384',
      mapy: '35.158698',
    },
  },
  '507599': {
    ok: true,
    contentId: '507599',
    intro: {
      contentId: '507599',
      eventStartDate: '20270101',
      eventEndDate: '20270131',
      eventplace: '화천군 일원',
    },
    common: {
      contentId: '507599',
      title: '얼음나라화천 산천어축제',
      addr1: '강원특별자치도 화천군',
      mapx: '127.700000',
      mapy: '38.100000',
    },
  },
};

const FIXTURE = [
  {
    contentId: '1001',
    title: '서울 경계 축제',
    eventStartDate: '20261016',
    eventEndDate: '20261016',
    addr1: '서울특별시 종로구 세종대로 1',
    areaCode: '1',
  },
  {
    contentId: '1002',
    title: '강릉 주말 축제',
    eventStartDate: '20261024',
    eventEndDate: '20261025',
    addr1: '강원특별자치도 강릉시 경포로 1',
    areaCode: '32',
  },
  {
    contentId: '1003',
    title: '제주 먼 축제',
    eventStartDate: '20270601',
    eventEndDate: '20270603',
    addr1: '제주특별자치도 제주시 관덕로 1',
    areaCode: '39',
  },
  {
    contentId: '1005',
    title: '서울 둘째 축제',
    eventStartDate: '20261020',
    eventEndDate: '20261021',
    addr1: '서울특별시 마포구 양화로 1',
    areaCode: '1',
  },
  {
    contentId: '1004',
    title: '이미 끝난 축제',
    eventStartDate: '20261001',
    eventEndDate: '20261002',
    addr1: '서울특별시 중구 세종대로 2',
    areaCode: '1',
  },
  {
    contentId: '1006',
    title: '토요일만 축제',
    eventStartDate: '20261017',
    eventEndDate: '20261017',
    addr1: '서울특별시 용산구 이태원로 1',
    areaCode: '1',
  },
  {
    contentId: '2001',
    title: '무안 해변축제',
    eventStartDate: '20261020',
    eventEndDate: '20261022',
    addr1: '전라남도 무안군 일로읍',
    areaCode: '38',
  },
  {
    contentId: '2002',
    title: '무안 클래식 나이트',
    eventStartDate: '20261020',
    eventEndDate: '20261022',
    addr1: '전라남도 무안군 무안읍',
    areaCode: '38',
  },
];

const SOON_HORIZON_ONLY = [
  {
    contentId: '3210',
    title: '강원 곧 축제1',
    eventStartDate: '20261120',
    eventEndDate: '20261122',
    addr1: '강원특별자치도 평창군',
    areaCode: '32',
  },
  {
    contentId: '3211',
    title: '강원 곧 축제2',
    eventStartDate: '20261122',
    eventEndDate: '20261124',
    addr1: '강원특별자치도 원주시',
    areaCode: '32',
  },
  {
    contentId: '3212',
    title: '강원 곧 축제3',
    eventStartDate: '20261125',
    eventEndDate: '20261127',
    addr1: '강원특별자치도 속초시',
    areaCode: '32',
  },
  {
    contentId: '3901',
    title: '제주 먼 곧 축제',
    eventStartDate: '20261118',
    eventEndDate: '20261120',
    addr1: '제주특별자치도 제주시',
    areaCode: '39',
  },
];

/** In-window rows only. Later starts arrive on searchFestival, matching prod festivalWindow. */
const SOON_WINDOW_FIXTURE = [
  ...FIXTURE,
  {
    contentId: '3201',
    title: '강릉 바로 축제A',
    eventStartDate: '20261020',
    eventEndDate: '20261022',
    addr1: '강원특별자치도 강릉시',
    areaCode: '32',
  },
  {
    contentId: '3202',
    title: '강릉 바로 축제B',
    eventStartDate: '20261024',
    eventEndDate: '20261025',
    addr1: '강원특별자치도 춘천시',
    areaCode: '32',
  },
];

/**
 * @param {import('@playwright/test').Page} page
 * @param {typeof FIXTURE} items
 * @param {typeof FIXTURE} [horizonItems]
 */
async function installTourApiFestivalRoutes(page, items, horizonItems = []) {
  await page.route('**/functions/v1/tourapi-proxy**', async (route) => {
    let action = '';
    try {
      action = String(route.request().postDataJSON()?.action || '');
    } catch {
      action = '';
    }
    if (action === 'festivalWindow') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true, items }),
      });
      return;
    }
    if (action === 'searchFestival') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true, items: horizonItems }),
      });
      return;
    }
    if (action === 'festivalDetail') {
      const id = String(route.request().postDataJSON()?.contentId || '');
      const promoDetail = PROMO_SOCIAL_DETAIL_STUBS[id];
      if (promoDetail) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(promoDetail),
        });
        return;
      }
      const row = items.find((r) => String(r.contentId) === id);
      if (row) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            ok: true,
            contentId: id,
            intro: {
              contentId: id,
              eventStartDate: row.eventStartDate,
              eventEndDate: row.eventEndDate,
            },
            common: {
              contentId: id,
              title: row.title,
              addr1: row.addr1,
            },
          }),
        });
        return;
      }
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ok: true }),
    });
  });
}

async function dismissLocHint(page) {
  const close = page.getByRole('button', { name: /^닫기$/ }).first();
  try {
    await close.waitFor({ state: 'visible', timeout: 2500 });
    await close.click();
  } catch {
    /* hint not shown */
  }
}

async function openTimeRow(page) {
  await page.getByRole('button', { name: /시간 대분류/ }).click();
}

function listCards(page) {
  return page.locator('main [data-festival-id]');
}

test.describe('Korea festival date chips', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
  });

  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: new Date('2026-10-16T03:00:00.000Z') });
    await page.addInitScript(() => {
      try {
        sessionStorage.setItem('gateo:festival-hub-list-view:v1', 'legacy');
      } catch {
        /* ignore */
      }
    });
    await installTourApiFestivalRoutes(page, FIXTURE);
    await page.goto('/korea/');
    await expect(page.getByRole('heading', { name: /한국의 축제/ })).toBeVisible({
      timeout: 60_000,
    });
    await dismissLocHint(page);
    await expect(page.locator('main [data-festival-id]').first()).toBeVisible({
      timeout: 30_000,
    });
  });

  test('landing matches flag-off hub (recommended row, no window30 filter until tap)', async ({
    page,
  }) => {
    await expect(page.locator('[data-social-promo-festival-row]')).toBeVisible({
      timeout: 30_000,
    });
    const heading = page.locator('[data-festival-list-heading] h2');
    await expect(heading).toHaveText('전국');
    await expect(heading).not.toContainText('"');
    await expect(heading).not.toContainText('축제 리스트');
    await expect(page.locator('[data-festival-list-meta]')).toContainText('10.16\u201311.14');
    await expect(page.locator('[data-festival-list-meta]')).not.toContainText('전국');
    const timeMajor = page.getByRole('button', { name: /시간 대분류/ });
    await expect(timeMajor).toContainText('기간');
    await expect(timeMajor).not.toContainText('이번 달');
    await openTimeRow(page);
    const window30Chip = page.locator('[data-period-id="window30"]');
    await expect(window30Chip).toHaveAttribute('aria-pressed', 'false');
    await window30Chip.click();
    await expect(window30Chip).toHaveAttribute('aria-pressed', 'true');
    await expect(heading).toHaveText('전국');
    await expect(page.locator('[data-festival-list-meta]')).toContainText('11.14까지');
  });

  test('festival deep link still opens detail on default landing', async ({ page }) => {
    const row = FIXTURE[0];
    await page.goto('/korea/?festival=1001');
    await expect(page).toHaveURL(/festival=1001/);
    const dialog = page.getByRole('dialog').first();
    await expect(dialog).toBeVisible({ timeout: 30_000 });
    await expect(dialog.getByText(row.title)).toBeVisible({ timeout: 30_000 });
  });

  test('30-day chip replaces this month and matches the card count', async ({ page }) => {
    await page.getByRole('button', { name: /^서울\s+\d+$/ }).click();
    await expect(page.getByRole('button', { name: /지역 대분류/ })).toContainText('서울');
    await openTimeRow(page);
    await expect(page.locator('[data-period-id="thisMonth"]')).toHaveCount(0);
    await expect(page.locator('[data-period-id="weekend"]')).toHaveCount(0);
    const pickDates = page.locator('[data-period-id="date"]');
    await expect(pickDates).toContainText('날짜 선택');
    await expect(pickDates.locator('svg')).toHaveCount(1);
    await expect(pickDates).not.toContainText('📅');
    const windowChip = page.locator('[data-period-id="window30"]');
    await expect(windowChip).toHaveText('한 달 이내');
    await expect(windowChip).not.toContainText('~');
    await expect(windowChip.locator('[data-period-count]')).toHaveCount(0);
    await windowChip.click();
    await expect(windowChip).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('button', { name: /지역 대분류/ })).toContainText('서울');
    await expect(listCards(page)).toHaveCount(3);
    await expect(page.locator('[data-festival-list-heading] h2')).toHaveText(
      '서울특별시',
    );
    await expect(page.locator('[data-festival-list-meta]')).toHaveText(
      /11\.14까지\s*·\s*3/,
    );
    await expect(page.locator('[data-festival-list-meta]')).not.toContainText('서울');
    await expect(page.locator('[data-period-id="date"] [data-period-count]')).toHaveCount(0);
    await expect(listCards(page).filter({ hasText: '서울 경계 축제' })).toHaveCount(1);
  });

  test('date sheet weekend range, empty period, and search skip the period', async ({ page }) => {
    await openTimeRow(page);
    await expect(page.locator('[data-period-id="date"] [data-period-count]')).toHaveCount(0);
    await page.locator('[data-period-id="date"]').click();
    const sheet = page.locator('[data-festival-date-sheet]');
    await expect(sheet).toBeVisible();
    await expect(
      page.getByRole('navigation', { name: 'GATEO 약관 및 출처' }),
    ).toHaveCount(0);
    const applyBtn = sheet.getByRole('button', { name: '이 기간 보기' });
    const applyBox = await applyBtn.boundingBox();
    const viewport = page.viewportSize();
    expect(applyBox).toBeTruthy();
    expect(applyBox.y + applyBox.height).toBeLessThanOrEqual(viewport.height + 1);
    await sheet.locator('[data-ymd="20261024"]').click();
    await sheet.locator('[data-ymd="20261025"]').click();
    await sheet.getByRole('button', { name: '이 기간 보기' }).click();
    await expect(page).toHaveURL(/[?&]time=date/);
    await expect(page).toHaveURL(/[?&]start=20261024/);
    await expect(page).toHaveURL(/[?&]end=20261025/);
    const dateChip = page.locator('[data-period-id="date"]');
    await expect(dateChip).toHaveAttribute('aria-pressed', 'true');
    await expect(dateChip).toContainText('날짜 선택');
    await expect(dateChip).not.toContainText('10.24');
    await expect(dateChip.locator('[data-period-count]')).toHaveCount(0);
    await expect(page.locator('[data-festival-list-heading] h2')).toHaveText('전국');
    await expect(page.locator('[data-festival-list-meta]')).toContainText('10.24\u201310.25');
    await expect(page.locator('[data-festival-list-meta]')).toHaveCSS('font-size', '12px');
    await expect(page.locator('[data-festival-list-meta]')).toHaveCSS('font-weight', '500');
    await expect(page.locator('[data-festival-list-meta]')).toHaveCSS('color', 'rgb(68, 64, 60)');
    const timeMajor = page.getByRole('button', { name: /시간 대분류/ });
    await expect(timeMajor).toContainText('기간');
    await expect(timeMajor).not.toContainText('10.24');
    expect(await listCards(page).count()).toBeGreaterThan(0);
    await expect(listCards(page).filter({ hasText: '강릉 주말 축제' })).toHaveCount(1);
    const window30Chip = page.locator('[data-period-id="window30"]');
    await expectPeriodChipPainted(page, 'date', 'window30');
    await expect(window30Chip).toHaveAttribute('aria-pressed', 'false');

    await page.reload();
    await expect(page.getByRole('heading', { name: /한국의 축제/ })).toBeVisible({
      timeout: 60_000,
    });
    await dismissLocHint(page);
    await expect(page).toHaveURL(/[?&]start=20261024/);
    await expect(page).toHaveURL(/[?&]end=20261025/);
    await expect(page.locator('[data-festival-list-meta]')).toContainText('10.24\u201310.25');
    await expect(listCards(page).filter({ hasText: '강릉 주말 축제' })).toHaveCount(1);
    await openTimeRow(page);

    await dateChip.click();
    await sheet.locator('[data-ymd="20270501"]').click();
    await sheet.getByRole('button', { name: '이 기간 보기' }).click();
    await expect(page.getByText('이 기간에는 축제가 없어요')).toBeVisible();
    await page.getByRole('button', { name: '기간 풀기' }).click();
    await expect(page.locator('[data-period-id="now"]')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('[data-period-id="window30"]')).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    await expect(page.getByText('이 기간에는 축제가 없어요')).toHaveCount(0);
    expect(await listCards(page).count()).toBeGreaterThan(0);

    await page.getByRole('button', { name: '축제 검색' }).click();
    await page.locator('#korea-festival-search').fill('제주 먼');
    await expect(page.getByRole('heading', { name: '검색은 전체 기간' })).toBeVisible();
    await expect(listCards(page)).toContainText('제주 먼 축제');
  });

  test('custom range after 30-day chip highlights date chip not window30', async ({
    page,
  }) => {
    await openTimeRow(page);
    const window30Chip = page.locator('[data-period-id="window30"]');
    await window30Chip.click();
    await expect(window30Chip).toHaveAttribute('aria-pressed', 'true');
    await expect(window30Chip).toHaveClass(/bg-amber-700/);
    await page.locator('[data-period-id="date"]').click();
    const sheet = page.locator('[data-festival-date-sheet]');
    await sheet.locator('[data-ymd="20261017"]').click();
    await sheet.locator('[data-ymd="20261018"]').click();
    await sheet.getByRole('button', { name: '이 기간 보기' }).click();
    const dateChip = page.locator('[data-period-id="date"]');
    await expect(dateChip).toHaveAttribute('aria-pressed', 'true');
    await expectPeriodChipPainted(page, 'date', 'window30');
    await expect(dateChip).toContainText('날짜 선택');
    await expect(dateChip).not.toContainText('10.17');
    await expect(page.locator('[data-festival-list-meta]')).toContainText('10.17\u201310.18');
    await expect(page.getByRole('button', { name: /시간 대분류/ })).toContainText('기간');
    await expect(window30Chip).toHaveAttribute('aria-pressed', 'false');
  });

  test('switching back to 30-day clears custom range label on the date chip', async ({
    page,
  }) => {
    await openTimeRow(page);
    await page.locator('[data-period-id="date"]').click();
    const sheet = page.locator('[data-festival-date-sheet]');
    await sheet.locator('[data-ymd="20261017"]').click();
    await sheet.locator('[data-ymd="20261018"]').click();
    await sheet.getByRole('button', { name: '이 기간 보기' }).click();
    const dateChip = page.locator('[data-period-id="date"]');
    const window30Chip = page.locator('[data-period-id="window30"]');
    await expect(dateChip).toContainText('날짜 선택');
    await expect(page.locator('[data-festival-list-meta]')).toContainText('10.17\u201310.18');
    await window30Chip.click();
    await expectPeriodChipPainted(page, 'window30', 'date');
    await expect(dateChip).not.toContainText('10.17');
    await expect(dateChip).toContainText('날짜 선택');
    await expect(dateChip).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('[data-festival-list-meta]')).not.toContainText('10.17');
  });

  test('date sheet opens on this week and steps later Mon–Sun weeks', async ({
    page,
  }) => {
    await page.getByRole('button', { name: /^서울\s+\d+$/ }).click();
    await openTimeRow(page);
    await page.locator('[data-period-id="date"]').click();
    const sheet = page.locator('[data-festival-date-sheet]');
    await expect(sheet).toBeVisible();
    await expect(sheet.locator('[data-festival-date-week-shortcuts] button')).toHaveText([
      '이번주',
      '다음주',
      '‹',
      '그다음 주 ›',
    ]);
    await expect(sheet.locator('[data-week-shortcut="0"]')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(sheet.locator('[data-festival-date-weekdays] span')).toHaveText([
      '월',
      '화',
      '수',
      '목',
      '금',
      '토',
      '일',
    ]);
    await expect(sheet.locator('[data-week-step="back"]')).toBeDisabled();
    await expect(sheet.locator('[data-festival-date-range]')).toHaveText(
      '10.16\u201310.18',
    );
    await expect(sheet.locator('[data-ymd="20261016"]')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(sheet.locator('[data-ymd="20261018"]')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    const october = sheet.locator('[data-calendar-month="202610"]');
    const octCells = october.locator('.grid > *');
    await expect(octCells.nth(3)).toHaveAttribute('data-ymd', '20261001');

    await sheet.locator('[data-week-shortcut="0"]').click();
    await expect(sheet.locator('[data-week-shortcut="0"]')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(sheet.locator('[data-festival-date-range]')).toHaveText(
      '10.16\u201310.18',
    );

    await sheet.locator('[data-week-shortcut="1"]').click();
    await expect(sheet.locator('[data-week-shortcut="1"]')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(sheet.locator('[data-week-shortcut="0"]')).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    await expect(sheet.locator('[data-festival-date-range]')).toHaveText(
      '10.19\u201310.25',
    );
    await expect(sheet.locator('[data-ymd="20261019"]')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(sheet.locator('[data-ymd="20261025"]')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(sheet.locator('[data-week-step="back"]')).toBeEnabled();

    await sheet.locator('[data-week-step="forward"]').click();
    await sheet.locator('[data-week-step="forward"]').click();
    await expect(sheet.locator('[data-festival-date-range]')).toHaveText(
      '2026.11.2\u201311.8',
    );
    await expect(sheet.locator('[data-ymd="20261102"]')).toBeInViewport();
    await expect(sheet.locator('[data-calendar-month="202611"]')).toBeInViewport();

    for (let i = 0; i < 6; i += 1) {
      if (await sheet.locator('[data-week-step="back"]').isDisabled()) break;
      await sheet.locator('[data-week-step="back"]').click();
    }
    await expect(sheet.locator('[data-week-step="back"]')).toBeDisabled();
    await expect(sheet.locator('[data-festival-date-range]')).toHaveText(
      '10.16\u201310.18',
    );

    const applyBtn = sheet.getByRole('button', { name: '이 기간 보기' });
    const applyBox = await applyBtn.boundingBox();
    const viewport = page.viewportSize();
    expect(applyBox).toBeTruthy();
    expect(applyBox.y + applyBox.height).toBeLessThanOrEqual(viewport.height + 1);
    await applyBtn.click();
    const dateChip = page.locator('[data-period-id="date"]');
    await expect(dateChip).toContainText('날짜 선택');
    await expect(dateChip).toHaveAttribute('aria-pressed', 'true');
    await expect(dateChip).not.toContainText('10.16');
    await expect(dateChip.locator('[data-period-count]')).toHaveCount(0);
    await expect(page.locator('[data-festival-list-heading] h2')).toHaveText(
      '서울특별시',
    );
    await expect(page.locator('[data-festival-list-meta]')).toContainText(
      '10.16\u201310.18',
    );
    await expect(page.getByRole('button', { name: /시간 대분류/ })).toContainText('기간');
    await expect(page.getByRole('button', { name: /시간 대분류/ })).not.toContainText(
      '10.16',
    );
    await expect(listCards(page).filter({ hasText: '서울 경계 축제' })).toHaveCount(1);

    await dateChip.click();
    await expect(sheet.locator('[data-festival-date-range]')).toHaveText(
      '10.16\u201310.18',
    );
    await sheet.locator('[data-week-shortcut="1"]').click();
    await sheet.getByRole('button', { name: '이 기간 보기' }).click();
    await expect(dateChip).toContainText('날짜 선택');
    await expect(page.locator('[data-festival-list-meta]')).toContainText(
      '10.19\u201310.25',
    );
    await dateChip.click();
    await expect(sheet.locator('[data-festival-date-range]')).toHaveText(
      '10.19\u201310.25',
    );
    await expect(sheet.locator('[data-week-shortcut="1"]')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  test('date sheet this week on Sunday is today only', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-10-18T03:00:00.000Z'));
    await page.reload();
    await dismissLocHint(page);
    await openTimeRow(page);
    await page.locator('[data-period-id="date"]').click();
    const sheet = page.locator('[data-festival-date-sheet]');
    await expect(sheet.locator('[data-festival-date-range]')).toHaveText('10.18');
    await expect(sheet.locator('[data-week-step="back"]')).toBeDisabled();
    await expect(sheet.locator('[data-ymd="20261018"]')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(sheet.locator('[data-ymd="20261019"]')).not.toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await sheet.locator('[data-week-step="forward"]').click();
    await expect(sheet.locator('[data-festival-date-range]')).toHaveText(
      '10.19\u201310.25',
    );
  });

  test('period row has no weekend chip; pick-dates stays a short calendar chip', async ({
    page,
  }) => {
    await openTimeRow(page);
    await expect(page.locator('[data-period-id="weekend"]')).toHaveCount(0);
    await expect(page.getByRole('button', { name: '이번 주말' })).toHaveCount(0);
    const pickDates = page.locator('[data-period-id="date"]');
    await expect(pickDates).toContainText('날짜 선택');
    await expect(pickDates.locator('svg')).toHaveCount(1);
    await expect(page.getByRole('button', { name: /시간 대분류/ })).toContainText('기간');
  });

  test('sub-region chip count matches list when a theme filter is active', async ({
    page,
  }) => {
    await page.getByRole('button', { name: /^전남\s+\d+/ }).click();
    await page.getByRole('button', { name: /테마 대분류/ }).click();
    await page.getByRole('button', { name: /바다·해변/ }).click();
    const muanBtn = page.getByRole('button', { name: /^무안군\s+\d+$/ });
    await expect(muanBtn).toBeVisible({ timeout: 15_000 });
    const chipCount = Number((await muanBtn.innerText()).match(/(\d+)\s*$/)?.[1]);
    expect(chipCount).toBe(1);
    await muanBtn.click();
    await expect(listCards(page)).toHaveCount(chipCount);
    await expect(page.locator('[data-festival-list-meta]')).toContainText(String(chipCount));
  });
});

test.describe('Korea festival soon section (mocked widen)', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
  });

  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: new Date('2026-10-16T03:00:00.000Z') });
    await clearFestivalListSessionCache(page);
    await installTourApiFestivalRoutes(page, SOON_WINDOW_FIXTURE, SOON_HORIZON_ONLY);
    await page.goto('/korea/');
    await expect(page.getByRole('heading', { name: /한국의 축제/ })).toBeVisible({
      timeout: 60_000,
    });
    await dismissLocHint(page);
    await expect(page.locator('main [data-festival-id]').first()).toBeVisible({
      timeout: 30_000,
    });
  });

  test('gangwon region shows soon section with three cards when default under five', async ({
    page,
  }) => {
    const gangwonChip = page.getByRole('button', { name: /^강원\s+\d+/ });
    await gangwonChip.click();
    const soon = page.locator('[data-festival-soon-section]');
    await expect(soon).toBeVisible({ timeout: 20_000 });
    await expect(soon.locator('[data-festival-id]')).toHaveCount(3);
  });

  test('zero-count jeju chip shows soon section from first paint', async ({ page }) => {
    const jejuChip = page.getByRole('button', { name: /^제주\s+0$/ });
    await expect(jejuChip).toBeVisible({ timeout: 15_000 });
    const scrollY = await page.evaluate(() => window.scrollY);
    await jejuChip.click();
    await expect(page.locator('[data-festival-period-empty]')).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.locator('[data-festival-period-empty]')).toContainText(
      '이 기간에는 축제가 없어요',
    );
    await expect(page.getByRole('button', { name: '기간 풀기' })).toHaveCount(0);
    await expect(page.locator('[data-festival-soon-section]')).toBeVisible({
      timeout: 15_000,
    });
    expect(await page.evaluate(() => window.scrollY)).toBe(scrollY);
  });

  test('nationwide plenty list hides soon section', async ({ page }) => {
    await expect(page.locator('[data-festival-soon-section]')).toHaveCount(0);
  });

  test('search hides soon section and chip counts stay on 30-day basis', async ({ page }) => {
    const gangwonChip = page.getByRole('button', { name: /^강원\s+\d+/ });
    const gangwonLabel = await gangwonChip.innerText();
    await page.getByRole('button', { name: /축제 검색/ }).click();
    await page.getByRole('searchbox').fill('강릉');
    await page.getByRole('searchbox').press('Enter');
    await expect(page.locator('[data-festival-soon-section]')).toHaveCount(0);
    await page.getByRole('button', { name: /검색 초기화|닫기/ }).first().click().catch(() => {});
    await expect(gangwonChip).toContainText(gangwonLabel.match(/\d+/)?.[0] || '');
  });
});

test.describe('Korea festival date hub hotfix I-03 I-04', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
  });

  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: new Date('2026-12-27T03:00:00.000Z') });
    await installTourApiFestivalRoutes(page, FIXTURE);
    await page.goto('/korea/');
    await expect(page.getByRole('heading', { name: /한국의 축제/ })).toBeVisible({
      timeout: 60_000,
    });
    await dismissLocHint(page);
  });

  test('I-03 default meta shows full window start and end', async ({ page }) => {
    await expect(page.locator('[data-festival-list-meta]')).toContainText('12.27');
    await expect(page.locator('[data-festival-list-meta]')).toContainText('1.25');
    await expect(page.locator('[data-festival-list-meta]')).not.toContainText(/^~1\.25/m);
  });

  test('I-04 gangwon region hides busan social promo card', async ({ page }) => {
    const promo = page.locator('[data-social-promo-festival-row]');
    await expect(promo).toBeVisible({ timeout: 90_000 });
    await expect(promo.getByText('해운대 빛축제')).toBeVisible({ timeout: 90_000 });
    await page.goto('/korea/?region=32');
    await expect(page.getByRole('heading', { name: /한국의 축제/ })).toBeVisible({
      timeout: 60_000,
    });
    await dismissLocHint(page);
    await expect(promo.getByText('해운대 빛축제')).toHaveCount(0);
    const gangwonPromo = promo.getByText('화천');
    if (await gangwonPromo.count()) {
      await expect(gangwonPromo.first()).toBeVisible();
    } else {
      await expect(promo).toHaveCount(0);
    }
  });
});
