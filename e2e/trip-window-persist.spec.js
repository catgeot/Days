/**
 * VITE_GATEO_TRIP_WINDOW_PERSIST=1 — stay dates survive reload and place navigation.
 *
 * npx playwright test -c playwright.config.trip-window-persist.js
 */
import { test, expect } from '@playwright/test';
import { MRT_STAY_IGUAZU_CONTRACT_FIXTURE } from './fixtures/mrtStayIguazuContract.fixture.mjs';

async function mockStays(page) {
  const { items, usedKeyword, region, totalCount } = MRT_STAY_IGUAZU_CONTRACT_FIXTURE;
  await page.route('**/functions/v1/fetch-mrt-stays', async (route) => {
    const body = route.request().postDataJSON?.() || {};
    if (body.geocodeItems) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true, items: body.geocodeItems }),
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        ok: true,
        usedKeyword: usedKeyword || '이구아수 폭포',
        region: region || { regionId: 9001 },
        totalCount: totalCount ?? items.length,
        items,
      }),
    });
  });
}

function toDisplayLabel(ymd) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(ymd));
  if (!m) return ymd;
  return `${Number(m[1])}.${Number(m[2])}.${Number(m[3])}`;
}

async function addDaysFromToday(page, offsetDays) {
  return page.evaluate((days) => {
    const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' });
    const base = new Date();
    base.setDate(base.getDate() + days);
    return fmt.format(base);
  }, offsetDays);
}

async function openStayPanel(page) {
  await page.goto('/place/iguazu-falls?open=stay&lang=ko', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('region', { name: '숙소 목록' })).toBeVisible({ timeout: 60_000 });
}

async function pickStayDates(page, checkInYmd, checkOutYmd) {
  await page.getByRole('button', { name: '체크인·체크아웃 날짜 선택' }).click();
  const dialog = page.getByRole('dialog', { name: '숙소 일정 선택' });
  await expect(dialog).toBeVisible({ timeout: 30_000 });

  const pickDay = async (ymd) => {
    const day = Number(String(ymd).slice(8, 10));
    const buttons = dialog.getByRole('button').filter({ hasText: new RegExp(`^${day}$`) });
    const count = await buttons.count();
    for (let i = 0; i < count; i += 1) {
      const btn = buttons.nth(i);
      if (await btn.isEnabled()) {
        await btn.click();
        return;
      }
    }
    throw new Error(`could not pick day ${day} for ${ymd}`);
  };

  await pickDay(checkInYmd);
  await pickDay(checkOutYmd);
  const apply = dialog.getByRole('button', { name: '변경하기' });
  await expect(apply).toBeEnabled({ timeout: 15_000 });
  await apply.click();
  await expect(dialog).toBeHidden({ timeout: 30_000 });
}

async function readStayDateLabels(page) {
  const bar = page.getByRole('button', { name: '체크인·체크아웃 날짜 선택' });
  const text = await bar.innerText();
  const matches = text.match(/\d{4}\.\d{1,2}\.\d{1,2}/g) || [];
  return matches;
}

test.beforeEach(async ({ page }) => {
  await mockStays(page);
});

test.describe('trip window persist', () => {
  test('changing stay dates survives page reload', async ({ page }) => {
    const checkIn = await addDaysFromToday(page, 12);
    const checkOut = await addDaysFromToday(page, 15);
    await openStayPanel(page);
    await pickStayDates(page, checkIn, checkOut);

    const beforeReload = await readStayDateLabels(page);
    expect(beforeReload).toEqual([toDisplayLabel(checkIn), toDisplayLabel(checkOut)]);

    await page.reload({ waitUntil: 'domcontentloaded' });
    await openStayPanel(page);
    const afterReload = await readStayDateLabels(page);
    expect(afterReload).toEqual(beforeReload);
  });

  test('navigating to another place keeps stay dates', async ({ page }) => {
    const checkIn = await addDaysFromToday(page, 10);
    const checkOut = await addDaysFromToday(page, 13);
    await openStayPanel(page);
    await pickStayDates(page, checkIn, checkOut);
    const labelsA = await readStayDateLabels(page);

    await page.goto('/place/khao-lak?open=stay&lang=ko', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('region', { name: '숙소 목록' })).toBeVisible({
      timeout: 60_000,
    });
    const labelsB = await readStayDateLabels(page);
    expect(labelsB).toEqual(labelsA);
  });
});