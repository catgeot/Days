import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, expect } from '@playwright/test';
import { dismissLocHint } from './mooni-festival-chip-helpers.js';

const TOOLKIT_ROWS = JSON.parse(
  readFileSync(
    join(dirname(fileURLToPath(import.meta.url)), 'fixtures/planner-related-spots-toolkit-rows.json'),
    'utf8',
  ),
);

const PARTNER_HOST =
  /myrealtrip\.com|myrealt\.rip|klook\.com|trip\.com|getyourguide\.com|12go\.asia|airalo\.|holafly\.|tiqets\.|bounce\.com|bikesbooking\.|directferries\./i;

const FESTIVAL_507599_DETAIL = {
  ok: true,
  contentId: '507599',
  intro: {
    contentId: '507599',
    eventStartDate: '20270109',
    eventEndDate: '20270131',
    eventplace: '화천군 일원',
  },
  common: {
    contentId: '507599',
    title: '얼음나라화천 산천어축제',
    addr1: '강원특별자치도 화천군',
    firstimage: 'https://example.test/festival/507599-hero.png',
    mapx: '127.700000',
    mapy: '38.100000',
  },
};

const FESTIVAL_IMAGE_URLS = Array.from({ length: 8 }, (_, i) => ({
  originimgurl: `https://example.test/festival/507599-g${i}.png`,
}));

const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

async function stubPartnerNoise(page) {
  await page.route('**/*', (route) => {
    const url = route.request().url();
    let host = '';
    try {
      host = new URL(url).hostname;
    } catch {
      return route.continue();
    }
    if (PARTNER_HOST.test(host) || /gemini-proxy|generativelanguage\.googleapis/i.test(url)) {
      return route.abort();
    }
    return route.continue();
  });

  await page.route('https://example.supabase.co/**', async (route) => {
    const rawUrl = decodeURIComponent(route.request().url());
    if (rawUrl.includes('place_toolkit')) {
      const slug = Object.keys(TOOLKIT_ROWS).find((key) => rawUrl.includes(key));
      const row = slug ? TOOLKIT_ROWS[slug] : null;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(row ? [row] : []),
      });
      return;
    }
    const method = route.request().method();
    if (method === 'GET' || method === 'HEAD') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: '[]',
      });
      return;
    }
    await route.fulfill({ status: 204, body: '' });
  });
}

async function installFestival507599Routes(page) {
  await page.route('**/functions/v1/tourapi-proxy**', async (route) => {
    let action = '';
    let contentId = '';
    try {
      const body = route.request().postDataJSON() || {};
      action = String(body.action || '');
      contentId = String(body.contentId || body.contentid || '');
    } catch {
      action = '';
    }
    if (action === 'festivalWindow' || action === 'searchFestival') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          ok: true,
          items: [
            {
              contentId: '507599',
              title: FESTIVAL_507599_DETAIL.common.title,
              eventStartDate: FESTIVAL_507599_DETAIL.intro.eventStartDate,
              eventEndDate: FESTIVAL_507599_DETAIL.intro.eventEndDate,
              addr1: FESTIVAL_507599_DETAIL.common.addr1,
              areaCode: '32',
              firstimage: FESTIVAL_507599_DETAIL.common.firstimage,
            },
          ],
        }),
      });
      return;
    }
    if (action === 'festivalDetail' && contentId === '507599') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(FESTIVAL_507599_DETAIL),
      });
      return;
    }
    if (action === 'detailImage' && contentId === '507599') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true, items: FESTIVAL_IMAGE_URLS }),
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ok: true, items: [] }),
    });
  });
}

async function openPlanner(page, slug) {
  await page.goto(`/place/${slug}/planner?lang=ko`, { waitUntil: 'domcontentloaded' });
  await expect(
    page.locator('[data-planner-scroll-root]').getByRole('tab', { name: /필수/ }).first(),
  ).toBeVisible({ timeout: 90_000 });
  await page.evaluate(() => {
    try {
      window.scrollTo(0, 0);
    } catch {
      /* ignore */
    }
  });
}

async function dragMouseScroller(page, locator, deltaX) {
  return locator.evaluate(
    async (el, delta) => {
      const before = el.scrollLeft;
      const rect = el.getBoundingClientRect();
      const y = rect.top + rect.height / 2;
      const startX = rect.left + rect.width * 0.7;
      const endX = startX - delta;
      const pointerId = 42;
      const fire = (type, x) => {
        el.dispatchEvent(
          new PointerEvent(type, {
            bubbles: true,
            cancelable: true,
            pointerId,
            pointerType: 'mouse',
            isPrimary: true,
            button: 0,
            buttons: type === 'pointerup' ? 0 : 1,
            clientX: x,
            clientY: y,
          }),
        );
      };
      fire('pointerdown', startX);
      const steps = 6;
      for (let i = 1; i <= steps; i += 1) {
        const x = startX + ((endX - startX) * i) / steps;
        fire('pointermove', x);
      }
      fire('pointerup', endX);
      await new Promise((r) => setTimeout(r, 0));
      return { before, after: el.scrollLeft };
    },
    deltaX,
  );
}

test.describe('PC horizontal pointer drag scroll @mocked', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      try {
        window.sessionStorage.setItem('gateo_qa', '1');
      } catch {
        /* ignore */
      }
    });
    await stubPartnerNoise(page);
  });

  test('1280 — place info table allows text selection when not dragging', async ({ page }, testInfo) => {
    test.skip(!testInfo.project.name.includes('1280'), 'desktop only');
    await page.route('https://example.supabase.co/**', async (route) => {
      const rawUrl = decodeURIComponent(route.request().url());
      if (rawUrl.includes('place_toolkit') && rawUrl.includes('fukuoka')) {
        const base = TOOLKIT_ROWS.fukuoka;
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify([
            {
              ...base,
              essential_guide: {
                ...base.essential_guide,
                categories: {
                  ...base.essential_guide.categories,
                  visa: {
                    advice: [
                      '| 항목 | 내용 |',
                      '| --- | --- |',
                      '| 전화 | +81-92-411-1111 |',
                      '| 주소 | 후쿠오카시 츄오구 텐진 |',
                    ].join('\n'),
                  },
                },
              },
            },
          ]),
        });
        return;
      }
      const method = route.request().method();
      if (method === 'GET' || method === 'HEAD') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: '[]',
        });
        return;
      }
      await route.fulfill({ status: 204, body: '' });
    });
    await openPlanner(page, 'fukuoka');
    await page.getByRole('heading', { name: /비자 및 서류/ }).first().scrollIntoViewIfNeeded();
    const tableWrap = page.locator('[data-place-info-table][data-horizontal-drag-scroll]').first();
    await expect(tableWrap).toBeVisible({ timeout: 60_000 });
    const selectionAllowed = await tableWrap.evaluate((el) => {
      const style = getComputedStyle(el);
      const userSelect = style.userSelect || style.webkitUserSelect || '';
      const classHasSelectNone = el.className.includes('select-none');
      return {
        userSelect,
        classHasSelectNone,
        dragging: el.hasAttribute('data-horizontal-drag-scroll-dragging'),
      };
    });
    expect(selectionAllowed.dragging).toBe(false);
    expect(selectionAllowed.classHasSelectNone).toBe(false);
    expect(selectionAllowed.userSelect).not.toBe('none');
    const phoneCell = tableWrap.getByRole('cell', { name: /\+81-92-411-1111/ });
    await phoneCell.click({ clickCount: 3 });
    const selectedText = await page.evaluate(() => window.getSelection()?.toString().trim() || '');
    expect(selectedText).toMatch(/\+81-92-411-1111/);
  });

  test('1280 — non-overflow row has no grab cursor', async ({ page }, testInfo) => {
    test.skip(!testInfo.project.name.includes('1280'), 'desktop only');
    await openPlanner(page, 'fukuoka');
    await expect(page.getByTestId('related-spots-region')).toBeVisible({ timeout: 90_000 });
    const row = page.locator('.related-spots-scroll[data-horizontal-drag-scroll]').first();
    await expect(row).toBeVisible();
    await row.evaluate((el) => {
      el.style.width = '1600px';
      el.style.maxWidth = '1600px';
    });
    await page.waitForFunction(
      (selector) => {
        const el = document.querySelector(selector);
        if (!el) return false;
        return el.scrollWidth <= el.clientWidth + 1;
      },
      '.related-spots-scroll[data-horizontal-drag-scroll]',
      { timeout: 10_000 },
    );
    const cursorState = await row.evaluate((el) => ({
      overflows: el.scrollWidth > el.clientWidth + 1,
      hasOverflowAttr: el.hasAttribute('data-horizontal-drag-scroll-overflow'),
      className: el.className,
      cursor: getComputedStyle(el).cursor,
    }));
    expect(cursorState.overflows).toBe(false);
    expect(cursorState.hasOverflowAttr).toBe(false);
    expect(cursorState.className).not.toMatch(/cursor-grab/);
    expect(cursorState.cursor).not.toBe('grab');
  });

  test('1280 — related spots row drags and blocks follow-up click', async ({ page }, testInfo) => {
    test.skip(!testInfo.project.name.includes('1280'), 'desktop only');
    await openPlanner(page, 'fukuoka');
    await expect(page.getByTestId('related-spots-region')).toBeVisible({ timeout: 90_000 });
    const row = page.locator('.related-spots-scroll[data-horizontal-drag-scroll]').first();
    await expect(row).toBeVisible();
    await row.evaluate((el) => {
      el.style.maxWidth = '220px';
    });
    const metrics = await row.evaluate((el) => ({
      max: Math.max(0, el.scrollWidth - el.clientWidth),
      left: el.scrollLeft,
    }));
    expect(metrics.max).toBeGreaterThan(24);
    const drag = await dragMouseScroller(page, row, 80);
    expect(drag.after).toBeGreaterThan(drag.before + 8);
    const link = row.locator('a[href*="/place/"]').first();
    const href = await link.getAttribute('href');
    let navigated = '';
    page.once('framenavigated', (frame) => {
      if (frame === page.mainFrame()) navigated = frame.url();
    });
    await link.click({ timeout: 3000 }).catch(() => {});
    expect(navigated).toBe('');
    await page.waitForTimeout(800);
    await link.click({ clickCount: 1, delay: 50 });
    await expect(page).toHaveURL(new RegExp(href.replace(/\//g, '\\/').replace('?', '\\?')), {
      timeout: 15_000,
    });
  });

  test('1280 — festival hero thumb strip drags with mouse', async ({ page }, testInfo) => {
    test.skip(!testInfo.project.name.includes('1280'), 'desktop only');
    await installFestival507599Routes(page);
    await page.route('https://example.test/**', async (route) => {
      await route.fulfill({ status: 200, contentType: 'image/png', body: PNG_1X1 });
    });
    await page.goto('/korea/', { waitUntil: 'domcontentloaded' });
    await dismissLocHint(page);
    await page.goto('/korea?festival=507599&lang=ko', { waitUntil: 'domcontentloaded' });
    const sheet = page.getByRole('dialog').filter({ has: page.locator('#korea-festival-sheet-title') });
    await expect(sheet).toBeVisible({ timeout: 90_000 });
    await expect(sheet.locator('[data-festival-hero-thumbs-scroller]')).toBeVisible({ timeout: 90_000 });
    await expect(sheet.locator('[data-festival-hero-thumbs-scroller] [role="option"]').first()).toBeVisible({
      timeout: 90_000,
    });
    const scroller = sheet.locator('[data-festival-hero-thumbs-scroller][data-horizontal-drag-scroll]').first();
    await expect(scroller).toHaveAttribute('data-festival-hero-thumbs-locked', 'false', { timeout: 90_000 });
    await expect(scroller).toBeVisible({ timeout: 30_000 });
    await scroller.evaluate((el) => {
      el.style.maxWidth = '200px';
    });
    const maxScroll = await scroller.evaluate((el) => Math.max(0, el.scrollWidth - el.clientWidth));
    expect(maxScroll).toBeGreaterThan(24);
    const drag = await dragMouseScroller(page, scroller, 72);
    expect(drag.after).toBeGreaterThan(drag.before + 6);
  });

  test('390 touch — related row still scrolls horizontally', async ({ page }, testInfo) => {
    test.skip(!testInfo.project.name.includes('390'), 'mobile only');
    await openPlanner(page, 'fukuoka');
    await expect(page.getByTestId('related-spots-mobile-toggle')).toBeVisible({ timeout: 90_000 });
    await page.getByTestId('related-spots-mobile-toggle').first().click();
    const row = page.locator('.related-spots-scroll').first();
    await expect(row).toBeVisible({ timeout: 30_000 });
    await row.evaluate((el) => {
      el.style.maxWidth = '200px';
    });
    const box = await row.boundingBox();
    if (!box) test.skip();
    const before = await row.evaluate((el) => el.scrollLeft);
    await row.dragTo(row, {
      sourcePosition: { x: Math.min(box.width - 8, 180), y: box.height / 2 },
      targetPosition: { x: 8, y: box.height / 2 },
    });
    const after = await row.evaluate((el) => el.scrollLeft);
    expect(after).not.toBe(before);
  });
});