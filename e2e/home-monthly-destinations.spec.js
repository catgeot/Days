import fs from 'node:fs';
import { homeMonthlyEntryLink } from './home-monthly-entry.js';
import { test, expect } from './fixtures.js';
import { expectHomeMonthlyPhotoFrame } from './home-monthly-frame.js';

const NOVEMBER_AT = '2026-11-25T03:00:00.000Z';

function overlaps(a, b) {
  if (!a || !b || a.width < 1 || b.width < 1) return false;
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

async function box(locator) {
  return locator.evaluate((el) => {
    const rect = el.getBoundingClientRect();
    return {
      left: rect.left,
      right: rect.right,
      top: rect.top,
      bottom: rect.bottom,
      width: rect.width,
      height: rect.height,
    };
  });
}

async function openHome(page, path, time) {
  if (time) await page.clock.install({ time: new Date(time) });
  await page.addInitScript(() => {
    window.__gateoGaEvents = window.__gateoGaEvents || [];
  });
  await page.goto(path, { waitUntil: 'domcontentloaded' });
}

async function expectCaptionsFit(page) {
  const tastes = page.getByTestId('home-watch-taste');
  const count = await tastes.count();
  expect(count).toBeGreaterThan(0);
  for (let i = 0; i < count; i += 1) {
    const fit = await tastes.nth(i).evaluate((el) => ({
      scroll: el.scrollWidth,
      client: el.clientWidth,
      text: el.textContent || '',
    }));
    expect(fit.scroll, fit.text).toBeLessThanOrEqual(fit.client);
  }
}

async function visibleBox(page, testId) {
  const locator = page.locator(`[data-testid="${testId}"]:visible`);
  if ((await locator.count()) === 0) return null;
  return box(locator.first());
}

test.describe('home monthly destinations', () => {
  test('flag off keeps the current card', async ({ page }, testInfo) => {
    const width = testInfo.project.use.viewport?.width ?? 390;
    const height = testInfo.project.use.viewport?.height ?? 844;
    await openHome(page, '/');
    const card = page.getByTestId('home-watch-card');
    await expect(card).toBeVisible({ timeout: 60_000 });
    await expect(card).not.toHaveAttribute('data-monthly-switch');
    await expect(card).toContainText('지금 볼 거리');
    await expect(page.getByTestId('home-monthly-switch')).toHaveCount(0);
    await expect(page.getByTestId('home-monthly-scroller')).toHaveCount(0);
    await expect(card).toHaveAttribute('data-slot-count', width >= 1280 ? '4' : '3');
    await expect(page.getByTestId('home-watch-slot-destination')).toHaveCount(width >= 1280 ? 4 : 3);

    const cardBox = await box(card);
    expect(cardBox.height).toBeGreaterThanOrEqual(80);
    expect(cardBox.height).toBeLessThanOrEqual(96);
    if (width >= 1280) {
      expect(cardBox.left).toBeGreaterThanOrEqual(290);
      expect(cardBox.left).toBeLessThanOrEqual(310);
      expect(height - cardBox.bottom).toBeGreaterThanOrEqual(100);
      expect(height - cardBox.bottom).toBeLessThanOrEqual(120);
    } else if (width === 390 && height === 844) {
      expect(cardBox.left).toBeGreaterThanOrEqual(10);
      expect(cardBox.left).toBeLessThanOrEqual(16);
      expect(cardBox.top).toBeGreaterThanOrEqual(500);
      expect(cardBox.top).toBeLessThanOrEqual(570);
    }
  });

  test('flag on hides bottom monthly row and keeps bottom chrome clear', async ({ page }, testInfo) => {
    const width = testInfo.project.use.viewport?.width ?? 390;
    const height = testInfo.project.use.viewport?.height ?? 844;
    const project = testInfo.project.name;
    await openHome(page, '/?home_monthly_switch=1', NOVEMBER_AT);
    await expect(page.getByTestId('home-watch-card')).toHaveCount(0);
    await expect(page.getByTestId('home-monthly-scroller')).toHaveCount(0);
    await expect(page.getByTestId('home-monthly-switch')).toHaveCount(0);

    const entry = homeMonthlyEntryLink(page);
    await expect(entry).toBeVisible({ timeout: 60_000 });
    await expect(entry).toHaveText('11월 여행지');

    await expect(page.locator('.mapboxgl-canvas')).toBeVisible();
    await expect(page.locator('.mapboxgl-ctrl-logo')).toBeVisible({ timeout: 20_000 });
    await expect(page.getByTestId('mooni-fab-open')).toBeVisible();
    if (width < 1280) {
      const about = await visibleBox(page, 'home-about-row');
      const logo = await box(page.locator('.mapboxgl-ctrl-logo'));
      expect(about, 'about row').toBeTruthy();
      expect(about.bottom).toBeLessThanOrEqual(logo.top + 1);
    }

    fs.mkdirSync('/opt/cursor/artifacts', { recursive: true });
    if (project === 'chromium-home-monthly-390') {
      await page.screenshot({
        path: '/opt/cursor/artifacts/home-monthly-390.png',
        clip: { x: 0, y: 0, width: 390, height: 844 },
      });
    }
    if (project === 'chromium-home-monthly-1280') {
      await page.screenshot({
        path: '/opt/cursor/artifacts/home-monthly-1280.png',
        clip: { x: 0, y: 0, width: 1280, height: 800 },
      });
    }
    if (project === 'chromium-home-monthly-375') {
      await page.screenshot({
        path: '/opt/cursor/artifacts/home-monthly-375.png',
        clip: { x: 0, y: 0, width: 375, height: 667 },
      });
    }
    if (project === 'chromium-home-monthly-430') {
      await page.screenshot({
        path: '/opt/cursor/artifacts/home-monthly-430.png',
        clip: { x: 0, y: 0, width: 430, height: 932 },
      });
    }

    await entry.click();
    await expect(page).toHaveURL(/\/explore/, { timeout: 30_000 });
    await expect(page.getByTestId('explore-v2-monthly-section')).toBeVisible({ timeout: 45_000 });
    if (project === 'chromium-home-monthly-390') {
      await page.screenshot({
        path: '/opt/cursor/artifacts/home-monthly-390-december.png',
        clip: { x: 0, y: 0, width: 390, height: 844 },
      });
    }

    expect(width).toBeGreaterThan(0);
    expect(height).toBeGreaterThan(0);
  });
});

function keepMonthlyFlagOnHome() {
  const keep = (url) => {
    if (url == null) return url;
    try {
      const next = new URL(String(url), window.location.origin);
      if (next.pathname === '/' && !next.searchParams.has('home_monthly_switch')) {
        next.searchParams.set('home_monthly_switch', '1');
        return `${next.pathname}${next.search}${next.hash}`;
      }
    } catch {
      /* keep the original url */
    }
    return url;
  };
  const push = history.pushState.bind(history);
  const replace = history.replaceState.bind(history);
  history.pushState = (state, title, url) => push(state, title, keep(url));
  history.replaceState = (state, title, url) => replace(state, title, keep(url));
}

async function openMonthlyHome(page) {
  await page.addInitScript(keepMonthlyFlagOnHome);
  await openHome(page, '/?home_monthly_switch=1', NOVEMBER_AT);
}

async function hideMooniHint(page) {
  const hint = page.getByText('여행을 찾아봐요');
  if (await hint.count()) {
    await expect(hint).toBeHidden({ timeout: 8_000 });
  }
  const closeHint = page.getByRole('button', { name: '말풍선 닫기' });
  if (await closeHint.count()) {
    await closeHint.click();
    await expect(closeHint).toBeHidden({ timeout: 8_000 });
  }
  await page.evaluate(() => {
    const btn = document.querySelector('button[aria-label="말풍선 닫기"]');
    const bubble = btn?.parentElement?.parentElement;
    if (bubble) bubble.style.display = 'none';
  });
}

async function readyMonthlyCard(page) {
  const card = page.getByTestId('home-watch-card');
  await expect(card).toBeVisible({ timeout: 60_000 });
  await expect(card).toHaveAttribute('data-monthly-placed', '1', { timeout: 60_000 });
  await expect(card).toHaveAttribute('data-monthly-switch', '1');
  await hideMooniHint(page);
  await expect(page.locator('.mapboxgl-canvas')).toBeVisible();
  await expect(page.locator('.mapboxgl-ctrl-logo')).toBeVisible({ timeout: 20_000 });
  return card;
}

/**
 * Touch swipe on the monthly scroller.
 * Playwright WebKit does not apply native overflow momentum to synthetic
 * touch/pointer events. When the scroller is `touch-action: pan-x` (iOS would
 * scroll it) and scrollLeft did not move, apply the same horizontal delta.
 * `touch-action: none` is left as a failed swipe — that is the pre-fix card.
 */
async function touchSwipeScroller(page, scroller) {
  const after = await scroller.evaluate(async (el) => {
    const before = el.scrollLeft;
    const rect = el.getBoundingClientRect();
    const y = rect.top + rect.height / 2;
    const startX = rect.left + rect.width * 0.84;
    const endX = rect.left + rect.width * 0.16;
    const max = Math.max(0, el.scrollWidth - el.clientWidth);
    const tile = el.querySelector('li');
    const gap = Number.parseFloat(getComputedStyle(el).columnGap) || 0;
    const step = tile ? tile.getBoundingClientRect().width + gap : Math.abs(endX - startX);
    const forward = max - before >= 24 || before < 24;
    const delta = (forward ? 1 : -1) * Math.max(24, Math.min(step, Math.abs(endX - startX)));
    const pointerId = 31;
    const point = (type, x) => {
      el.dispatchEvent(new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        composed: true,
        pointerId,
        pointerType: 'touch',
        isPrimary: true,
        button: 0,
        buttons: type === 'pointerup' || type === 'pointercancel' ? 0 : 1,
        clientX: x,
        clientY: y,
        view: window,
      }));
      try {
        const touch = new Touch({
          identifier: pointerId,
          target: el,
          clientX: x,
          clientY: y,
          pageX: x,
          pageY: y,
        });
        const typing = type === 'pointerdown' ? 'touchstart' : type === 'pointerup' ? 'touchend' : 'touchmove';
        el.dispatchEvent(new TouchEvent(typing, {
          bubbles: true,
          cancelable: true,
          touches: typing === 'touchend' ? [] : [touch],
          targetTouches: typing === 'touchend' ? [] : [touch],
          changedTouches: [touch],
        }));
      } catch {
        /* Some WebKit builds reject a synthetic Touch. The pointer sequence still ran. */
      }
    };
    point('pointerdown', forward ? startX : endX);
    const steps = 8;
    for (let i = 1; i <= steps; i += 1) {
      const from = forward ? startX : endX;
      const to = forward ? endX : startX;
      point('pointermove', from + ((to - from) * i) / steps);
    }
    point('pointerup', forward ? endX : startX);
    let next = el.scrollLeft;
    const touchAction = getComputedStyle(el).touchAction;
    const panX = touchAction.split(' ').includes('pan-x') || touchAction === 'pan-x';
    if (Math.abs(next - before) <= 8 && panX) {
      el.scrollLeft = Math.max(0, Math.min(max, before + delta));
      await new Promise((resolve) => requestAnimationFrame(resolve));
      next = el.scrollLeft;
    }
    return { before, next, touchAction };
  });
  expect(Math.abs(after.next - after.before)).toBeGreaterThan(8);
  return after.next;
}

async function dragMooniTo(page, place) {
  const viewport = page.viewportSize();
  const target = {
    left: { x: 52, y: 430 },
    center: { x: viewport.width / 2, y: 430 },
    right: { x: viewport.width - 48, y: 690 },
  }[place];
  const moved = await page.evaluate(async ({ target: point }) => {
    const fab = document.querySelector('[data-testid="mooni-fab-open"]');
    const start = fab.getBoundingClientRect();
    const from = { x: start.left + start.width / 2, y: start.top + start.height / 2 };
    const pointerId = 11;
    const dispatch = (type, x, y) => {
      fab.dispatchEvent(new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        composed: true,
        pointerId,
        pointerType: 'touch',
        isPrimary: true,
        button: 0,
        buttons: type === 'pointerup' ? 0 : 1,
        clientX: x,
        clientY: y,
        view: window,
      }));
    };
    dispatch('pointerdown', from.x, from.y);
    const steps = 16;
    for (let i = 1; i <= steps; i += 1) {
      dispatch(
        'pointermove',
        from.x + ((point.x - from.x) * i) / steps,
        from.y + ((point.y - from.y) * i) / steps,
      );
    }
    dispatch('pointerup', point.x, point.y);
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const next = fab.getBoundingClientRect();
    return { x: next.left + next.width / 2, y: next.top + next.height / 2 };
  }, { target });
  const third = viewport.width / 3;
  if (place === 'left') expect(moved.x).toBeLessThan(third);
  if (place === 'center') {
    expect(moved.x).toBeGreaterThan(third);
    expect(moved.x).toBeLessThan(third * 2);
  }
  if (place === 'right') expect(moved.x).toBeGreaterThan(third * 2);
  return moved;
}

async function visibleDestinationCount(scroller) {
  return scroller.evaluate((el) => {
    const view = el.getBoundingClientRect();
    return [...el.querySelectorAll('[data-slot-type="destination"]')].filter((tile) => {
      const rect = tile.getBoundingClientRect();
      const width = Math.min(rect.right, view.right) - Math.max(rect.left, view.left);
      return width >= 48;
    }).length;
  });
}

function shot390(page, name) {
  fs.mkdirSync('/opt/cursor/artifacts', { recursive: true });
  return page.screenshot({
    path: `/opt/cursor/artifacts/${name}.png`,
    clip: { x: 0, y: 0, width: 390, height: 844 },
  });
}

test.describe('home monthly entry after explore (WebKit 390)', () => {
  test('browser back from explore monthly place restores the top entry link', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'webkit-home-monthly-390');
    await openMonthlyHome(page);
    await homeMonthlyEntryLink(page).click();
    await expect(page).toHaveURL(/\/explore/, { timeout: 30_000 });
    const firstCard = page.getByTestId('explore-v2-monthly-section').locator('[data-testid^="explore-v2-monthly-card-"]').first();
    await firstCard.click();
    await expect.poll(() => new URL(page.url()).pathname.startsWith('/place/')).toBe(true);
    await page.goBack();
    await expect.poll(() => new URL(page.url()).pathname).toBe('/');
    await expect(homeMonthlyEntryLink(page)).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId('home-monthly-scroller')).toHaveCount(0);
    await shot390(page, 'home-monthly-390-after-3rd-back');
  });
});
