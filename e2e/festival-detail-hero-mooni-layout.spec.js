/**
 * Festival detail — desktop hero aspect fit + MOONi FAB vs inline (mocked TourAPI only).
 */
import { test, expect } from '@playwright/test';
import {
  installFestivalDetailHeroMooniFixtures,
  LANDSCAPE_FESTIVAL_ID,
  PORTRAIT_FESTIVAL_IDS,
  festivalRow,
} from './festival-detail-hero-mooni-fixture.js';

const OUT_DIR = '/opt/cursor/artifacts/festival-detail-hero-mooni';

/** @param {{ x: number, y: number, width: number, height: number } | null} box */
function playwrightBoxToIntersect(box) {
  if (!box) return null;
  return { x: box.x, y: box.y, w: box.width, h: box.height };
}

/** @param {{ x: number, y: number, w: number, h: number } | null} a @param {{ x: number, y: number, w: number, h: number } | null} b */
function boxesIntersect(a, b) {
  if (!a || !b || a.w <= 0 || a.h <= 0 || b.w <= 0 || b.h <= 0) return false;
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

const MIN_HERO_PAINTED_WIDTH_SHARE = 0.72;

async function waitHeroDecoded(page) {
  const img = page.locator('[data-festival-hero] img[data-festival-photo]').first();
  await expect(img).toBeAttached({ timeout: 60_000 });
  await expect(async () => {
    const nw = await img.evaluate((el) => el.naturalWidth);
    expect(nw).toBeGreaterThan(0);
  }).toPass({ timeout: 60_000 });
  await expect(page.locator('[data-festival-hero][data-festival-hero-decoded="true"]')).toBeVisible({
    timeout: 30_000,
  });
  await expect(page.locator('[data-festival-hero-frame][data-festival-hero-sized="1"]')).toBeVisible({
    timeout: 15_000,
  });
}

async function heroPaintedWidthShare(page) {
  return page.evaluate(() => {
    const frame = document.querySelector('[data-festival-hero-frame]');
    const img = document.querySelector('[data-festival-hero] img[data-festival-photo]');
    if (!frame || !img?.naturalWidth || !img.naturalHeight) return 0;
    const frameBox = frame.getBoundingClientRect();
    if (frameBox.width < 1 || frameBox.height < 1) return 0;
    const fit = Math.min(frameBox.width / img.naturalWidth, frameBox.height / img.naturalHeight);
    return (img.naturalWidth * fit) / frameBox.width;
  });
}

async function openFestival(page, festivalId) {
  await page.goto(`/korea?festival=${festivalId}&lang=ko`, { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#korea-festival-sheet-title')).toBeVisible({ timeout: 60_000 });
  await waitHeroDecoded(page);
}

async function scrollFestivalSheetToEnd(page) {
  const scroller = page.locator('[data-festival-sheet-scroll]');
  await expect(scroller).toBeVisible({ timeout: 30_000 });
  await scroller.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  await page.waitForTimeout(400);
}

function boxWithinViewport(box, viewport) {
  if (!box) return false;
  const margin = 2;
  return (
    box.x >= -margin
    && box.y >= -margin
    && box.x + box.width <= viewport.width + margin
    && box.y + box.height <= viewport.height + margin
  );
}

async function scrollInlineMooniIntoView(page) {
  const inline = page.locator('[data-festival-mooni-inline]').first();
  await expect(inline).toBeVisible({ timeout: 30_000 });
  await inline.scrollIntoViewIfNeeded();
  await page.evaluate(() => {
    const node = document.querySelector('[data-festival-mooni-inline]');
    if (node) node.scrollIntoView({ block: 'center', inline: 'nearest' });
  });
  await page.waitForTimeout(300);
}

async function assertMooniFabClearOfInline(page) {
  const inline = page.locator('[data-festival-mooni-inline]').first();
  await expect(inline).toBeVisible();
  const inlineBox = playwrightBoxToIntersect(await inline.boundingBox());
  const fab = page.getByRole('button', { name: '무니에게 묻기', exact: true });
  const fabCount = await fab.count();
  if (fabCount === 0) return;
  if (!(await fab.isVisible())) return;
  const fabBox = playwrightBoxToIntersect(await fab.boundingBox());
  expect(boxesIntersect(fabBox, inlineBox)).toBe(false);
}

test.describe('festival detail hero aspect + MOONi layout (mock)', () => {
  test.beforeEach(async ({ context }) => {
    await installFestivalDetailHeroMooniFixtures(context);
  });

  for (const width of [1280, 1440]) {
    test(`portrait hero fills frame at ${width}`, async ({ page }) => {
      const height = width === 1280 ? 800 : 900;
      await page.setViewportSize({ width, height });
      await openFestival(page, PORTRAIT_FESTIVAL_IDS[0]);
      const share = await heroPaintedWidthShare(page);
      expect(share).toBeGreaterThanOrEqual(MIN_HERO_PAINTED_WIDTH_SHARE);
    });

    test(`landscape hero fills frame at ${width}`, async ({ page }) => {
      const height = width === 1280 ? 800 : 900;
      await page.setViewportSize({ width, height });
      await openFestival(page, LANDSCAPE_FESTIVAL_ID);
      const share = await heroPaintedWidthShare(page);
      expect(share).toBeGreaterThanOrEqual(MIN_HERO_PAINTED_WIDTH_SHARE);
    });
  }

  for (const { width, height } of [
    { width: 1280, height: 800 },
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
  ]) {
    test(`MOONi FAB does not overlap inline @${width}x${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await openFestival(page, PORTRAIT_FESTIVAL_IDS[0]);
      await scrollInlineMooniIntoView(page);
      await assertMooniFabClearOfInline(page);
    });
  }

  test('MOONi FAB stays in viewport after scroll to bottom @1280x800', async ({ page }) => {
    const viewport = { width: 1280, height: 800 };
    await page.setViewportSize(viewport);
    await openFestival(page, PORTRAIT_FESTIVAL_IDS[0]);
    await scrollFestivalSheetToEnd(page);
    const fab = page.locator('[data-festival-mooni-fab]');
    if ((await fab.count()) === 0) return;
    await expect(fab).toBeVisible();
    const fabBox = await fab.boundingBox();
    expect(boxWithinViewport(fabBox, viewport)).toBe(true);
    await assertMooniFabClearOfInline(page);
  });
});

test.describe('festival detail hero + MOONi captures (mock)', () => {
  test.beforeEach(async ({ context }) => {
    await installFestivalDetailHeroMooniFixtures(context);
  });

  const captureCases = [
    ...PORTRAIT_FESTIVAL_IDS.map((id) => ({ id, kind: 'portrait' })),
    { id: LANDSCAPE_FESTIVAL_ID, kind: 'landscape' },
  ];

  for (const viewport of [
    { width: 1280, height: 800, dpr: 1, tag: '1280x800' },
    { width: 1440, height: 900, dpr: 1, tag: '1440x900' },
    { width: 390, height: 844, dpr: 2, tag: '390x844-dpr2' },
  ]) {
    for (const { id } of captureCases) {
      test(`capture ${id} @${viewport.tag}`, async ({ page, browserName }) => {
        test.skip(browserName !== 'chromium', 'capture chromium');
        await page.setViewportSize({
          width: viewport.width,
          height: viewport.height,
        });
        if (viewport.dpr > 1) {
          await page.emulateMedia({ reducedMotion: 'reduce' });
        }
        const row = festivalRow(id);
        await openFestival(page, id);
        await page.screenshot({
          path: `${OUT_DIR}/${id}-hero-top-${viewport.tag}.png`,
          clip: { x: 0, y: 0, width: viewport.width, height: viewport.height },
        });
        await scrollInlineMooniIntoView(page);
        await assertMooniFabClearOfInline(page);
        await page.screenshot({
          path: `${OUT_DIR}/${id}-mooni-inline-fab-${viewport.tag}.png`,
          clip: { x: 0, y: 0, width: viewport.width, height: viewport.height },
        });
        expect(row?.title).toBeTruthy();
      });
    }
  }
});