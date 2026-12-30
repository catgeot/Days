/**
 * Khao Lak /place overviews, locked galleries, globe chrome hidden on place, festival FAB vs Close.
 * Local Vite only. Network mocks — no Gemini.
 */
import { test, expect } from '@playwright/test';
import { buildBackOverviewFestivalDetail } from './festival-back-overview-fixture.js';
import { installFestivalBackOverviewFixtures } from './festival-back-overview-fixture.js';
import { curatedPlaceGallery } from '../src/data/curatedPlaceGalleries.js';
import { hubAttractionOverview } from '../src/data/hubAttractionOverviews.js';

const PLACEHOLDER = /업데이트 중|being updated/i;
const STOCK_SRC = /unsplash|pexels|example\.invalid/i;
/** Locked place gallery tiles only — not hidden 탐색/사이트맵 월별 픽·MRT 선행 카드 등 공통 크롬. */
const PLACE_GALLERY_PHOTO_LOCATOR = '[data-place-gallery-photo-grid] img';
const FESTIVAL_IDS = ['2754421', '3028462', '506470'];
const PLACE_SLUGS = [
  'nang-thong-beach',
  'bang-sak-beach',
  'bang-niang-market',
  'ton-chong-fa-waterfall',
  'ban-nam-khem-tsunami-memorial-park',
  'takua-pa-old-town',
];

const FESTIVAL_ROWS = {
  '2754421': {
    id: '2754421',
    title: '괴산김장축제',
    addr1: '충청북도 괴산군',
    mapx: '127.790',
    mapy: '36.815',
    eventStartDate: '20261105',
    eventEndDate: '20261108',
    venue: '괴산군',
  },
  '3028462': {
    id: '3028462',
    title: '보령머드축제',
    addr1: '충청남도 보령시',
    mapx: '126.486',
    mapy: '36.333',
    eventStartDate: '20260717',
    eventEndDate: '20260726',
    venue: '대천해수욕장',
  },
  '506470': {
    id: '506470',
    title: '진주남강유등축제',
    addr1: '경상남도 진주시',
    mapx: '128.084',
    mapy: '35.192',
    eventStartDate: '20261001',
    eventEndDate: '20261013',
    venue: '남강',
  },
};

function boxSpan(box) {
  return {
    x: box.x,
    y: box.y,
    w: box.w ?? box.width,
    h: box.h ?? box.height,
  };
}

function boxesIntersect(a, b) {
  const left = boxSpan(a);
  const right = boxSpan(b);
  return left.x < right.x + right.w
    && left.x + left.w > right.x
    && left.y < right.y + right.h
    && left.y + left.h > right.y;
}

function playwrightBoxToIntersect(box) {
  return { x: box.x, y: box.y, w: box.width, h: box.height };
}

/** Desktop portal no-note: flex photo below inline credit + top chrome (not 90% box overlap). */
function expectedNoNotePhotoMinSize(viewport) {
  return {
    minHeight: Math.floor(viewport.height * 0.82),
    minWidth: Math.floor(viewport.width * 0.55),
  };
}

async function scrollFestivalSheetToEnd(page, { tailInsetPx = 0 } = {}) {
  const dialog = festivalSheetDialog(page);
  const content = page.locator('[data-festival-sheet-content]');
  await expect(dialog).toBeVisible();
  await expect(content).toBeVisible();
  let last = -1;
  let stable = 0;
  const deadline = Date.now() + 20_000;
  while (stable < 3 && Date.now() < deadline) {
    const height = await dialog.evaluate((el) => el.scrollHeight);
    stable = height === last && height > 0 ? stable + 1 : 0;
    last = height;
    await page.waitForTimeout(400);
  }
  await dialog.evaluate((el, inset) => {
    const maxTop = Math.max(0, el.scrollHeight - el.clientHeight - (Number(inset) || 0));
    el.scrollTop = maxTop;
  }, tailInsetPx);
  await page.waitForTimeout(400);
}

async function assertFabElementFromPoint(page, fabBox, needle) {
  const fractions = [
    [0.85, 0.5],
    [0.5, 0.5],
    [0.72, 0.28],
    [0.72, 0.72],
  ];
  let last = '';
  for (const [fx, fy] of fractions) {
    const hit = await hitAt(page, fabBox.x + fabBox.width * fx, fabBox.y + fabBox.height * fy);
    last = hit.label || hit.text;
    if (last.includes(needle)) return;
  }
  expect(last).toContain(needle);
}

function isDesktopProjectViewport(viewportWidth) {
  return viewportWidth >= 1024;
}

async function isFabInViewportForProject(locator, viewportHeight, viewportWidth) {
  return isDesktopProjectViewport(viewportWidth)
    ? isLocatorCenterInViewport(locator, viewportHeight)
    : isLocatorWhollyInViewport(locator, viewportHeight);
}

async function assertFabCenterHit(page, fabBox, needle) {
  const hit = await hitAt(page, fabBox.x + fabBox.width / 2, fabBox.y + fabBox.height / 2);
  expect(hit.label || hit.text).toContain(needle);
}

async function assertFabViewportAndHit(page, fabBox, needle, { viewportWidth, viewportHeight }) {
  if (isDesktopProjectViewport(viewportWidth)) {
    assertBoxCenterInViewport(fabBox, viewportHeight, viewportWidth);
    await assertFabElementFromPoint(page, fabBox, needle);
    return;
  }
  assertBoxWithinViewport(fabBox, viewportHeight);
  await assertFabCenterHit(page, fabBox, needle);
}

async function assertFestivalFabAtSheetEnd(page, {
  ask,
  closeBox,
  hitNeedleAfter,
  viewportWidth,
  viewportHeight,
}) {
  if (!(await ask.isVisible())) {
    await expect(ask).toBeHidden();
    return;
  }
  const fabBoxAtClose = await locatorClientBox(ask);
  expect(fabBoxAtClose, 'FAB on-screen at sheet end').toBeTruthy();
  // Bug (pre-fix, PR #1047 asserted): at 1280 desktop max sheet scroll, md:absolute FAB
  // stayed at the sheet content bottom and left the viewport (~y -236). FAB must remain
  // viewport-fixed bottom-right and must not overlap the footer Close bbox.
  expect(boxesIntersect(playwrightBoxToIntersect(fabBoxAtClose), closeBox)).toBe(false);
  if (isDesktopProjectViewport(viewportWidth)) {
    assertFabBottomRightInViewport(fabBoxAtClose, viewportWidth, viewportHeight);
    await assertFabElementFromPoint(page, fabBoxAtClose, hitNeedleAfter);
    return;
  }
  await assertFabViewportAndHit(page, fabBoxAtClose, hitNeedleAfter, { viewportWidth, viewportHeight });
}

async function scrollSheetForFestivalFabPhase(page, { lang, viewportHeight, viewportWidth }) {
  const dialog = festivalSheetDialog(page);
  const { fab, inline } = festivalAskMooniLocators(page, { lang });
  const maxTop = await dialog.evaluate((el) => Math.max(0, el.scrollHeight - el.clientHeight));
  let chosen = null;
  for (let top = 0; top <= maxTop; top += 32) {
    await dialog.evaluate((el, scrollTop) => {
      el.scrollTop = scrollTop;
    }, top);
    await page.waitForTimeout(40);
    if (!(await fab.isVisible())) continue;
    if (await isLocatorWhollyInViewport(inline, viewportHeight)) continue;
    if (!(await isFabInViewportForProject(fab, viewportHeight, viewportWidth))) continue;
    chosen = top;
    break;
  }
  expect(chosen, `no scroll keeps FAB hittable past inline (${lang})`).not.toBeNull();
  await dialog.evaluate((el, scrollTop) => {
    el.scrollTop = scrollTop;
  }, chosen);
  await page.waitForTimeout(150);
}

async function hitAt(page, x, y) {
  return page.evaluate(({ x, y }) => {
    const el = document.elementFromPoint(x, y);
    const button = el?.closest?.('button');
    return {
      label: button?.getAttribute('aria-label') || '',
      text: (button?.innerText || '').replace(/\s+/g, ' ').trim(),
    };
  }, { x, y });
}

function assertBoxWithinViewport(box, viewportHeight) {
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(viewportHeight);
}

function assertBoxCenterInViewport(box, viewportHeight, viewportWidth) {
  const cy = box.y + box.height / 2;
  const cx = box.x + box.width / 2;
  expect(cx).toBeGreaterThanOrEqual(0);
  expect(cx).toBeLessThanOrEqual(viewportWidth);
  expect(cy).toBeGreaterThanOrEqual(0);
  expect(cy).toBeLessThanOrEqual(viewportHeight);
}

function assertFabBottomRightInViewport(box, viewportWidth, viewportHeight) {
  assertBoxWithinViewport(box, viewportHeight);
  expect(box.x + box.width).toBeLessThanOrEqual(viewportWidth);
  expect(box.x).toBeGreaterThanOrEqual(viewportWidth * 0.45);
  expect(box.y).toBeGreaterThanOrEqual(viewportHeight * 0.45);
}

async function locatorClientBox(locator) {
  if (!(await locator.count())) return null;
  try {
    return await locator.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return { x: r.x, y: r.y, width: r.width, height: r.height };
    });
  } catch {
    return null;
  }
}

async function isLocatorWhollyInViewport(locator, viewportHeight) {
  const box = await locatorClientBox(locator);
  if (!box) return false;
  return box.y >= 0 && box.y + box.height <= viewportHeight;
}

async function isLocatorCenterInViewport(locator, viewportHeight) {
  const box = await locatorClientBox(locator);
  const viewportWidth = (await locator.page().viewportSize())?.width ?? 1280;
  if (!box) return false;
  const cy = box.y + box.height / 2;
  const cx = box.x + box.width / 2;
  return cx >= 0 && cx <= viewportWidth && cy >= 0 && cy <= viewportHeight;
}

/** PR #408 (ac31f0815): inline askMooniAboutFestival hides the FAB while inline is visible. */
function festivalAskMooniLocators(page, { lang }) {
  const root = festivalSheetDialog(page);
  if (lang === 'en') {
    return {
      fab: root.getByRole('button', { name: 'Ask MOONi', exact: true }),
      inline: root.getByRole('button', { name: 'Ask MOONi about this festival', exact: true }),
    };
  }
  return {
    fab: root.getByRole('button', { name: '무니에게 묻기', exact: true }),
    inline: root.getByRole('button', { name: '무니에게 이 축제 물어보기', exact: true }),
  };
}

async function readAskMooniHitNeedle(locator) {
  return locator.evaluate((el) => {
    const label = el.getAttribute('aria-label');
    if (label?.trim()) return label.trim();
    return (el.innerText || '').replace(/\s+/g, ' ').trim();
  });
}

/** Mocked fixtures attach MOONi inline quickly; 15s matches other festival sheet waits without the old 45s FAB poll slack. */
const FESTIVAL_MOONI_ATTACH_MS = 15_000;

function festivalSheetDialog(page) {
  return page.locator('[role="dialog"][aria-labelledby="korea-festival-sheet-title"]');
}

async function waitForFestivalInlineAskMooni(page, { lang, viewportHeight }) {
  const { inline, fab } = festivalAskMooniLocators(page, { lang });
  const marker = page.locator('[data-festival-mooni-inline]');
  await expect(marker).toBeAttached({ timeout: FESTIVAL_MOONI_ATTACH_MS });
  await marker.scrollIntoViewIfNeeded();
  let needle = '';
  await expect
    .poll(async () => {
      if (!(await marker.isVisible()) || !(await inline.isVisible())) return '';
      if (await fab.isVisible()) return '';
      if (!(await isLocatorWhollyInViewport(inline, viewportHeight))) return '';
      needle = await readAskMooniHitNeedle(inline);
      return needle;
    }, { timeout: FESTIVAL_MOONI_ATTACH_MS })
    .not.toBe('');
  await expect(inline).toBeVisible();
  await expect(fab).toBeHidden();
  await expect.poll(async () => isLocatorWhollyInViewport(inline, viewportHeight)).toBe(true);
  return { button: inline, needle };
}

async function waitForFestivalFabAskMooni(page, { lang, viewportHeight, viewportWidth }) {
  const { inline, fab } = festivalAskMooniLocators(page, { lang });
  let needle = '';
  await expect
    .poll(async () => {
      if (!(await fab.isVisible())) return '';
      if (await isLocatorWhollyInViewport(inline, viewportHeight)) return '';
      if (!(await isFabInViewportForProject(fab, viewportHeight, viewportWidth))) return '';
      needle = await readAskMooniHitNeedle(fab);
      return needle;
    }, { timeout: FESTIVAL_MOONI_ATTACH_MS })
    .not.toBe('');
  await expect(fab).toBeVisible();
  expect(await isLocatorWhollyInViewport(inline, viewportHeight)).toBe(false);
  await expect
    .poll(async () => isFabInViewportForProject(fab, viewportHeight, viewportWidth))
    .toBe(true);
  return { button: fab, needle };
}

async function clickFestivalAskMooniExpectPanel(page, button) {
  await button.click();
  await expect(page.getByTestId('mooni-festival-opening')).toBeVisible({ timeout: 60_000 });
  await page.getByTestId('mooni-chat-close').click();
  await expect(page.getByTestId('mooni-festival-opening')).toHaveCount(0);
}

async function festivalSheetFooterCloseLocator(page, closeName) {
  return festivalSheetDialog(page).getByRole('button', { name: closeName, exact: true }).last();
}

async function ensureFestivalFooterCloseVisible(page, closeName) {
  const footerClose = await festivalSheetFooterCloseLocator(page, closeName);
  await expect(footerClose).toBeAttached();
  if (!(await footerClose.isVisible())) {
    await footerClose.scrollIntoViewIfNeeded();
  }
  await expect(footerClose).toBeVisible({ timeout: 15_000 });
}

async function clickFestivalSheetFooterCloseExpectDismissed(page, closeName) {
  const dialog = festivalSheetDialog(page);
  await expect(dialog).toBeVisible();
  const footerClose = await festivalSheetFooterCloseLocator(page, closeName);
  await expect(footerClose).toBeVisible();
  await footerClose.click();
  await expect(page.locator('#korea-festival-sheet-title')).toHaveCount(0);
  await expect(dialog).toHaveCount(0);
}

async function footerCloseBox(page, closeName) {
  const viewport = page.viewportSize();
  const limit = viewport?.height || 844;
  const viewportWidth = viewport?.width || 1280;
  const widthCap = Math.min(900, viewportWidth);
  // #1005 (b06e73cd4): desktop in-sheet Close is full sheet width (often >900px). Scrim is
  // viewport-wide. Mobile Close must be < widthCap (not full viewport like the scrim).
  if (viewportWidth >= 1024) {
    const footerClose = await festivalSheetFooterCloseLocator(page, closeName);
    await footerClose.scrollIntoViewIfNeeded();
    const box = await footerClose.boundingBox();
    if (!box || box.h < 20 || box.h > 120 || box.y < 0 || box.y >= limit) return null;
    return { x: box.x, y: box.y, w: box.width, h: box.height };
  }
  const boxes = await page.getByRole('button', { name: closeName, exact: true }).evaluateAll((nodes) =>
    nodes.map((node) => {
      const rect = node.getBoundingClientRect();
      return { x: rect.x, y: rect.y, w: rect.width, h: rect.height };
    }),
  );
  const visible = boxes.filter((box) => (
    box.w > 80
    && box.w < widthCap
    && box.h > 20
    && box.h < 120
    && box.y >= 0
    && box.y < limit
  ));
  visible.sort((a, b) => b.w - a.w);
  return visible[0] || null;
}

async function blockLiveApis(page) {
  await page.route(/supabase\.co|\/rest\/v1\//i, (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }),
  );
  await page.route(/unsplash|pexels|generativelanguage|googleapis.*gemini|functions\/v1\/gemini/i, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ results: [], photos: [] }),
    }),
  );
}

async function installFestivalIds(context) {
  await installFestivalBackOverviewFixtures(context);
  await context.route(/tourapi-proxy/i, async (route) => {
    if (route.request().method() === 'OPTIONS') {
      await route.fallback();
      return;
    }
    let body = {};
    try {
      body = route.request().postDataJSON() || {};
    } catch {
      body = {};
    }
    const id = String(body.contentId || body.contentid || '').trim();
    const row = FESTIVAL_ROWS[id];
    const action = String(body.action || '');
    if (!row || (action !== 'festivalDetail' && action !== 'detailIntro' && action !== 'detailCommon')) {
      await route.fallback();
      return;
    }
    const detail = buildBackOverviewFestivalDetail(row);
    if (action === 'detailIntro') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true, intro: detail.intro }),
      });
      return;
    }
    if (action === 'detailCommon') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true, common: detail.common }),
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(detail),
    });
  });
}

test.describe('khao lak place qa', () => {
  test.beforeEach(async ({ page }) => {
    await blockLiveApis(page);
  });

  test('overviews and galleries for the six slugs stay on the verified set', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    for (const slug of PLACE_SLUGS) {
      const overview = hubAttractionOverview(slug);
      await page.goto(`/place/${slug}`, { waitUntil: 'domcontentloaded' });
      await expect(page.getByText(overview.desc.slice(0, 24)).first()).toBeVisible();
      const body = await page.locator('body').innerText();
      expect(body).not.toMatch(PLACEHOLDER);
      const allowed = new Set((curatedPlaceGallery(slug) || []).map((image) => image.urls.regular));
      const srcs = await page.locator(PLACE_GALLERY_PHOTO_LOCATOR).evaluateAll((nodes) =>
        nodes.map((node) => node.getAttribute('src') || '').filter(Boolean),
      );
      const gallerySrcs = srcs.filter((src) => /wikimedia|unsplash|pexels|example\.invalid/i.test(src));
      expect(gallerySrcs.filter((src) => STOCK_SRC.test(src))).toEqual([]);
      for (const src of gallerySrcs) {
        expect(allowed.has(src)).toBe(true);
      }
      if (allowed.size === 0) {
        expect(gallerySrcs).toEqual([]);
      } else {
        expect(gallerySrcs.length).toBeGreaterThan(0);
      }
    }
  });

  test('globe chrome buttons stay hidden on the place page at 1280', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/place/bang-sak-beach', { waitUntil: 'domcontentloaded' });
    const overview = hubAttractionOverview('bang-sak-beach');
    await expect(page.getByText(overview.desc.slice(0, 24)).first()).toBeVisible();

    const globeButtonNames = [
      '지구본 무드 변경',
      'Change globe mood',
      'Zen Mode (전체화면 힐링)',
      'Zen mode (fullscreen)',
      '마커·지명 숨기기',
      '마커·지명 보이기',
      'Hide markers & labels',
      'Show markers & labels',
      '임시 핀 모두 삭제',
      'Clear temporary pins',
    ];
    for (const name of globeButtonNames) {
      await expect(page.getByRole('button', { name, exact: true })).toBeHidden();
    }
  });
});

const NANG_THONG_CAPTION = 'Khao Lak lighthouse on the rock off Nang Thong Beach';
const STOCK_AUTO_ALT = 'A large body of water surrounded by trees';

const SUPABASE_E2E_CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type, prefer',
  'access-control-allow-methods': 'GET, HEAD, OPTIONS, POST, PATCH, DELETE',
};

function buildBangkokStockGalleryRow() {
  const stockThumb =
    'https://upload.wikimedia.org/wikipedia/commons/thumb/3/36/Khao_Lak_light_beacon.JPG/960px-Khao_Lak_light_beacon.JPG';
  return [{
    place_id: 'bangkok',
    gallery_urls: [{
      id: 'pexels-e2e-auto-alt',
      source: 'pexels',
      width: 960,
      height: 720,
      alt_description: STOCK_AUTO_ALT,
      alt: STOCK_AUTO_ALT,
      urls: {
        regular: stockThumb,
        small: stockThumb,
      },
      user: { name: 'E2E' },
      links: { html: 'https://www.pexels.com/photo/e2e-auto-alt/' },
    }],
  }];
}

async function blockLiveApisWithPexelsStock(target) {
  const stockGalleryRow = buildBangkokStockGalleryRow();
  const stockPexelsImages = stockGalleryRow[0].gallery_urls;

  await target.route(/generativelanguage|googleapis.*gemini|functions\/v1\/gemini/i, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ results: [], photos: [] }),
    }),
  );
  await target.route(/api\.unsplash\.com/i, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ results: [], photos: [] }),
    }),
  );
  await target.route(/api\.pexels\.com/i, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ photos: [], results: [] }),
    }),
  );
  await target.route(/images\.pexels\.com/i, (route) => route.abort('failed'));
  await target.route(/\/functions\/v1\/tourapi-proxy/i, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ok: true, items: [] }),
    }),
  );

  await target.route(/\/rest\/v1\/(?!place_stats)/i, (route) => {
    const url = route.request().url();
    if (/gallery_active_exclusion_keys|am_i_app_admin/.test(url)) {
      const method = route.request().method();
      if (method === 'OPTIONS') {
        return route.fulfill({ status: 204, headers: SUPABASE_E2E_CORS, body: '' });
      }
      return route.fulfill({
        status: 200,
        headers: SUPABASE_E2E_CORS,
        contentType: 'application/json',
        body: '[]',
      });
    }
    return route.fallback();
  });

  await target.route(/supabase\.co|\/rest\/v1\//i, (route) => {
    const url = route.request().url();
    if (/place_stats|gallery_active_exclusion_keys|am_i_app_admin|pexels-proxy/.test(url)) {
      return route.fallback();
    }
    const method = route.request().method();
    if (method === 'OPTIONS') {
      return route.fulfill({ status: 204, headers: SUPABASE_E2E_CORS, body: '' });
    }
    return route.fulfill({
      status: 200,
      headers: SUPABASE_E2E_CORS,
      contentType: 'application/json',
      body: '[]',
    });
  });

  // Playwright: later handlers run first — register place_stats last so it wins over abort/catch-all.
  await target.route('**/rest/v1/place_stats**', async (route) => {
    const method = route.request().method();
    if (method === 'OPTIONS') {
      return route.fulfill({ status: 204, headers: SUPABASE_E2E_CORS, body: '' });
    }
    if (method !== 'GET') {
      return route.fulfill({
        status: 200,
        headers: SUPABASE_E2E_CORS,
        contentType: 'application/json',
        body: '[]',
      });
    }
    await route.fulfill({
      status: 200,
      headers: { ...SUPABASE_E2E_CORS, 'content-type': 'application/json' },
      body: JSON.stringify(stockGalleryRow),
    });
  });

  await target.route('**/rest/v1/rpc/gallery_active_exclusion_keys**', async (route) => {
    const method = route.request().method();
    if (method === 'OPTIONS') {
      return route.fulfill({ status: 204, headers: SUPABASE_E2E_CORS, body: '' });
    }
    return route.fulfill({
      status: 200,
      headers: SUPABASE_E2E_CORS,
      contentType: 'application/json',
      body: '[]',
    });
  });

  await target.route('**/functions/v1/pexels-proxy**', async (route) => {
    const method = route.request().method();
    if (method === 'OPTIONS') {
      return route.fulfill({ status: 204, headers: SUPABASE_E2E_CORS, body: '' });
    }
    await route.fulfill({
      status: 200,
      headers: SUPABASE_E2E_CORS,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, images: stockPexelsImages }),
    });
  });
}

async function openNangThongGalleryLightbox(page, viewport) {
  await page.setViewportSize(viewport);
  await page.goto('/place/nang-thong-beach/gallery?lang=en', { waitUntil: 'domcontentloaded' });
  const scroller = page.locator('[data-place-gallery-scroll]');
  await expect(scroller).toBeVisible({ timeout: 60_000 });
  const tile = scroller.locator('img').first();
  await expect(tile).toBeVisible({ timeout: 30_000 });
  await expect.poll(async () => tile.evaluate((img) => (
    img.complete && img.naturalWidth > 10 ? img.naturalWidth : 0
  ))).toBeGreaterThan(10);
  await tile.click();
  const lightbox = page.locator('[data-place-lightbox]');
  await expect(lightbox).toBeVisible({ timeout: 15_000 });
  return lightbox;
}

async function assertCreditDoesNotOverlapPhoto(lightbox, viewport) {
  const credit = lightbox.locator('[data-place-lightbox-credit]').first();
  await expect(credit).toBeVisible();
  const photo = lightbox.locator('[data-place-lightbox-photo]');
  await expect(photo).toBeVisible();
  const creditBox = await credit.boundingBox();
  const photoBox = await photo.boundingBox();
  expect(creditBox).toBeTruthy();
  expect(photoBox).toBeTruthy();
  expect(boxesIntersect(playwrightBoxToIntersect(creditBox), playwrightBoxToIntersect(photoBox))).toBe(
    false,
  );
  if (viewport.width >= 1280) {
    expect(creditBox.y + creditBox.height).toBeLessThanOrEqual(photoBox.y + 2);
  }
}

async function openBangkokStockGalleryLightbox(page, viewport) {
  await page.setViewportSize(viewport);
  await page.addInitScript(() => {
    sessionStorage.clear();
    for (const key of [...Object.keys(sessionStorage)]) {
      if (key.startsWith('days_gallery_')) sessionStorage.removeItem(key);
    }
  });
  await page.goto('/place/bangkok/gallery?lang=en', { waitUntil: 'domcontentloaded' });
  const scroller = page.locator('[data-place-gallery-scroll]');
  await expect(scroller).toBeVisible({ timeout: 60_000 });
  const tile = scroller.locator('img').first();
  await expect(tile).toBeVisible({ timeout: 60_000 });
  await expect.poll(async () => tile.evaluate((img) => (
    img.complete && img.naturalWidth > 10 ? img.naturalWidth : 0
  ))).toBeGreaterThan(10);
  await tile.click();
  const lightbox = page.locator('[data-place-lightbox]');
  await expect(lightbox).toBeVisible({ timeout: 15_000 });
  return lightbox;
}

test.describe('place gallery lightbox stock note — mock @390 @1280', () => {
  test.beforeEach(async ({ context, page }) => {
    await blockLiveApisWithPexelsStock(context);
    await blockLiveApisWithPexelsStock(page);
  });

  for (const viewport of [
    { label: '390', width: 390, height: 844 },
    { label: '1280x800', width: 1280, height: 800 },
    { label: '1280x720', width: 1280, height: 720 },
  ]) {
    test(`${viewport.label}: stock auto alt only — no photo note`, async ({ page }) => {
      const lightbox = await openBangkokStockGalleryLightbox(page, viewport);
      await expect(lightbox.locator('[data-place-lightbox-caption]')).toHaveCount(0);
      await expect(lightbox.locator('[data-place-lightbox-note]')).toHaveCount(0);
      await expect(lightbox.getByText(/photo note|사진 노트/i)).toHaveCount(0);
      const photo = lightbox.locator('[data-place-lightbox-photo]');
      await expect(photo).toHaveAttribute('alt', new RegExp(STOCK_AUTO_ALT, 'i'));
      await expect(photo).toHaveAttribute(
        'src',
        /upload\.wikimedia\.org\/wikipedia\/commons\/thumb\/3\/36\/Khao_Lak_light_beacon/,
      );
      if (viewport.width >= 1280) {
        await expect.poll(async () => {
          const box = await photo.boundingBox();
          return box?.height ?? 0;
        }).toBeGreaterThan(200);
        const photoBox = await photo.boundingBox();
        expect(photoBox).toBeTruthy();
        const mins = expectedNoNotePhotoMinSize(viewport);
        expect(photoBox.height).toBeGreaterThanOrEqual(mins.minHeight);
        expect(photoBox.width).toBeGreaterThanOrEqual(mins.minWidth);
        await expect(lightbox.getByText(/Photo by/i).first()).toBeVisible();
        await expect(
          lightbox.getByRole('link', { name: /Pexels|Unsplash/i }).first(),
        ).toBeVisible();
        if (viewport.height >= 720) {
          await assertCreditDoesNotOverlapPhoto(lightbox, viewport);
        }
      }
      await page.screenshot({
        path: `/opt/cursor/artifacts/place-gallery-lightbox-stock-auto-alt-${viewport.label}.png`,
      });
    });
  }

  test('1280x720 en: close then reopen desktop lightbox', async ({ page }) => {
    const viewport = { width: 1280, height: 720 };
    const lightbox = await openBangkokStockGalleryLightbox(page, viewport);
    const close = lightbox.getByRole('button', { name: /close/i });
    await expect(close).toBeVisible();
    await close.click();
    await expect(lightbox).toHaveCount(0, { timeout: 15_000 });
    const scroller = page.locator('[data-place-gallery-scroll]');
    const tile = scroller.locator('img').first();
    await expect(tile).toBeVisible({ timeout: 15_000 });
    await tile.click();
    const reopened = page.locator('[data-place-lightbox]');
    await expect(reopened).toBeVisible({ timeout: 15_000 });
    await expect(reopened.locator('[data-place-lightbox-photo]')).toBeVisible();
    await assertCreditDoesNotOverlapPhoto(reopened, viewport);
    await page.screenshot({
      path: '/opt/cursor/artifacts/place-gallery-lightbox-stock-reopen-1280x720-en.png',
    });
  });
});

test.describe('place gallery lightbox caption — mock @390 @1280', () => {
  test.beforeEach(async ({ page }) => {
    await blockLiveApis(page);
  });

  for (const viewport of [
    { label: '390', width: 390, height: 844 },
    { label: '1280x800', width: 1280, height: 800 },
    { label: '1280x720', width: 1280, height: 720 },
  ]) {
    test(`${viewport.label}: photo note visible; top-right hit target is lightbox`, async ({ page }) => {
      const lightbox = await openNangThongGalleryLightbox(page, viewport);
      await expect(lightbox.locator('[data-place-lightbox-caption]')).toContainText(NANG_THONG_CAPTION);

      const close = lightbox.getByRole('button', { name: /close/i });
      await expect(close).toBeVisible();
      const closeBox = await close.boundingBox();
      expect(closeBox).toBeTruthy();

      const hit = await page.evaluate(({ x, y }) => {
        const el = document.elementFromPoint(x, y);
        return {
          inLightbox: Boolean(el?.closest?.('[data-place-lightbox]')),
          inHomeChrome: Boolean(el?.closest?.('[data-testid="place-header-chrome-actions"]')),
        };
      }, { x: closeBox.x + closeBox.width / 2, y: closeBox.y + closeBox.height / 2 });
      expect(hit.inLightbox).toBe(true);
      expect(hit.inHomeChrome).toBe(false);

      await expect(lightbox.locator('[data-gallery-wikimedia-credit]').first()).toBeVisible();

      const note = lightbox.locator('[data-place-lightbox-note]').first();
      const photo = lightbox.locator('[data-place-lightbox-photo]');
      await expect(note).toBeVisible();
      await expect(photo).toBeVisible();
      const noteBox = await note.boundingBox();
      const photoBox = await photo.boundingBox();
      expect(noteBox).toBeTruthy();
      expect(photoBox).toBeTruthy();
      expect(boxesIntersect(playwrightBoxToIntersect(noteBox), playwrightBoxToIntersect(photoBox))).toBe(
        false,
      );
      expect(noteBox.width).toBeLessThan(viewport.width);
      if (viewport.width >= 1280) {
        expect(Math.abs(noteBox.width - photoBox.width)).toBeLessThanOrEqual(4);
        expect(noteBox.y + noteBox.height).toBeLessThanOrEqual(photoBox.y + 2);
        const credit = lightbox.locator('[data-place-lightbox-credit]').first();
        await expect(credit).toBeVisible();
        const creditBox = await credit.boundingBox();
        expect(creditBox).toBeTruthy();
        expect(boxesIntersect(playwrightBoxToIntersect(creditBox), playwrightBoxToIntersect(photoBox))).toBe(
          false,
        );
      }

      await page.screenshot({
        path: `/opt/cursor/artifacts/place-gallery-lightbox-caption-${viewport.label}.png`,
      });
    });
  }
});

test.describe('festival ask mooni vs close', () => {
  test.beforeEach(async ({ context }) => {
    await installFestivalIds(context);
  });

  test('Ask MOONi and Close boxes do not intersect at 1280 English', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    for (const id of FESTIVAL_IDS) {
      await page.goto(`/korea?festival=${id}&lang=en`, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('#korea-festival-sheet-title')).toBeVisible();
      await expect(page.locator('[data-festival-fab-clearance]')).toBeAttached();
      const { button: inlineOpen } = await waitForFestivalInlineAskMooni(page, {
        lang: 'en',
        viewportHeight: 800,
      });
      await clickFestivalAskMooniExpectPanel(page, inlineOpen);
      await scrollFestivalSheetToEnd(page);
      await scrollSheetForFestivalFabPhase(page, { lang: 'en', viewportHeight: 800, viewportWidth: 1280 });
      const { button: fab } = await waitForFestivalFabAskMooni(page, {
        lang: 'en',
        viewportHeight: 800,
        viewportWidth: 1280,
      });
      const fabBox = await fab.boundingBox();
      const closes = await page.getByRole('button', { name: 'Close', exact: true }).evaluateAll((nodes) =>
        nodes.map((node) => {
          const rect = node.getBoundingClientRect();
          return { x: rect.x, y: rect.y, w: rect.width, h: rect.height };
        }),
      );
      const visibleCloses = closes.filter((box) => box.w < 900 && box.h < 120 && box.w > 0);
      expect(visibleCloses.length).toBeGreaterThan(0);
      for (const closeBox of visibleCloses) {
        expect(boxesIntersect(fabBox, closeBox), JSON.stringify({ fabBox, closeBox })).toBe(false);
      }
    }
  });

  test('Ask MOONi and Close stay apart at 1280 Korean and at 390 English', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/korea?festival=2754421&lang=ko', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#korea-festival-sheet-title')).toBeVisible();
    await expect(page.locator('[data-festival-fab-clearance]')).toBeAttached();
    const { button: inlineKo } = await waitForFestivalInlineAskMooni(page, {
      lang: 'ko',
      viewportHeight: 800,
    });
    await clickFestivalAskMooniExpectPanel(page, inlineKo);
    await scrollFestivalSheetToEnd(page);
    await scrollSheetForFestivalFabPhase(page, { lang: 'ko', viewportHeight: 800, viewportWidth: 1280 });
    const { button: fabKo } = await waitForFestivalFabAskMooni(page, {
      lang: 'ko',
      viewportHeight: 800,
      viewportWidth: 1280,
    });
    const fabKoBox = await fabKo.boundingBox();
    const closesKo = await page.getByRole('button', { name: '닫기', exact: true }).evaluateAll((nodes) =>
      nodes.map((node) => {
        const rect = node.getBoundingClientRect();
        return { x: rect.x, y: rect.y, w: rect.width, h: rect.height };
      }),
    );
    for (const closeBox of closesKo.filter((box) => box.w < 900 && box.h < 120 && box.w > 0)) {
      expect(boxesIntersect(fabKoBox, closeBox), JSON.stringify({ fabKoBox, closeBox })).toBe(false);
    }

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/korea?festival=2754421&lang=en', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#korea-festival-sheet-title')).toBeVisible();
    const { button: inlineEn } = await waitForFestivalInlineAskMooni(page, {
      lang: 'en',
      viewportHeight: 844,
    });
    await clickFestivalAskMooniExpectPanel(page, inlineEn);
    await scrollFestivalSheetToEnd(page);
    await scrollSheetForFestivalFabPhase(page, { lang: 'en', viewportHeight: 844, viewportWidth: 390 });
    const { button: fabEn } = await waitForFestivalFabAskMooni(page, {
      lang: 'en',
      viewportHeight: 844,
      viewportWidth: 390,
    });
    const fabEnBox = await fabEn.boundingBox();
    const closesEn = await page.getByRole('button', { name: 'Close', exact: true }).evaluateAll((nodes) =>
      nodes.map((node) => {
        const rect = node.getBoundingClientRect();
        return { x: rect.x, y: rect.y, w: rect.width, h: rect.height };
      }),
    );
    for (const closeBox of closesEn.filter((box) => box.w < 360 && box.h < 120 && box.w > 0 && box.y < 844)) {
      expect(boxesIntersect(fabEnBox, closeBox), JSON.stringify({ fabEnBox, closeBox })).toBe(false);
    }
  });

  test('Ask MOONi and Close stay clickable at 390 and 1280 in Korean and English', async ({ page }) => {
    const cases = [
      { width: 390, height: 844, lang: 'en', close: 'Close' },
      { width: 390, height: 844, lang: 'ko', close: '닫기' },
      { width: 1280, height: 800, lang: 'en', close: 'Close' },
      { width: 1280, height: 800, lang: 'ko', close: '닫기' },
    ];
    for (const item of cases) {
      await page.setViewportSize({ width: item.width, height: item.height });
      await page.goto(`/korea?festival=2754421&lang=${item.lang}`, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('#korea-festival-sheet-title')).toBeVisible();
      await expect(page.locator('[data-festival-fab-clearance]')).toBeVisible();
      const { button: askOpen, needle: hitNeedle } = await waitForFestivalInlineAskMooni(page, {
        lang: item.lang,
        viewportHeight: item.height,
      });
      const assertInlineHit = async (box, needle) => {
        const hit = await hitAt(page, box.x + box.width / 2, box.y + box.height / 2);
        expect(hit.label || hit.text).toContain(needle);
      };
      const openBox = await askOpen.boundingBox();
      expect(openBox).toBeTruthy();
      assertBoxWithinViewport(openBox, item.height);
      await assertInlineHit(openBox, hitNeedle);
      await clickFestivalAskMooniExpectPanel(page, askOpen);

      await scrollSheetForFestivalFabPhase(page, {
        lang: item.lang,
        viewportHeight: item.height,
        viewportWidth: item.width,
      });
      const { button: ask, needle: hitNeedleAfter } = await waitForFestivalFabAskMooni(page, {
        lang: item.lang,
        viewportHeight: item.height,
        viewportWidth: item.width,
      });
      const { inline } = festivalAskMooniLocators(page, { lang: item.lang });
      const fabBox = await locatorClientBox(ask);
      expect(fabBox).toBeTruthy();
      expect(await isLocatorWhollyInViewport(inline, item.height)).toBe(false);
      await assertFabViewportAndHit(page, fabBox, hitNeedleAfter, {
        viewportWidth: item.width,
        viewportHeight: item.height,
      });
      await clickFestivalAskMooniExpectPanel(page, ask);

      await scrollFestivalSheetToEnd(page);
      await ensureFestivalFooterCloseVisible(page, item.close);
      const closeBox = await footerCloseBox(page, item.close);
      expect(closeBox, `${item.lang} ${item.width}`).toBeTruthy();
      await assertFestivalFabAtSheetEnd(page, {
        ask,
        closeBox,
        hitNeedleAfter,
        viewportWidth: item.width,
        viewportHeight: item.height,
      });

      const closeHit = await hitAt(page, closeBox.x + closeBox.w / 2, closeBox.y + closeBox.h / 2);
      expect(closeHit.text).toBe(item.close);

      const cornerHit = await hitAt(page, closeBox.x + closeBox.w - 6, closeBox.y + closeBox.h - 4);
      expect(cornerHit.text).toBe(item.close);
      expect(cornerHit.label).not.toContain(hitNeedleAfter);

      await page.goto(`/korea?festival=2754421&lang=${item.lang}`, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('#korea-festival-sheet-title')).toBeVisible();
      await scrollFestivalSheetToEnd(page);
      await ensureFestivalFooterCloseVisible(page, item.close);
      await clickFestivalSheetFooterCloseExpectDismissed(page, item.close);
    }
  });
});
