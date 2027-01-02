import { test, expect } from '@playwright/test';
import { mkdirSync } from 'fs';
import { join } from 'path';
import { clearFestivalListSessionCache } from './mooni-festival-chip-helpers.js';
import { overlaps, readBox } from './home-mapbox-footer-geometry.js';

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
  test.use({ ignoreHTTPSErrors: true });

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

    test('390 tap — anniversary sections expanded and world-event detail link', async ({ page }) => {
      await page.clock.install({ time: new Date('2027-01-02T03:00:00.000Z') });
      await page.goto('/calendar?month=2027-01');
      await expect(page.getByTestId('calendar-hub-tabs')).toBeVisible();
      await page.getByTestId('calendar-day-2027-01-16').tap();
      await expect(page.getByTestId('calendar-day-2027-01-02')).toHaveClass(/ring-amber-400/);
      await expect(page.getByTestId('calendar-item-list')).toBeVisible();
      await expect(page.getByTestId('anniversary-detail-card')).toBeVisible();
      await expect(page.getByTestId('anniversary-section-historical-body')).toBeVisible();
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

  test('375 ko — tabs one row, no ongoing band, list summary', async ({ page }) => {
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
    await expect(page.locator('[data-calendar-ongoing="1"]')).toHaveCount(0);
    await expect(page.getByTestId('calendar-legend')).not.toContainText('진행 중(띠');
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
    await expect(page.getByTestId('anniversary-section-historical-body')).toBeVisible();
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
    await expect(page.getByTestId('calendar-item-list-headline')).toHaveText(/Jan 16/);
    await expect(page.getByTestId('anniversary-detail-card')).toBeVisible();
    await expect(page.getByTestId('anniversary-section-historical')).toContainText(
      'Historical background',
    );
    await expect(page.getByTestId('anniversary-section-meaning')).toHaveCount(0);
    await expect(page.getByTestId('anniversary-section-korea')).toHaveCount(0);
    await expect(page.getByTestId('anniversary-section-historical-body')).toBeVisible();
    await expect(page.getByTestId('anniversary-place-link')).toContainText('travel spot');

    await page.getByTestId('calendar-hub-tabs').getByRole('link', { name: 'World events' }).click();
    await expect(page.getByTestId('calendar-month-label')).toBeVisible();
    await clipScreenshot(page, 'calendar-hub-390-en.png', 390);
  });

  const JAN_FESTIVAL_FIXTURE = [
    {
      contentId: '507599',
      title: '얼음나라화천 산천어축제',
      eventStartDate: '20270101',
      eventEndDate: '20270131',
      addr1: '강원특별자치도 화천군',
      areaCode: '32',
    },
  ];

  async function installCalendarFestivalFixture(page) {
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
          body: JSON.stringify({ ok: true, items: JAN_FESTIVAL_FIXTURE }),
        });
        return;
      }
      if (action === 'festivalDetail') {
        const id = String(route.request().postDataJSON()?.contentId || '');
        const row = JAN_FESTIVAL_FIXTURE.find((r) => String(r.contentId) === id);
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
                eventplace: '화천군 일원',
              },
              common: { contentId: id, title: row.title, addr1: row.addr1 },
            }),
          });
          return;
        }
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true, items: [] }),
      });
    });
  }

  async function clickFestivalViewportClose(page) {
    await page.locator('body > button[aria-label="닫기"]').click();
  }

  test('390 — korea-festivals tab has no ongoing bands, start dots remain', async ({ page }) => {
    await page.clock.install({ time: new Date('2027-01-15T03:00:00.000Z') });
    await clearFestivalListSessionCache(page);
    await installCalendarFestivalFixture(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/calendar?tab=korea-festivals&month=2027-01');
    await expect(page.getByTestId('calendar-month-grid')).toBeVisible({ timeout: 60_000 });
    await expect(page.locator('[data-calendar-ongoing="1"]')).toHaveCount(0);
    await expect(page.getByTestId('calendar-legend')).not.toContainText('진행 중(띠');
    await page.getByTestId('calendar-day-2027-01-01').click();
    await expect(page.getByTestId('calendar-item-list')).toContainText('진행 중');
    await expect(page.getByTestId('calendar-day-2027-01-01').locator('[data-calendar-start="1"]')).toBeVisible();
  });

  test('1280 — korea-festivals grid without ongoing bands', async ({ page }) => {
    await page.clock.install({ time: new Date('2027-01-15T03:00:00.000Z') });
    await clearFestivalListSessionCache(page);
    await installCalendarFestivalFixture(page);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/calendar?tab=korea-festivals&month=2027-01');
    await expect(page.locator('[data-calendar-ongoing="1"]')).toHaveCount(0);
    await clipScreenshot(page, 'calendar-hub-1280-ko-festivals-no-band.png', 1280, 800);
  });

  test.describe('calendar detail return — 390 and 1280', () => {
    for (const width of [390, 1280]) {
      test(`${width} — festival, world event, anniversary blog, scenic return to calendar`, async ({
        page,
      }) => {
        test.setTimeout(240_000);
        const height = width === 1280 ? 800 : 844;
        await page.setViewportSize({ width, height });
        await page.clock.install({ time: new Date('2027-01-16T03:00:00.000Z') });
        const calendarUrl =
          '/calendar?tab=anniversaries&month=2027-01&date=2027-01-16&item=ann-01';

        await page.goto(calendarUrl);
        await expect(page).toHaveURL(/date=2027-01-16/);
        await expect(page.getByTestId('anniversary-detail-card')).toBeVisible();

        const scrollMain = page.locator('[data-calendar-hub-scroll]');

        await clearFestivalListSessionCache(page);
        await installCalendarFestivalFixture(page);

        await page.getByTestId('calendar-hub-tabs').getByRole('link', { name: '한국의 축제' }).click();
        await expect(page).toHaveURL(/tab=korea-festivals/);
        await expect(page.getByTestId('festival-link-507599')).toBeVisible({ timeout: 60_000 });
        await page.getByTestId('calendar-day-2027-01-15').click();
        await page.getByTestId('festival-link-507599').click();
        await expect(page).toHaveURL(/festival=507599/, { timeout: 30_000 });
        await page.goBack();
        await expect(page).toHaveURL(/\/calendar\?.*tab=korea-festivals/);
        await page.getByTestId('festival-link-507599').click();
        await clickFestivalViewportClose(page);
        await expect(page).toHaveURL(/\/calendar\?.*tab=korea-festivals/);

        await page.getByTestId('calendar-hub-tabs').getByRole('link', { name: '세계의 행사' }).click();
        await page.getByTestId('calendar-day-2027-01-01').click();
        const worldLink = page.getByTestId('world-event-link-vienna-staatsoper-season-2026').first();
        await worldLink.click();
        await expect(page).toHaveURL(/\/world-events\//, { timeout: 30_000 });
        await page.goBack();
        await expect(page).toHaveURL(/\/calendar\?.*tab=world-events/);
        await page.getByTestId('world-event-link-vienna-staatsoper-season-2026').first().click();
        await page.getByRole('button', { name: '행사 목록' }).click();
        await expect(page).toHaveURL(/\/calendar\?.*tab=world-events/);

        await page.goto(calendarUrl);
        await page.getByTestId('anniversary-blog-link').click();
        await expect(page).toHaveURL(/\/blog\/e\//, { timeout: 30_000 });
        await page.goBack();
        await expect(page).toHaveURL(/\/calendar\?.*tab=anniversaries.*item=ann-01/);
        await page.getByTestId('anniversary-blog-link').click();
        await page.locator('[data-logbook-detail-back]').click();
        await expect(page).toHaveURL(/\/calendar\?.*tab=anniversaries.*item=ann-01/);

        await page.goto(calendarUrl);
        await scrollMain.evaluate((el) => {
          el.scrollTop = 240;
        });
        const scrollBeforeScenic = await scrollMain.evaluate((el) => el.scrollTop);
        const scenicReturnPath = await page.evaluate(() => {
          const main = document.querySelector('[data-calendar-hub-scroll]');
          sessionStorage.setItem(
            'gateo:calendar-hub-scroll',
            String(main instanceof HTMLElement ? main.scrollTop : 0),
          );
          return location.pathname + location.search;
        });
        const festViewportClose = page.locator('body > button[aria-label="닫기"]');
        if (await festViewportClose.isVisible().catch(() => false)) {
          await festViewportClose.click();
        }
        const scenicHref = `/korea/theme/scenic?spot=gongsanseong&returnTo=${encodeURIComponent(
          scenicReturnPath,
        )}`;
        await page.goto(scenicHref, { waitUntil: 'domcontentloaded' });
        await expect(page).toHaveURL(/\/korea\/theme\/scenic/, { timeout: 30_000 });
        const scenicBack = page.getByTitle(/이전 · 테마|Back/i).first();
        await expect(scenicBack).toBeVisible({ timeout: 30_000 });
        await scenicBack.evaluate((el) => el.click());
        await expect(page).toHaveURL(/\/calendar\?.*item=ann-01/, { timeout: 30_000 });
        await page.goto(scenicHref, { waitUntil: 'domcontentloaded' });
        await page.goBack();
        await expect(page).toHaveURL(/\/calendar\?.*item=ann-01/, { timeout: 30_000 });

        await page.evaluate((scrollY) => {
          sessionStorage.setItem('gateo:calendar-hub-scroll', String(scrollY));
        }, scrollBeforeScenic);
        await page.goto(calendarUrl);

        await expect.poll(async () => {
          const top = await scrollMain.evaluate((el) => el.scrollTop);
          return Math.abs(top - scrollBeforeScenic);
        }).toBeLessThanOrEqual(48);
      });
    }

    test('390 — festival opened from /korea home still closes on festival home', async ({ page }) => {
      await page.clock.install({ time: new Date('2027-01-15T03:00:00.000Z') });
      await page.setViewportSize({ width: 390, height: 844 });
      await clearFestivalListSessionCache(page);
      await installCalendarFestivalFixture(page);
      await page.goto('/korea/', { waitUntil: 'domcontentloaded' });
      const card = page.locator('[data-festival-id="507599"]').first();
      await expect(card).toBeVisible({ timeout: 60_000 });
      await card.click();
      await expect(page).toHaveURL(/festival=507599/, { timeout: 30_000 });
      await clickFestivalViewportClose(page);
      await expect(page).toHaveURL(/\/korea\/?(?:\?|$)/);
      await expect(page).not.toHaveURL(/festival=/);
    });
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

    async function expectHolidayLabelAndStartDotDoNotOverlap(page, iso) {
      const dayBtn = page.getByTestId(`calendar-day-${iso}`);
      const label = dayBtn.locator('[data-calendar-holiday-label="1"]');
      const dot = dayBtn.locator('[data-calendar-start="1"]');
      await expect(label).toBeVisible();
      await expect(dot).toBeVisible();
      const labelBox = await label.boundingBox();
      const dotBox = await dot.boundingBox();
      expect(labelBox).toBeTruthy();
      expect(dotBox).toBeTruthy();
      const separatedHorizontally =
        labelBox.x + labelBox.width <= dotBox.x + 0.5 ||
        dotBox.x + dotBox.width <= labelBox.x + 0.5;
      const separatedVertically =
        labelBox.y + labelBox.height <= dotBox.y + 0.5 ||
        dotBox.y + dotBox.height <= labelBox.y + 0.5;
      expect(separatedHorizontally || separatedVertically).toBe(true);
    }

    for (const width of [390, 1280]) {
      test(`B3 — holiday label and start dot do not overlap on ${width}px (2027-02-06)`, async ({
        page,
      }) => {
        const height = width === 1280 ? 800 : 844;
        await page.setViewportSize({ width, height });
        await page.goto('/calendar?month=2027-02');
        await expectHolidayLabelAndStartDotDoNotOverlap(page, '2027-02-06');
      });
    }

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

    async function expectNoTrustBarOverlap(page, locator) {
      const trustBar = page.locator('[data-testid="home-about-row"]:visible').first();
      await expect(trustBar).toBeVisible();
      const contentBox = await readBox(locator);
      const trustBox = await readBox(trustBar);
      expect(
        overlaps(contentBox, trustBox),
        'scroll content overlaps fixed trust link bar',
      ).toBe(false);
      expect(contentBox.bottom).toBeLessThanOrEqual(trustBox.top + 1);
    }

    for (const width of [390, 1280]) {
      test(`B5 — detail end and list last card clear trust bar (${width}px)`, async ({
        page,
      }) => {
        const height = width === 1280 ? 800 : 844;
        await page.setViewportSize({ width, height });
        await page.goto(
          '/calendar?tab=anniversaries&month=2027-02&date=2027-02-25&item=ann-07',
        );
        await expect(page.getByTestId('anniversary-detail-card')).toBeVisible();
        const scrollMain = page.locator('[data-calendar-hub-scroll]');
        await scrollMain.evaluate((el) => {
          el.scrollTop = el.scrollHeight;
        });
        await expectNoTrustBarOverlap(
          page,
          page.getByTestId('anniversary-section-korea-body'),
        );
        await expectNoTrustBarOverlap(
          page,
          page.getByTestId('calendar-item-list').locator('li').last(),
        );
      });
    }

    for (const { width, height, langPath, groupLabel, headlineRe, roseRe, shot } of [
      {
        width: 390,
        height: 844,
        langPath: '',
        groupLabel: '이날 시작',
        headlineRe: /1월 1일 \(금\)/,
        roseRe: /로즈 퍼레이드/,
        shot: 'calendar-world-events-2027-01-01-390-ko-after.png',
      },
      {
        width: 1280,
        height: 800,
        langPath: '',
        groupLabel: '이날 시작',
        headlineRe: /1월 1일 \(금\)/,
        roseRe: /로즈 퍼레이드/,
        shot: 'calendar-world-events-2027-01-01-1280-ko-after.png',
      },
      {
        width: 390,
        height: 844,
        langPath: '&lang=en',
        groupLabel: 'This day',
        headlineRe: /Fri, Jan 1/,
        roseRe: /Rose Parade/,
        shot: 'calendar-world-events-2027-01-01-390-en-after.png',
      },
      {
        width: 1280,
        height: 800,
        langPath: '&lang=en',
        groupLabel: 'This day',
        headlineRe: /Fri, Jan 1/,
        roseRe: /Rose Parade/,
        shot: 'calendar-world-events-2027-01-01-1280-en-after.png',
      },
    ]) {
      test(`C1 — world events 2027-01-01 list groups (${width}px${langPath ? ', en' : ', ko'})`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height });
        await page.goto(
          `/calendar?tab=world-events&month=2027-01&date=2027-01-01${langPath}`,
        );
        await expect(page.getByTestId('calendar-item-list-headline')).toHaveText(headlineRe);
        const startsGroup = page.getByTestId('calendar-list-group-starts-today');
        await expect(startsGroup).toBeVisible();
        await expect(startsGroup).toContainText(groupLabel);
        const firstEventLink = page
          .getByTestId('calendar-item-list')
          .getByTestId(/^world-event-link-/)
          .first();
        await expect(firstEventLink).toContainText(roseRe);
        await expect(
          page.getByTestId('world-event-link-los-angeles-rose-parade-2027'),
        ).toBeVisible();
        await clipScreenshot(page, shot, width, height);
      });
    }

    for (const width of [390, 1280]) {
      test(`B4a — English Edsa hides empty meaning/korea sections (${width}px)`, async ({
        page,
      }) => {
        const height = width === 1280 ? 800 : 844;
        await page.setViewportSize({ width, height });
        await page.goto(
          '/calendar?lang=en&tab=anniversaries&month=2027-02&date=2027-02-25&item=ann-07',
        );
        await expect(page.getByTestId('anniversary-detail-card')).toBeVisible();
        await expect(page.getByTestId('anniversary-section-historical')).toContainText(
          'Historical background',
        );
        await expect(page.getByTestId('anniversary-section-historical-body')).toBeVisible();
        const enBody = (await page.getByTestId('anniversary-section-historical-body').innerText()).trim();
        expect(enBody.length).toBeGreaterThan(0);
        expect(enBody).toMatch(/EDSA|Marcos/i);
        expect(enBody).not.toMatch(/[\uAC00-\uD7A3]/);
        await expect(page.getByTestId('anniversary-section-meaning')).toHaveCount(0);
        await expect(page.getByTestId('anniversary-section-korea')).toHaveCount(0);
        await clipScreenshot(page, `calendar-edsa-en-${width}-after.png`, width, height);
      });
    }

    for (const width of [390, 1280]) {
      test(`B4 — anniversary three section headings and bodies visible (${width}px, Edsa)`, async ({
        page,
      }) => {
        const height = width === 1280 ? 800 : 844;
        await page.setViewportSize({ width, height });
        await page.goto(
          '/calendar?tab=anniversaries&month=2027-02&date=2027-02-25&item=ann-07',
        );
        await expect(page.getByTestId('anniversary-detail-card')).toBeVisible();
        await expect(page.getByTestId('anniversary-section-historical')).toContainText(
          '역사적 배경',
        );
        await expect(page.getByTestId('anniversary-section-meaning')).toContainText(
          '오늘날의 의미',
        );
        await expect(page.getByTestId('anniversary-section-korea')).toContainText(
          '한국에서 떠올려 보면',
        );
        await expect(page.getByTestId('anniversary-section-historical-body')).toBeVisible();
        await expect(page.getByTestId('anniversary-section-meaning-body')).toBeVisible();
        await expect(page.getByTestId('anniversary-section-korea-body')).toBeVisible();
      });
    }

    test('B3 — 2027-02 Korean public holidays, day headline updates, 375 grid overflow', async ({
      page,
    }) => {
      await page.setViewportSize({ width: 375, height: 844 });
      await page.goto('/calendar?month=2027-02');
      const listHeadline = page.getByTestId('calendar-item-list-headline');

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
          .toMatch(/2월 \d+일 \(.+\)/);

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

          const dayNum = iso.slice(-2).replace(/^0/, '');
          await dayBtn.click();
          await expect(listHeadline).toHaveText(new RegExp(`2월 ${dayNum}일 \\(.+\\)`));
          if (holidayOnlyDays.includes(iso) && tabName === '세계의 기념일') {
            await expect(page.getByTestId('calendar-item-list')).toContainText(
              '이 날짜에 표시할 항목이 없어요',
            );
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