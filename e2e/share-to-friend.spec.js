import fs from 'node:fs';
import path from 'node:path';
import { test, expect } from './fixtures.js';
import { installFestivalTourApiFixtures, E2E_FESTIVAL_ID } from './mooni-festival-tourapi-fixture.js';

const screenshotDir =
  process.env.PLAYWRIGHT_SCREENSHOT_DIR || path.join('test-results', 'share-to-friend');
const LABEL = '같이 갈 사람에게 보내기';
const COPIED = '링크를 복사했어요';
const FESTIVAL_SHARE_URL =
  'https://www.gateo.kr/korea?festival=2989642&utm_source=share&utm_medium=webshare&utm_campaign=festival_2989642';
const FESTIVAL_COPY_URL =
  'https://www.gateo.kr/korea?festival=2989642&utm_source=share&utm_medium=copy&utm_campaign=festival_2989642';
const PLACE_SHARE_URL =
  'https://www.gateo.kr/place/paris?utm_source=share&utm_medium=webshare&utm_campaign=place_paris';
const PLACE_COPY_URL =
  'https://www.gateo.kr/place/paris?utm_source=share&utm_medium=copy&utm_campaign=place_paris';

function shareButton(page) {
  return page.getByRole('button', { name: LABEL });
}

async function installShareMock(page) {
  await page.addInitScript(() => {
    window.__sharePayloads = [];
    window.__copiedTexts = [];
    window.__GATEO_GA_EVENTS__ = [];
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      writable: true,
      value: async (data) => {
        window.__sharePayloads.push(data);
      },
    });
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (text) => {
          window.__copiedTexts.push(String(text));
        },
      },
    });
  });
}

async function installOfflineSupabase(context) {
  await context.route(/\.supabase\.co\//i, async (route) => {
    const url = route.request().url();
    if (/tourapi-proxy/i.test(url)) {
      await route.fallback();
      return;
    }
    const method = route.request().method().toUpperCase();
    if (method === 'OPTIONS') {
      await route.fulfill({
        status: 204,
        headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' },
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' },
      body: method === 'GET' ? '[]' : '{}',
    });
  });
}

async function dismissLocHint(page) {
  const close = page.getByRole('main').getByRole('button', { name: /^닫기$|^Close$/i }).first();
  try {
    await close.waitFor({ state: 'visible', timeout: 1500 });
    await close.click({ timeout: 2000 });
  } catch {
    /* location hint not shown, or the festival sheet covers it */
  }
}

async function openFestival(page) {
  process.env.MOONI_TOURAPI_STUB_ONLY = '1';
  await installOfflineSupabase(page.context());
  await installFestivalTourApiFixtures(page.context(), { festivalId: E2E_FESTIVAL_ID });
  await page.goto(`/korea/?festival=${E2E_FESTIVAL_ID}&lang=ko`, {
    waitUntil: 'domcontentloaded',
    timeout: 120_000,
  });
  await dismissLocHint(page);
  await expect(page.getByRole('dialog', { name: /춘천대첩/ })).toBeVisible({ timeout: 120_000 });
}

async function openPlace(page) {
  await installOfflineSupabase(page.context());
  await page.goto('/place/paris?lang=ko', {
    waitUntil: 'domcontentloaded',
    timeout: 120_000,
  });
  await expect(page.locator('[data-place-gallery-scroll]')).toBeVisible({ timeout: 120_000 });
}

async function expectClearTarget(button) {
  const box = await button.boundingBox();
  expect(box).toBeTruthy();
  expect(box.height).totoBeGreaterThanOrEqual(40);
  expect(box.width).totoBeGreaterThanOrEqual(40);
  const hit = await button.evaluate((el) => {
    const rect = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const top = document.elementFromPoint(cx, cy);
    const covered = !(top === el || el.contains(top));
    const overlaps = [];
    for (const node of document.querySelectorAll('button, a')) {
      if (node === el || el.contains(node) || node.contains(el)) continue;
      if (node.hasAttribute('data-festival-sheet-scrim')) continue;
      const other = node.getBoundingClientRect();
      const ix = Math.min(rect.right, other.right) - Math.max(rect.left, other.left);
      const iy = Math.min(rect.bottom, other.bottom) - Math.max(rect.top, other.top);
      if (ix <= 2 || iy <= 2) continue;
      const px = (Math.max(rect.left, other.left) + Math.min(rect.right, other.right)) / 2;
      const py = (Math.max(rect.top, other.top) + Math.min(rect.bottom, other.bottom)) / 2;
      const hitNode = document.elementFromPoint(px, py);
      if (hitNode === node || node.contains(hitNode)) {
        overlaps.push((node.getAttribute('aria-label') || node.textContent || node.tagName).trim().slice(0, 40));
      }
    }
    return {
      covered,
      overlaps,
      color: style.color,
      background: style.backgroundColor,
      text: (el.textContent || '').trim(),
    };
  });
  expect(hit.covered, 'share button is covered').toBe(false);
  expect(hit.overlaps, JSON.stringify(hit.overlaps)).toEqual([]);
  expect(hit.text).toBe(LABEL);
  expect(hit.color).not.toBe(hit.background);
  expect(hit.background).not.toBe('rgba(0, 0, 0, 0)');
}

async function expectToastTopmost(page) {
  const toast = page.locator('[data-share-to-friend-toast]');
  await expect(toast).toBeVisible();
  const topmost = await toast.evaluate((el) => {
    const rect = el.getBoundingClientRect();
    const top = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
    return top === el || el.contains(top);
  });
  expect(topmost).toBe(true);
}

async function expectFestivalToastClearsMooni(page) {
  const mooni = page.locator('[data-festival-mooni-inline]');
  await expect(mooni).toBeVisible();
  const boxes = await page.evaluate(() => {
    const toast = document.querySelector('[data-share-to-friend-toast]');
    const button = document.querySelector('[data-festival-mooni-inline]');
    const a = toast.getBoundingClientRect();
    const b = button.getBoundingClientRect();
    return {
      ix: Math.min(a.right, b.right) - Math.max(a.left, b.left),
      iy: Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top),
    };
  });
  expect(boxes.ix > 0 && boxes.iy > 0, JSON.stringify(boxes)).toBe(false);
}

async function shot(page, name, width) {
  fs.mkdirSync(screenshotDir, { recursive: true });
  const filePath = path.join(screenshotDir, `${name}.png`);
  await page.screenshot({
    path: filePath,
    clip: { x: 0, y: 0, width, height: 844 },
  });
  return filePath;
}

test.describe('share to friend flag off @flagOff', () => {
  test('festival detail has no share button', async ({ page }) => {
    await openFestival(page);
    await expect(shareButton(page)).toHaveCount(0);
  });

  test('place page has no share button', async ({ page }) => {
    await openPlace(page);
    await expect(shareButton(page)).toHaveCount(0);
  });
});

test.describe('share to friend flag on @flagOn', () => {
  test('festival share sheet, copy fallback, and screenshot', async ({ page }, testInfo) => {
    const width = testInfo.project.use.viewport?.width ?? 390;
    await installShareMock(page);
    await openFestival(page);
    const button = shareButton(page);
    await expect(button).toBeVisible();
    await button.scrollIntoViewIfNeeded();
    await expectClearTarget(button);
    await shot(page, `festival-${testInfo.project.name}`, width);

    await button.click();
    await expect
      .poll(() => page.evaluate(() => window.__sharePayloads?.[0]?.url || ''))
      .toBe(FESTIVAL_SHARE_URL);
    await expect
      .poll(() =>
        page.evaluate(() =>
          (window.__GATEO_GA_EVENTS__ || []).some(
            (event) =>
              event.name === 'share_click' &&
              event.params?.surface === 'festival' &&
              event.params?.item_id === '2989642' &&
              event.params?.method === 'share',
          ),
        ),
      )
      .toBe(true);

    await page.evaluate(() => {
      Object.defineProperty(navigator, 'share', { configurable: true, writable: true, value: undefined });
    });
    await button.click();
    await expect(page.locator('[data-share-to-friend-toast]')).toHaveText(COPIED);
    if (width === 390) {
      await expectToastTopmost(page);
      await expectFestivalToastClearsMooni(page);
    }
    await expect
      .poll(() => page.evaluate(() => window.__copiedTexts?.at(-1) || ''))
      .toBe(FESTIVAL_COPY_URL);
    await expect
      .poll(() =>
        page.evaluate(() =>
          (window.__GATEO_GA_EVENTS__ || []).some(
            (event) =>
              event.name === 'share_click' &&
              event.params?.method === 'copy' &&
              event.params?.surface === 'festival',
          ),
        ),
      )
      .toBe(true);
  });

  test('place share sheet, copy fallback, and screenshot', async ({ page }, testInfo) => {
    const width = testInfo.project.use.viewport?.width ?? 390;
    await installShareMock(page);
    await openPlace(page);
    const button = shareButton(page);
    await expect(button).toBeVisible({ timeout: 90_000 });
    await button.scrollIntoViewIfNeeded();
    await expectClearTarget(button);
    await shot(page, `place-${testInfo.project.name}`, width);

    await button.click();
    await expect
      .poll(() => page.evaluate(() => window.__sharePayloads?.[0]?.url || ''))
      .toBe(PLACE_SHARE_URL);
    await expect
      .poll(() =>
        page.evaluate(() =>
          (window.__GATEO_GA_EVENTS__ || []).some(
            (event) =>
              event.name === 'share_click' &&
              event.params?.surface === 'place' &&
              event.params?.item_id === 'paris' &&
              event.params?.method === 'share',
          ),
        ),
      )
      .toBe(true);

    await page.evaluate(() => {
      Object.defineProperty(navigator, 'share', { configurable: true, writable: true, value: undefined });
    });
    await button.click();
    await expect(page.locator('[data-share-to-friend-toast]')).toHaveText(COPIED);
    if (width === 390) {
      await expectToastTopmost(page);
      await shot(page, 'place-toast-390', width);
    }
    await expect
      .poll(() => page.evaluate(() => window.__copiedTexts?.at(-1) || ''))
      .toBe(PLACE_COPY_URL);
    await expect
      .poll(() =>
        page.evaluate(() =>
          (window.__GATEO_GA_EVENTS__ || []).some(
            (event) => event.name === 'share_click' && event.params?.method === 'copy' && event.params?.item_id === 'paris',
          ),
        ),
      )
      .toBe(true);
  });
});
