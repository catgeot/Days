import { test, expect } from '@playwright/test';
import { mkdirSync } from 'fs';
import { join } from 'path';

const artifactDir =
  process.env.GATEO_E2E_SCREENSHOT_DIR || '/opt/cursor/artifacts';

const VIEW_BLOCK =
  /increment_place_stats|record_place_visit|persist_place_gallery|increment_report_view|page_view|\/views(?:\?|$)|rpc\/increment|gemini-proxy|update-place-toolkit/i;

async function blockWriteRpcs(context) {
  await context.route('**/*', (route) => {
    const url = route.request().url();
    if (VIEW_BLOCK.test(url)) {
      return route.abort();
    }
    return route.continue();
  });
}

async function clipScreenshot(page, filename, width, height = 844) {
  mkdirSync(artifactDir, { recursive: true });
  await page.setViewportSize({ width, height });
  await page.screenshot({
    path: join(artifactDir, filename),
    clip: { x: 0, y: 0, width, height },
  });
}

test.describe('calendar hub stage 1', () => {
  test.beforeEach(async ({ context }) => {
    await blockWriteRpcs(context);
  });

  test.describe('mobile touch', () => {
    test.use({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 1,
      isMobile: true,
      hasTouch: true,
    });

    test('390 tap — anniversary accordion and world-event detail link', async ({ page }) => {
      await page.clock.install({ time: new Date('2027-01-02T03:00:00.000Z') });
      await page.goto('/calendar?month=2027-01');
      await expect(page.getByTestId('calendar-hub-tabs')).toBeVisible();
      await page.getByTestId('calendar-day-2027-01-16').tap();
      await expect(page.getByTestId('calendar-day-2027-01-02')).toHaveClass(/ring-amber-400/);
      await expect(page.getByTestId('calendar-item-list')).toBeVisible();
      await expect(page.getByTestId('anniversary-detail-card')).toBeVisible();
      await page.getByTestId('anniversary-section-historical').tap();
      await expect(page.getByTestId('anniversary-place-link')).toBeVisible();

      await page.getByTestId('calendar-hub-tabs').getByRole('link', {
        name: '세계의 행사',
      }).tap();
      await page.getByTestId('calendar-day-2027-01-01').tap();
      const detailLink = page.getByTestId('world-event-link-vienna-staatsoper-season-2026').first();
      await expect(detailLink).toBeVisible();
      await detailLink.tap();
      await expect(page).toHaveURL(/\/world-events\//, { timeout: 30_000 });
    });
  });

  test('375 ko — tabs one row, ongoing band, list summary', async ({ page }) => {
    await page.clock.install({ time: new Date('2027-02-05T03:00:00.000Z') });
    await page.setViewportSize({ width: 375, height: 844 });
    await page.goto('/calendar?tab=world-events&month=2027-02');
    const tabs = page.getByTestId('calendar-hub-tabs');
    await expect(tabs).toBeVisible();
    const tabBox = await tabs.boundingBox();
    const links = tabs.getByRole('link');
    await expect(links).toHaveCount(3);
    const third = await links.nth(2).boundingBox();
    expect(third.y).toBeLessThan(tabBox.y + tabBox.height * 0.6);
    const day6 = page.getByTestId('calendar-day-2027-02-06');
    await expect(day6.locator('[data-calendar-ongoing="1"]')).toBeVisible();
    await expect(page.getByTestId('calendar-item-list')).toContainText('2월');
    await clipScreenshot(page, 'calendar-hub-375-ko-world-events.png', 375);
  });

  test('390 ko — long world events in month have no bands but list shows ongoing', async ({
    page,
  }) => {
    await page.clock.install({ time: new Date('2027-01-15T03:00:00.000Z') });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/calendar?tab=world-events&month=2027-01');
    await expect(page.getByTestId('calendar-month-grid')).toBeVisible();
    await expect(page.locator('[data-calendar-ongoing="1"]')).toHaveCount(0);
    await page.getByTestId('calendar-day-2027-01-15').click();
    await expect(page.getByTestId('calendar-item-list')).toContainText('진행 중');
    await clipScreenshot(page, 'calendar-hub-390-ko-world-events.png', 390);
  });

  test('390 — tabs, month navigation, anniversary detail', async ({ page }) => {
    await page.goto('/calendar?month=2027-01');
    await expect(page.getByTestId('calendar-hub-tabs')).toBeVisible();
    await page.getByTestId('calendar-day-2027-01-16').click();
    await expect(page.getByTestId('calendar-item-list')).toBeVisible();
    await expect(page.getByTestId('anniversary-detail-card')).toBeVisible();
    await page.getByTestId('anniversary-section-historical').click();
    await expect(page.getByTestId('anniversary-place-link')).toBeVisible();

    await page.getByTestId('calendar-hub-tabs').getByRole('link', {
      name: '세계의 행사',
    }).click();
    await expect(page.getByTestId('calendar-month-label')).toContainText('1');

    await clipScreenshot(page, 'calendar-hub-390-ko-anniversary.png', 390);
  });

  test('month change selects first day with items', async ({ page }) => {
    await page.goto('/calendar?month=2027-01');
    await page.getByTestId('calendar-day-2027-01-16').click();
    await page.getByLabel('다음 달').click();
    await expect(page.getByTestId('calendar-day-2027-02-06')).toHaveClass(/border-amber-700/);
    await expect(page.getByTestId('calendar-item-list')).toBeVisible();
  });

  test('empty day shows next item hint', async ({ page }) => {
    await page.goto('/calendar?month=2027-01');
    await page.getByTestId('calendar-day-2027-01-15').click();
    await expect(page.getByTestId('calendar-next-item-hint')).toContainText('1월 16일');
    await page.getByTestId('calendar-next-item-hint').click();
    await expect(page.getByTestId('calendar-day-2027-01-16')).toHaveClass(/border-amber-700/);
  });

  test('1280 — layout and world-events tab', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/calendar?tab=world-events&month=2027-01');
    await expect(page.getByTestId('calendar-month-grid')).toBeVisible();
    await page.getByTestId('calendar-day-2027-01-01').click();
    await clipScreenshot(page, 'calendar-hub-1280-ko.png', 1280, 800);
  });

  test('English — anniversary labels and list summary', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/calendar?lang=en&month=2027-01');
    await expect(page.getByRole('heading', { name: 'Calendar' })).toBeVisible();
    await page.getByTestId('calendar-day-2027-01-16').click();
    await expect(page.getByTestId('calendar-item-list')).toContainText('of');
    await expect(page.getByTestId('calendar-item-list')).toContainText('January');
    await expect(page.getByTestId('anniversary-detail-card')).toBeVisible();
    await expect(page.getByTestId('anniversary-section-historical')).toContainText(
      'Historical background',
    );
    await expect(page.getByTestId('anniversary-place-link')).toContainText('travel spot');

    await page.getByTestId('calendar-hub-tabs').getByRole('link', { name: 'World events' }).click();
    await expect(page.getByTestId('calendar-month-label')).toBeVisible();
    await clipScreenshot(page, 'calendar-hub-390-en.png', 390);
  });

  test.describe('B2 url and navigation', () => {
    test.use({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 1,
      isMobile: true,
      hasTouch: true,
    });

    test('⑦ date in URL, history back, invalid date falls back', async ({ page }) => {
      await page.clock.install({ time: new Date('2027-01-02T03:00:00.000Z') });
      await page.goto('/calendar?month=2027-01&date=2027-01-16');
      await expect(page).toHaveURL(/date=2027-01-16/);
      await expect(page.getByTestId('calendar-day-2027-01-16')).toHaveClass(/border-amber-700/);

      await page.getByTestId('calendar-day-2027-01-17').click();
      await expect(page).toHaveURL(/date=2027-01-17/);

      await page.goBack();
      await expect(page).toHaveURL(/date=2027-01-16/);
      await expect(page.getByTestId('calendar-day-2027-01-16')).toHaveClass(/border-amber-700/);

      await page.goto('/calendar?month=2027-01&date=2027-01-99');
      await expect(page.getByTestId('calendar-day-2027-01-02')).toHaveClass(/border-amber-700/);
    });

    test('⑧ anniversary deep link opens detail', async ({ page }) => {
      await page.goto(
        '/calendar?tab=anniversaries&month=2027-01&date=2027-01-16&item=ann-01',
      );
      await expect(page.getByTestId('anniversary-detail-card')).toBeVisible();
      await expect(page.getByTestId('calendar-day-2027-01-16')).toHaveClass(/border-amber-700/);
    });

    test('⑦ back after empty day then item day clears stale detail card', async ({ page }) => {
      await page.clock.install({ time: new Date('2027-01-02T03:00:00.000Z') });
      await page.goto('/calendar?month=2027-02');
      await page.getByTestId('calendar-day-2027-02-10').click();
      await expect(page).toHaveURL(/date=2027-02-10/);
      await expect(page.getByTestId('anniversary-detail-card')).toHaveCount(0);

      await page.getByLabel('다음 달').click();
      await expect(page).toHaveURL(/month=2027-03/);
      await page.getByTestId('calendar-day-2027-03-01').click();
      await expect(page).toHaveURL(/date=2027-03-01/);
      await expect(page.getByTestId('anniversary-detail-card')).toBeVisible();

      await page.goBack();
      await expect(page).toHaveURL(/date=2027-02-10/);
      await expect(page.getByTestId('calendar-day-2027-02-10')).toHaveClass(/border-amber-700/);
      await expect(page.getByTestId('anniversary-detail-card')).toHaveCount(0);
    });

    test('B1 ⑥ returning to current month picks first anniversary day not today', async ({
      page,
    }) => {
      await page.clock.install({ time: new Date('2027-01-02T03:00:00.000Z') });
      await page.goto('/calendar?month=2027-01');
      await expect(page.getByTestId('calendar-day-2027-01-02')).toHaveClass(/border-amber-700/);

      await page.getByLabel('다음 달').click();
      await expect(page).toHaveURL(/month=2027-02/);
      await page.getByLabel('이전 달').click();
      await expect(page).toHaveURL(/month=2027-01/);
      await expect(page.getByTestId('calendar-day-2027-01-16')).toHaveClass(/border-amber-700/);
      await expect(page.getByTestId('calendar-day-2027-01-02')).not.toHaveClass(/border-amber-700/);
      await expect(page.getByTestId('anniversary-detail-card')).toBeVisible();
    });

    const holidayNumberRed = 'rgb(220, 38, 38)';

    for (const width of [390, 1280]) {
      test(`B3 — unselected holiday day number is red (${width}px)`, async ({ page }) => {
        const height = width === 1280 ? 800 : 844;
        await page.setViewportSize({ width, height });
        await page.goto('/calendar?month=2027-02&date=2027-02-06');
        await expect(page.getByTestId('calendar-day-2027-02-06')).toHaveClass(/border-amber-700/);

        for (const iso of ['2027-02-07', '2027-02-09']) {
          const dayBtn = page.getByTestId(`calendar-day-${iso}`);
          await expect(dayBtn).not.toHaveClass(/border-amber-700/);
          const color = await dayBtn.locator('span').first().evaluate((el) => getComputedStyle(el).color);
          expect(color).toBe(holidayNumberRed);
        }
      });
    }

    test('B3 — 2027-02 Korean public holidays, list counts unchanged, 375 grid overflow', async ({
      page,
    }) => {
      await page.setViewportSize({ width: 375, height: 844 });
      await page.goto('/calendar?month=2027-02');
      const listHeadline = page.getByTestId('calendar-item-list').locator('h2');

      const tabs = ['세계의 기념일', '세계의 행사', '한국의 축제'];
      const holidayDays = ['2027-02-06', '2027-02-07', '2027-02-08', '2027-02-09'];

      for (const tabName of tabs) {
        if (tabName !== '세계의 기념일') {
          await page.getByTestId('calendar-hub-tabs').getByRole('link', { name: tabName }).click();
        }
        if (tabName === '한국의 축제') {
          await expect(page.getByTestId('calendar-festival-loading')).toHaveCount(0, {
            timeout: 60_000,
          });
        }
        await expect
          .poll(async () => listHeadline.textContent(), { timeout: 15_000 })
          .toMatch(/2월 \d+건 중/);
        const monthSummary = await listHeadline.textContent();
        expect(monthSummary).toMatch(/2월 \d+건/);
        const assertStableMonthCount = tabName !== '한국의 축제';

        const holidayOnlyDays = ['2027-02-07', '2027-02-08', '2027-02-09'];

        for (const iso of holidayDays) {
          const dayBtn = page.getByTestId(`calendar-day-${iso}`);
          await expect(dayBtn).toHaveAttribute('data-calendar-holiday', '1');
          await expect(dayBtn.locator('[data-calendar-holiday-label="1"]')).toBeVisible();
          const box = await dayBtn.boundingBox();
          expect(box?.height ?? 0).toBeLessThanOrEqual(46);
          const grid = page.getByTestId('calendar-month-grid');
          const gridBox = await grid.boundingBox();
          expect(box.x + box.width).toBeLessThanOrEqual((gridBox?.x ?? 0) + (gridBox?.width ?? 0) + 1);

          const beforeClick = await listHeadline.textContent();
          const monthCountBefore = beforeClick?.match(/2월 (\d+)건/)?.[1];
          await dayBtn.click();
          if (assertStableMonthCount && monthCountBefore) {
            const afterText = await listHeadline.textContent();
            expect(afterText?.match(/2월 (\d+)건/)?.[1]).toBe(monthCountBefore);
          }
          if (holidayOnlyDays.includes(iso) && tabName === '세계의 기념일') {
            await expect(listHeadline).toHaveText(/중 .+ 0건$/);
          }
        }
      }
    });

    test('⑩ Today button and month picker', async ({ page }) => {
      await page.clock.install({ time: new Date('2027-01-02T03:00:00.000Z') });
      await page.setViewportSize({ width: 375, height: 844 });
      await page.goto('/calendar?month=2027-01&date=2027-01-16');
      await page.getByTestId('calendar-today-button').click();
      await expect(page).toHaveURL(/date=2027-01-02/);
      await expect(page.getByTestId('calendar-day-2027-01-02')).toHaveClass(/border-amber-700/);

      await page.getByTestId('calendar-month-label').click();
      await expect(page.getByTestId('calendar-month-picker')).toBeVisible();
      await page.getByTestId('calendar-month-picker-month-3').click();
      await expect(page).toHaveURL(/month=2027-03/);
      await expect(page.getByTestId('calendar-month-label')).toContainText('3');
    });
  });
});