// VITE_GATEO_PLACE_REVIEW_CARDS=1 — mocked place_reviews. No production writes.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, expect } from './fixtures.js';
import { expectPlaceSitemapMenuWithoutFloatingToolbar } from './helpers.js';

const assets = JSON.parse(
  readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'fixtures/place-review-cards.json'), 'utf8'),
);

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

const PRAGUE = [
  review('prg-1', 'prague', '프라하는 카를교 인파에서 한 걸음만 비켜서도 공기가 달라져요', {
    editorial: true,
    persona: '느린산책',
    at: '2026-11-06T00:00:00.000Z',
    photo: true,
  }),
  review('prg-2', 'prague', '프라하에 하루를 맡기면 구시가 광장보다 강이 먼저예요', {
    editorial: true,
    persona: '로컬하루',
    at: '2026-11-05T00:00:00.000Z',
    photo: true,
  }),
  review('prg-3', 'prague', '프라하의 밤 에너지는 맥주홀에서 시작해요.', {
    editorial: true,
    persona: '흥이난다',
    at: '2026-11-04T00:00:00.000Z',
    photo: true,
  }),
  review('prg-4', 'prague', '프라하의 한 끼는 체코 가정식 식당, 맥주홀, 카페예요', {
    editorial: true,
    persona: '미식갑니다',
    at: '2026-11-03T00:00:00.000Z',
    photo: true,
  }),
  review('prg-5', 'prague', '프라하는 블타바강을 사이에 두고 카를교와 성이 보여요', {
    editorial: true,
    persona: '야경렌즈',
    at: '2026-11-02T00:00:00.000Z',
    photo: true,
  }),
  review('prg-6', 'prague', '바츨라프 광장(Václavské náměstí, 광장 안내) 위쪽, 국립박물관 앞 기념비', {
    editorial: true,
    persona: '로컬하루',
    at: '2026-11-01T00:00:00.000Z',
    photo: true,
  }),
  review('prg-user', 'prague', '처음 도착했을 때 무척 인상적인 여행지였어요', {
    editorial: false,
    name: 'catgeot',
    at: '2026-03-19T00:00:00.000Z',
    photo: true,
  }),
];

const MARRAKECH = [
  review('mrk-1', 'marrakech', '마라케시 메디나 골목에서 향과 색이 겹쳐요', {
    editorial: true,
    persona: '로컬하루',
    at: '2026-11-10T00:00:00.000Z',
    photo: true,
  }),
];

const SAPPORO = [
  review('spr-1', 'sapporo', '삿포로의 맛은 국물 두 그릇으로 나누면 또렷해져요', {
    editorial: true,
    persona: '미식갑니다',
    at: '2026-10-01T00:00:00.000Z',
    photo: true,
  }),
];

const PRAGUE_THREE = PRAGUE.slice(0, 3);

const SUNCHEON_BAY = [
  review('sun-1', 'suncheon-bay-wetland', '순천만 갈대숲 산책로가 길지만 끝이 평온해요', {
    editorial: true,
    persona: '느린산책',
    at: '2026-08-15T00:00:00.000Z',
    photo: true,
  }),
];

const KHAO_LAK = [
  review('kl-1', 'khao-lak', '완안칸에서 시작하는 남부 태국 한 끼', {
    editorial: true,
    persona: '미식갑니다',
    at: '2026-09-02T00:00:00.000Z',
    photo: false,
  }),
  review('kl-user', 'khao-lak', '처음 도착했을 때 바다가 넓었어요', {
    editorial: false,
    name: 'catgeot',
    at: '2026-09-01T00:00:00.000Z',
    photo: 'broken',
  }),
];

function travelogueReport(placeSlug, slug, title, locationKo) {
  return {
    id: `tg-${placeSlug}`,
    title,
    dek: `${locationKo} GATEO 기행문 — E2E 카드`,
    date: '2026-10-01',
    location: locationKo,
    images: [{ url: `https://images.unsplash.com/photo-e2e-${placeSlug}?w=400` }],
    created_at: '2026-10-01T00:00:00Z',
    user_id: null,
    is_editorial: true,
    slug,
    status: 'published',
    place_slug: placeSlug,
  };
}

const TRAVELOGUE_REPORTS = [
  travelogueReport('prague', 'prague-travelogue', '새벽 카를교에서 맥주홀까지', '프라하'),
  travelogueReport('taj-mahal', 'taj-mahal-travelogue', '해 뜨기 전의 흰 돔', '타지마할'),
  travelogueReport('london', 'london-travelogue', '12월 런던, 박물관과 성벽', '런던 London'),
];

const TAJ_REVIEWS = PRAGUE_THREE.map((row, index) => ({
  ...row,
  id: `taj-${index + 1}`,
  place_slug: 'taj-mahal',
}));

const ROWS = [...PRAGUE, ...MARRAKECH, ...SAPPORO, ...KHAO_LAK, ...TAJ_REVIEWS, ...SUNCHEON_BAY];

function review(id, slug, content, { editorial, persona, name, at, photo }) {
  let images = [];
  if (photo === true) images = [assets.photo];
  if (photo === 'broken') images = [assets.broken];
  return {
    id,
    place_slug: slug,
    content,
    content_blocks: null,
    persona_label: editorial ? persona : null,
    is_public: true,
    is_editorial: editorial,
    created_at: at,
    images,
    user: editorial ? null : { display_name: name },
  };
}

test.use({
  ignoreHTTPSErrors: true,
  locale: 'ko-KR',
});

function decodePostgrestIlikeToken(token) {
  let raw = String(token || '').trim();
  if (raw.startsWith('ilike.')) raw = raw.slice(6);
  else if (raw.startsWith('eq.')) raw = raw.slice(3);
  if (raw.startsWith('"') && raw.endsWith('"')) raw = raw.slice(1, -1);
  try {
    raw = decodeURIComponent(raw);
  } catch {
    /* keep raw */
  }
  return raw.replace(/\\/g, '').replace(/"/g, '').replace(/%/g, '').trim();
}

function reportsForRequest(url) {
  const parsed = new URL(url);
  const placeSlugParam = parsed.searchParams.get('place_slug');
  if (placeSlugParam) {
    const slugValue = placeSlugParam.replace(/^eq\./, '');
    return TRAVELOGUE_REPORTS.filter((row) => row.place_slug === slugValue);
  }
  const locationParam = parsed.searchParams.get('location');
  if (locationParam) {
    const needle = decodePostgrestIlikeToken(locationParam);
    return TRAVELOGUE_REPORTS.filter((row) => String(row.location || '').includes(needle));
  }
  const orParam = parsed.searchParams.get('or');
  if (orParam && orParam.includes('location.ilike')) {
    const needles = String(orParam || '')
      .split(',')
      .filter((part) => part.includes('location.ilike.'))
      .map((part) => {
        const marker = 'location.ilike.';
        const idx = part.indexOf(marker);
        return decodePostgrestIlikeToken(part.slice(idx + marker.length));
      })
      .filter(Boolean);
    if (!needles.length) return [];
    return TRAVELOGUE_REPORTS.filter((row) => {
      const loc = String(row.location || '');
      return needles.some((needle) => loc.includes(needle));
    });
  }
  return TRAVELOGUE_REPORTS;
}

const PRAGUE_GALLERY_ROW = [{
  place_id: 'prague',
  gallery_urls: [{
    id: 'e2e-prague-gallery-1',
    width: 400,
    height: 520,
    urls: {
      regular: 'https://images.unsplash.com/photo-e2e-prague-gallery?w=800',
      small: 'https://images.unsplash.com/photo-e2e-prague-gallery?w=400',
    },
  }],
}];

function galleryPhotoMock(id, width, height, slug, { omitDimensions = false } = {}) {
  const item = {
    id,
    urls: {
      regular: `https://images.unsplash.com/photo-e2e-${slug}?w=800`,
      small: `https://images.unsplash.com/photo-e2e-${slug}?w=400`,
    },
  };
  if (!omitDimensions) {
    item.width = width;
    item.height = height;
  }
  return item;
}

const MARRAKECH_GALLERY_ROW = [{
  place_id: 'marrakech',
  gallery_urls: [
    galleryPhotoMock('e2e-marrakech-g-1', 400, 520, 'marrakech-gallery-1'),
    galleryPhotoMock('e2e-marrakech-g-2', 400, 300, 'marrakech-gallery-2'),
    galleryPhotoMock('e2e-marrakech-g-3', 400, 600, 'marrakech-gallery-3'),
    galleryPhotoMock('e2e-marrakech-g-4', 400, 400, 'marrakech-gallery-4', { omitDimensions: true }),
    galleryPhotoMock('e2e-marrakech-g-5', 400, 520, 'marrakech-gallery-5'),
    galleryPhotoMock('e2e-marrakech-g-6', 400, 480, 'marrakech-gallery-6', { omitDimensions: true }),
    galleryPhotoMock('e2e-marrakech-g-7', 400, 360, 'marrakech-gallery-7'),
    galleryPhotoMock('e2e-marrakech-g-8', 400, 440, 'marrakech-gallery-8'),
  ],
}];

const PRAGUE_GALLERY_MANY_ROW = [{
  place_id: 'prague',
  gallery_urls: [
    galleryPhotoMock('e2e-prague-g-1', 400, 520, 'prague-gallery-1'),
    galleryPhotoMock('e2e-prague-g-2', 400, 300, 'prague-gallery-2'),
    galleryPhotoMock('e2e-prague-g-3', 400, 600, 'prague-gallery-3'),
    galleryPhotoMock('e2e-prague-g-4', 400, 400, 'prague-gallery-4', { omitDimensions: true }),
    galleryPhotoMock('e2e-prague-g-5', 400, 520, 'prague-gallery-5'),
    galleryPhotoMock('e2e-prague-g-6', 400, 480, 'prague-gallery-6', { omitDimensions: true }),
    galleryPhotoMock('e2e-prague-g-7', 400, 360, 'prague-gallery-7'),
    galleryPhotoMock('e2e-prague-g-8', 400, 440, 'prague-gallery-8'),
  ],
}];

const TAJ_GALLERY_MANY_ROW = [{
  place_id: 'taj-mahal',
  gallery_urls: [
    galleryPhotoMock('e2e-taj-g-1', 400, 520, 'taj-gallery-1'),
    galleryPhotoMock('e2e-taj-g-2', 400, 340, 'taj-gallery-2'),
    galleryPhotoMock('e2e-taj-g-3', 400, 560, 'taj-gallery-3'),
    galleryPhotoMock('e2e-taj-g-4', 400, 400, 'taj-gallery-4', { omitDimensions: true }),
    galleryPhotoMock('e2e-taj-g-5', 400, 500, 'taj-gallery-5'),
    galleryPhotoMock('e2e-taj-g-6', 400, 420, 'taj-gallery-6'),
    galleryPhotoMock('e2e-taj-g-7', 400, 380, 'taj-gallery-7'),
    galleryPhotoMock('e2e-taj-g-8', 400, 460, 'taj-gallery-8', { omitDimensions: true }),
  ],
}];

const SUNCHEON_GALLERY_ROW = [{
  place_id: 'suncheon-bay-wetland',
  gallery_urls: [{
    id: 'e2e-suncheon-gallery-1',
    width: 400,
    height: 520,
    urls: {
      regular: 'https://images.unsplash.com/photo-e2e-suncheon-gallery?w=800',
      small: 'https://images.unsplash.com/photo-e2e-suncheon-gallery?w=400',
    },
  }],
}];

function maxTopRange(samples, key) {
  const tops = samples.map((row) => row[key]).filter((v) => v != null && Number.isFinite(v));
  if (tops.length < 2) return tops.length ? 0 : null;
  return Math.max(...tops) - Math.min(...tops);
}

function maxPhotoGridLayoutShift(series) {
  const gridShift = maxTopRange(series, 'photoGridTop');
  const tileShift = maxTopRange(series, 'tileTop');
  if (gridShift != null && tileShift != null) return Math.max(gridShift, tileShift);
  return gridShift ?? tileShift;
}

/** 로더·타일·그리드 앵커가 처음 보인 뒤에는 0px — 스토리 접힘으로 그리드가 밀리면 FAIL (12/5 owner) */
function maxLayoutShiftAfterGridFirstAppears(series) {
  const firstIdx = series.findIndex(
    (row) => row.loaderTop != null || row.tileTop != null || row.photoGridTop != null,
  );
  if (firstIdx < 0) return null;
  const tail = series.slice(firstIdx);
  return maxPhotoGridLayoutShift(tail);
}

function visitStorySkeletonVariantsDuringLoad(series) {
  return series
    .filter((row) => row.visitStorySkeleton || row.storiesLoading)
    .map((row) => row.visitStorySkeletonVariant)
    .filter((variant) => variant === 'compact' || variant === 'cards' || variant === 'unknown' || variant === 'pending');
}

function expectNoVisitStorySkeletonHeightAlternation(series, { forbidCardsVariant = false } = {}) {
  const loadingRows = series.filter((row) => row.visitStorySkeleton || row.storiesLoading);
  const variants = visitStorySkeletonVariantsDuringLoad(series);
  if (forbidCardsVariant) {
    expect(variants).not.toContain('cards');
  }
  expect(new Set(variants).size).toBeLessThanOrEqual(1);
}

async function readGalleryColumnAnchorRow(page) {
  return page.evaluate(() => {
    const scroller = document.querySelector('[data-place-gallery-scroll]');
    if (!scroller) return null;
    const loader = scroller.querySelector('[data-place-gallery-loading-status]');
    const tile = scroller.querySelector('img[alt^="place-img"]') || scroller.querySelector('.columns-2 img');
    const photoGridAnchor = (() => {
      const gridTile = scroller.querySelector('img[alt^="place-img"]');
      if (gridTile?.closest) {
        const column = gridTile.closest('.columns-2');
        if (column) return column;
      }
      const columns = scroller.querySelectorAll('.columns-2');
      if (columns.length) return columns[columns.length - 1];
      return null;
    })();
    const stories = scroller.querySelector('[data-visit-stories]');
    return {
      loaderTop: loader ? Math.round(loader.getBoundingClientRect().top) : null,
      photoGridTop: photoGridAnchor ? Math.round(photoGridAnchor.getBoundingClientRect().top) : null,
      tileTop: tile ? Math.round(tile.getBoundingClientRect().top) : null,
      storiesInGallery: Boolean(stories && scroller.contains(stories)),
      storiesLoading: Boolean(scroller.querySelector('[data-visit-stories-loading="true"]')),
      travelogueLoading: Boolean(scroller.querySelector('[data-place-travelogue-loading="true"]')),
      visitStorySkeleton: Boolean(scroller.querySelector('[data-visit-story-skeleton]')),
      visitStorySkeletonVariant:
        scroller.querySelector('[data-visit-story-skeleton]')?.getAttribute('data-visit-story-skeleton') || null,
      travelogueSkeleton: Boolean(scroller.querySelector('[data-place-travelogue-skeleton]')),
      travelogueSkeletonVariant:
        scroller.querySelector('[data-place-travelogue-skeleton]')?.getAttribute('data-place-travelogue-skeleton') || null,
      reviewCardCount: scroller.querySelectorAll('[data-visit-story-kind="review"]').length,
    };
  });
}

function expectNoTravelogueSkeletonHeightAlternation(series) {
  const loadingRows = series.filter((row) => row.travelogueSkeleton || row.travelogueLoading);
  const variants = loadingRows
    .map((row) => row.travelogueSkeletonVariant)
    .filter((variant) => variant === 'compact' || variant === 'card');
  expect(new Set(variants).size).toBeLessThanOrEqual(1);
}

function placeReviewRowsForSlug(slug, emptyReviewSlugs = []) {
  return emptyReviewSlugs.includes(slug)
    ? []
    : ROWS.filter((row) => row.place_slug === slug);
}

function isPlaceReviewCountProbeRequest(request) {
  const url = request.url();
  if (!url.includes('/rest/v1/place_reviews')) return false;
  const parsed = new URL(url);
  const select = (parsed.searchParams.get('select') || '').replace(/\s/g, '');
  if (select !== 'id') return false;
  return parsed.searchParams.get('limit') === '1' && !parsed.searchParams.get('order');
}

async function clearPlaceCountCaches(page) {
  await page.addInitScript(() => {
    try {
      Object.keys(sessionStorage).forEach((key) => {
        if (key.startsWith('gateo:place-review-hint:') || key.startsWith('gateo:place-travelogue-hint:')) {
          sessionStorage.removeItem(key);
        }
      });
    } catch {
      /* ignore */
    }
  });
}

async function captureGalleryLayoutSample(page, { intervalMs, durationMs }) {
  const series = [];
  const deadline = Date.now() + durationMs;
  while (Date.now() < deadline) {
    try {
      const row = await readGalleryColumnAnchorRow(page);
      if (row) series.push({ ...row, at: Date.now() });
    } catch {
      /* transient execution context during navigation */
    }
    await page.waitForTimeout(intervalMs);
  }
  return series;
}

async function captureGalleryLayoutDuringNavigation(page, gotoUrl, { intervalMs, durationMs }) {
  const navigation = page.goto(gotoUrl, { waitUntil: 'domcontentloaded' });
  const series = await captureGalleryLayoutSample(page, { intervalMs, durationMs });
  await navigation;
  return series;
}

/** goto 직후 고정 duration만 쓰면 느린 첫 로드에서 로더가 창 밖 — 런던 1280 전용 */
async function captureGalleryLayoutDuringNavigationUntilLoaderSettled(page, gotoUrl, {
  intervalMs,
  maxTotalMs,
  settleMsAfterLoaderGone,
}) {
  const navigation = page.goto(gotoUrl, { waitUntil: 'domcontentloaded' });
  const series = [];
  const startedAt = Date.now();
  let loaderLastSeenAt = null;

  while (Date.now() - startedAt < maxTotalMs) {
    try {
      const row = await readGalleryColumnAnchorRow(page);
      if (row) {
        series.push({ ...row, at: Date.now() });
        if (row.loaderTop != null) loaderLastSeenAt = Date.now();
      }
    } catch {
      /* transient execution context during navigation */
    }

    const loaderEverSeen = series.some((row) => row.loaderTop != null);
    const gridEverSeen = series.some((row) => row.tileTop != null || row.photoGridTop != null);
    if (loaderEverSeen && gridEverSeen && loaderLastSeenAt != null) {
      const lastRow = series[series.length - 1];
      if (lastRow?.loaderTop == null && Date.now() - loaderLastSeenAt >= settleMsAfterLoaderGone) {
        break;
      }
    }

    await page.waitForTimeout(intervalMs);
  }

  await navigation;
  return series;
}

async function seedPlaceReviewCountHint(page, slug, hint) {
  const value = hint >= 1 ? '1' : '0';
  await page.addInitScript(({ placeSlug, stored }) => {
    try {
      sessionStorage.setItem(`gateo:place-review-hint:${placeSlug}`, stored);
    } catch {
      /* ignore */
    }
  }, { placeSlug: slug, stored: value });
}

async function seedPlaceTravelogueCountHint(page, slug, hint) {
  const value = hint >= 1 ? '1' : '0';
  await page.addInitScript(({ placeSlug, stored }) => {
    try {
      sessionStorage.setItem(`gateo:place-travelogue-hint:${placeSlug}`, stored);
    } catch {
      /* ignore */
    }
  }, { placeSlug: slug, stored: value });
}

async function installLayoutShiftObserver(page) {
  await page.addInitScript(() => {
    window.__gateoCls = 0;
    try {
      const observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (!entry.hadRecentInput) {
            window.__gateoCls += entry.value;
          }
        }
      });
      observer.observe({ type: 'layout-shift', buffered: true });
    } catch {
      /* PerformanceObserver unavailable */
    }
  });
}

async function readGalleryColumnEditorialOrder(page) {
  return page.evaluate(() => {
    const scroller = document.querySelector('[data-place-gallery-scroll]');
    if (!scroller) return { ok: false, reason: 'no-scroller' };

    const pick = (...selectors) => {
      for (const selector of selectors) {
        const node = scroller.querySelector(selector);
        if (node) return node;
      }
      return null;
    };

    const stories = pick('[data-visit-stories]', '[data-visit-stories-loading="true"]');
    const travelogue = pick(
      '[data-place-travelogue-card]',
      '[data-place-travelogue-loading="true"]',
      '[data-place-travelogue-skeleton]',
    );
    const galleryAnchor = pick(
      '[data-place-gallery-photo-grid]',
      '[data-place-gallery-loading-status]',
      'img[alt^="place-img"]',
      '.columns-2',
    );

    if (!stories || !travelogue || !galleryAnchor) {
      return {
        ok: false,
        reason: 'missing-section',
        hasStories: Boolean(stories),
        hasTravelogue: Boolean(travelogue),
        hasGalleryAnchor: Boolean(galleryAnchor),
      };
    }

    const top = (el) => el.getBoundingClientRect().top;
    const storiesTop = top(stories);
    const travelogueTop = top(travelogue);
    const galleryTop = top(galleryAnchor);

    return {
      ok: storiesTop < travelogueTop && travelogueTop < galleryTop,
      storiesTop: Math.round(storiesTop),
      travelogueTop: Math.round(travelogueTop),
      galleryTop: Math.round(galleryTop),
    };
  });
}

async function expectGalleryPhotoGridMounted(page) {
  const galleryScroll = page.locator('[data-place-gallery-scroll]');
  await expect(galleryScroll.locator('[data-place-gallery-photo-grid]').first()).toBeVisible({
    timeout: 45_000,
  });
}

async function expectGalleryColumnEditorialOrder(page) {
  await expectGalleryPhotoGridMounted(page);
  const order = await readGalleryColumnEditorialOrder(page);
  expect(order.ok, JSON.stringify(order)).toBe(true);
  return order;
}

async function expectStoriesReviewAbovePhotoGrid(page) {
  await expectGalleryPhotoGridMounted(page);
  const order = await page.evaluate(() => {
    const scroller = document.querySelector('[data-place-gallery-scroll]');
    const stories = scroller?.querySelector('[data-visit-stories]');
    const grid = scroller?.querySelector('[data-place-gallery-photo-grid]');
    if (!scroller || !stories || !grid) {
      return { ok: false, reason: 'missing-node' };
    }
    return {
      ok: stories.getBoundingClientRect().top < grid.getBoundingClientRect().top,
    };
  });
  expect(order.ok, JSON.stringify(order)).toBe(true);
}

async function installDelayedPlaceMocks(page, {
  reviewDelayMs,
  reportDelayMs,
  countProbeDelayMs = 0,
  galleryDelayMs = 0,
  imageDelayMs = 0,
  galleryRow = PRAGUE_GALLERY_ROW,
  emptyReviewSlugs = [],
  probeCounters = null,
} = {}) {
  const counters = probeCounters || { reviewCountGets: 0 };
  await page.route('**/rest/v1/place_stats**', async (route) => {
    if (route.request().method() !== 'GET') {
      await route.continue();
      return;
    }
    if (galleryDelayMs > 0) {
      await new Promise((resolve) => { setTimeout(resolve, galleryDelayMs); });
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(galleryRow),
    });
  });

  await page.route('**/rest/v1/**', async (route) => {
    const url = route.request().url();
    if (url.includes('/rest/v1/place_reviews')) {
      const request = route.request();
      const slug = new URL(url).searchParams.get('place_slug')?.replace(/^eq\./, '') || '';
      const rows = placeReviewRowsForSlug(slug, emptyReviewSlugs);
      if (isPlaceReviewCountProbeRequest(request)) {
        counters.reviewCountGets += 1;
        if (countProbeDelayMs > 0) {
          await new Promise((resolve) => { setTimeout(resolve, countProbeDelayMs); });
        }
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(rows.slice(0, 1).map((row) => ({ id: row.id }))),
        });
        return;
      }
      if (reviewDelayMs > 0) {
        await new Promise((resolve) => { setTimeout(resolve, reviewDelayMs); });
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(rows),
      });
      return;
    }
    if (url.includes('/rest/v1/reports')) {
      if (reportDelayMs > 0) {
        await new Promise((resolve) => { setTimeout(resolve, reportDelayMs); });
      }
      let body = reportsForRequest(url);
      if (!body.length) {
        const slugParam = new URL(url).searchParams.get('place_slug')?.replace(/^eq\./, '') || '';
        if (slugParam) {
          body = TRAVELOGUE_REPORTS.filter((row) => row.place_slug === slugParam);
        }
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(body),
      });
      return;
    }
    await route.continue();
  });

  await page.route('https://invalid.gateo.example/**', (route) => route.abort());
  await page.route('https://images.unsplash.com/**', async (route) => {
    if (imageDelayMs > 0) {
      await new Promise((resolve) => { setTimeout(resolve, imageDelayMs); });
    }
    await route.fulfill({
      status: 200,
      contentType: 'image/png',
      body: PNG,
    });
  });
}

/** Playwright LIFO — `installDelayedPlaceMocks` 뒤에 호출해 place_stats mock이 실제로 적용되게 한다. */
async function registerPlaceStatsGalleryMock(page, galleryRow, galleryDelayMs = 0) {
  await page.route('**/rest/v1/place_stats**', async (route) => {
    if (route.request().method() !== 'GET') {
      await route.continue();
      return;
    }
    if (galleryDelayMs > 0) {
      await new Promise((resolve) => { setTimeout(resolve, galleryDelayMs); });
    }
    const rows = Array.isArray(galleryRow) ? galleryRow : [galleryRow];
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(rows),
    });
  });
}

async function installReviewMocks(page, { emptySlug } = {}) {
  await page.route('**/rest/v1/**', async (route) => {
    const url = route.request().url();
    if (url.includes('/rest/v1/place_reviews')) {
      const request = route.request();
      const slug = new URL(url).searchParams.get('place_slug')?.replace(/^eq\./, '') || '';
      const rows = emptySlug && slug === emptySlug
        ? []
        : ROWS.filter((row) => row.place_slug === slug);
      if (isPlaceReviewCountProbeRequest(request)) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(rows.slice(0, 1).map((row) => ({ id: row.id }))),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(rows),
      });
      return;
    }
    if (url.includes('/rest/v1/reports')) {
      let body = reportsForRequest(url);
      if (!body.length) {
        const slugParam = new URL(url).searchParams.get('place_slug')?.replace(/^eq\./, '') || '';
        if (slugParam) {
          body = TRAVELOGUE_REPORTS.filter((row) => row.place_slug === slugParam);
        }
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(body),
      });
      return;
    }
    await route.continue();
  });
  await page.route('https://invalid.gateo.example/**', (route) => route.abort());
  await page.route('https://images.unsplash.com/**', (route) => route.fulfill({
    status: 200,
    contentType: 'image/png',
    body: PNG,
  }));
}

async function scrollVisitStoriesAndTravelogueIntoView(page) {
  const stories = page.locator('[data-visit-stories]').first();
  await stories.scrollIntoViewIfNeeded();
  await page.evaluate(() => {
    const visitStories = document.querySelector('[data-visit-stories]');
    if (!visitStories) return;
    const top = visitStories.getBoundingClientRect().top + window.scrollY - 96;
    window.scrollTo(0, Math.max(0, top));
  });
}

async function armScrollSpy(page) {
  await page.evaluate(() => {
    window.__gateoScrollSpy = [];
    const into = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function scrollIntoViewSpy(...args) {
      window.__gateoScrollSpy.push('scrollIntoView');
      return into.apply(this, args);
    };
    const to = window.scrollTo.bind(window);
    window.scrollTo = function scrollToSpy(...args) {
      window.__gateoScrollSpy.push('scrollTo');
      return to(...args);
    };
  });
}

async function openStories(page, slug, mockOptions) {
  await installReviewMocks(page, mockOptions);
  await page.goto(`/place/${slug}?lang=ko`);
  const section = page.locator('[data-visit-stories]').first();
  await expect(section).toBeVisible({ timeout: 60_000 });
  await expect(section).toHaveAttribute('data-visit-stories-cards', 'on');
  await armScrollSpy(page);
  await expect(section.getByRole('button', { name: '펼치기' })).toHaveCount(0);
  await expect(section.getByRole('button', { name: '접기' })).toHaveCount(0);
  await expect(section.locator('[data-visit-story-kind="review"]').first()).toBeVisible();
  return section;
}

/** Production mirror (VERCEL_ENV=production) bakes onepage chrome; 세로 툴바는 지구본 홈만. */
async function assertProductionOnepageChrome(page, viewportWidth) {
  await expect(page.locator('[data-place-header-secondary-tabs]')).toBeVisible();
  const headerTabLabels = await page.locator('[data-place-core-tabs-row]').evaluate((row) => (
    [...row.querySelectorAll('button, a')]
      .filter((el) => el.getBoundingClientRect().width > 0)
      .filter((el) => !el.closest('[data-testid="place-floating-toolbar"]'))
      .map((el) => el.innerText.replace(/\s+/g, ' ').trim())
      .filter(Boolean)
  ));
  expect(headerTabLabels).toEqual(['여행 스케치', '유튜브 영상', '리뷰']);
  const toolbarInTabRow = await page.locator('[data-place-core-tabs-row] [data-testid="place-floating-more"]').count();
  expect(toolbarInTabRow).toBe(0);

  const legacyGalleryChipRow = await page.evaluate(() => {
    const header = document.querySelector('[data-place-header-secondary-tabs]');
    const sketch = [...document.querySelectorAll('button, a')].find((el) => {
      if (!el.offsetParent) return false;
      if (header?.contains(el)) return false;
      return el.innerText.replace(/\s+/g, ' ').trim() === '여행 스케치';
    });
    const row = sketch?.parentElement;
    if (!row) return [];
    return [...row.querySelectorAll('button, a')]
      .filter((el) => el.offsetParent)
      .map((el) => el.innerText.replace(/\s+/g, ' ').trim());
  });
  expect(legacyGalleryChipRow).toEqual([]);

  if (viewportWidth < 1024) {
    await expectPlaceSitemapMenuWithoutFloatingToolbar(page);
  } else {
    await expect(page.getByTestId('place-floating-toolbar')).toHaveCount(0);
    await expect(page.locator('#place-booking-core')).toBeVisible();
  }
}

async function assertNoIconOnlyControls(section) {
  const iconOnly = await section.locator('button, a').evaluateAll((els) => (
    els
      .filter((el) => !(el.innerText || '').replace(/\s+/g, '').trim())
      .map((el) => el.getAttribute('aria-label') || el.tagName)
  ));
  expect(iconOnly).toEqual([]);
}

async function assertNoPageScroll(page, section) {
  const scroller = section.locator('[data-visit-story-scroller]');
  if (await scroller.getAttribute('data-visit-story-scroll') === 'on') {
    const box = await scroller.boundingBox();
    if (box) {
      await page.mouse.move(box.x + 40, box.y + 40);
      await page.mouse.wheel(160, 0);
    }
    await scroller.evaluate((el) => {
      el.scrollLeft = Math.min(180, el.scrollWidth);
    });
  }
  const calls = await page.evaluate(() => window.__gateoScrollSpy || []);
  expect(calls).toEqual([]);
}

test.describe('place visit story cards', () => {
  for (const viewport of [
    { width: 390, height: 844, tag: '390' },
    { width: 1280, height: 900, tag: '1280' },
  ]) {
    test(`프라하 ${viewport.tag} — 6장+끝카드, 전체 보기, 두 배지, 운영 원페이지 chrome`, async ({ page }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      const section = await openStories(page, 'prague');
      await expect(section.locator('[data-visit-story-kind="review"]')).toHaveCount(6);
      const endCard = section.locator('[data-visit-story-end-card]');
      await expect(endCard).toHaveCount(1);
      await expect(endCard).toHaveText('리뷰 탭에서 7건 모두 보기');
      await expect(endCard).toHaveAttribute('href', /\/place\/prague\/reviews$/);
      const viewAll = section.locator('[data-visit-stories-view-all]');
      await expect(viewAll).toHaveText('전체 보기');
      await expect(viewAll).toHaveAttribute('href', /\/place\/prague\/reviews$/);
      await expect(section.locator('[data-visit-story-badge="official"]').first()).toHaveText('GATEO 리뷰어');
      await expect(section.locator('[data-visit-story-badge="traveler"]')).toHaveCount(0);
      await expect(section.locator('[data-visit-story-cta]').first()).toHaveText('리뷰 보기');
      const lines = await section.locator('[data-visit-story-line]').allTextContents();
      expect(lines).toHaveLength(6);
      for (const line of lines) {
        expect(line.trim().startsWith('프라하')).toBe(false);
      }
      await expect(section.locator('[data-visit-story-scroller]')).toHaveAttribute('data-visit-story-scroll', 'on');
      await assertProductionOnepageChrome(page, viewport.width);
      await assertNoIconOnlyControls(section);
      if (process.env.PLACE_REVIEW_CARDS_SHOTS === '1' && viewport.tag === '390') {
        await page.screenshot({
          path: '/opt/cursor/artifacts/place-review-cards-prague-390-start.png',
          clip: { x: 0, y: 0, width: 390, height: 844 },
        });
        await section.locator('[data-visit-story-scroller]').evaluate((el) => {
          el.scrollLeft = el.scrollWidth;
        });
        await page.screenshot({
          path: '/opt/cursor/artifacts/place-review-cards-prague-390-end-card.png',
          clip: { x: 0, y: 0, width: 390, height: 844 },
        });
      }
      await assertNoPageScroll(page, section);
      await expect(section.getByText('화면은 그대로예요')).toHaveCount(0);
      await section.locator('[data-visit-story-id="prg-1"]').click();
      await expect(page).toHaveURL(/\/place\/prague\/reviews\?review=prg-1/);
    });
  }

  test('프라하 7건 — 끝카드가 리뷰 탭으로 이동', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const section = await openStories(page, 'prague');
    await section.locator('[data-visit-story-end-card]').click();
    await expect(page).toHaveURL(/\/place\/prague\/reviews$/);
  });

  for (const viewport of [
    { width: 390, height: 844, tag: '390' },
    { width: 1280, height: 900, tag: '1280' },
  ]) {
    test(`삿포로 ${viewport.tag} — 1장, 전체 보기·끝카드 없음, 가로 스크롤 없음`, async ({ page }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      const section = await openStories(page, 'sapporo');
      await expect(section.locator('[data-visit-story-kind="review"]')).toHaveCount(1);
      await expect(section.locator('[data-visit-stories-view-all]')).toHaveCount(0);
      await expect(section.locator('[data-visit-story-end-card]')).toHaveCount(0);
      await expect(section.locator('[data-visit-story-scroller]')).toHaveAttribute('data-visit-story-scroll', 'off');
      await expect(section.locator('[data-visit-story-line]')).toHaveText('맛은 국물 두 그릇으로 나누면 또렷해져요');
      await expect(section.locator('[data-visit-story-badge="official"]')).toHaveText('GATEO 리뷰어');
      await expect(section.locator('[data-visit-story-reviewer]')).toHaveText('미식갑니다');
      const overflow = await section.locator('[data-visit-story-scroller]').evaluate((el) => getComputedStyle(el).overflowX);
      expect(overflow === 'visible' || overflow === 'hidden').toBe(true);
      await assertProductionOnepageChrome(page, viewport.width);
      await assertNoIconOnlyControls(section);
      if (process.env.PLACE_REVIEW_CARDS_SHOTS === '1' && viewport.tag === '390') {
        await page.screenshot({
          path: '/opt/cursor/artifacts/place-review-cards-sapporo-390.png',
          clip: { x: 0, y: 0, width: 390, height: 844 },
        });
      }
      await assertNoPageScroll(page, section);
    });
  }

  test('리뷰 0건이면 섹션 숨김', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await installReviewMocks(page, { emptySlug: 'prague' });
    await page.goto('/place/prague?lang=ko');
    await expect(page.locator('[data-visit-stories]')).toHaveCount(0);
    if (process.env.PLACE_REVIEW_CARDS_SHOTS === '1') {
      await page.screenshot({
        path: '/opt/cursor/artifacts/place-review-cards-prague-0-390.png',
        clip: { x: 0, y: 0, width: 390, height: 844 },
      });
    }
  });

  test('GATEO 기행문 카드 — 리뷰 카드와 같은 시각 무게(모킹)', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openStories(page, 'prague');
    const travelogue = page.locator('[data-place-travelogue-card]:visible');
    await expect(travelogue).toBeVisible({ timeout: 30_000 });
    await expect(travelogue.locator('[data-place-travelogue-title]')).toBeVisible();
    await expect(travelogue.locator('[data-place-travelogue-cta]')).toHaveText('기행문 읽기 ›');
    const thumb = travelogue.locator('[data-place-travelogue-thumb="image"]').first();
    await expect(thumb).toBeVisible({ timeout: 15_000 });
    const heroBox = await thumb.boundingBox();
    expect(heroBox?.height || 0).toBeGreaterThanOrEqual(100);
    if (process.env.PLACE_REVIEW_CARDS_SHOTS === '1') {
      await scrollVisitStoriesAndTravelogueIntoView(page);
      await page.screenshot({
        path: '/opt/cursor/artifacts/place-review-travelogue-prague-390.png',
        clip: { x: 0, y: 0, width: 390, height: 844 },
      });
    }
  });

  test('타지마할 1280 — 리뷰 3건 + 기행문', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await installReviewMocks(page);
    await page.goto('/place/taj-mahal?lang=ko');
    await expect(page.locator('[data-visit-stories]')).toBeVisible({ timeout: 60_000 });
    await expect(page.locator('[data-visit-story-kind="review"]')).toHaveCount(3);
    await expect(page.locator('[data-visit-story-end-card]')).toHaveCount(0);
    await expect(page.locator('[data-place-travelogue-card]:visible')).toBeVisible({ timeout: 30_000 });
    if (process.env.PLACE_REVIEW_CARDS_SHOTS === '1') {
      await scrollVisitStoriesAndTravelogueIntoView(page);
      await page.screenshot({
        path: '/opt/cursor/artifacts/place-review-travelogue-taj-1280.png',
        clip: { x: 0, y: 0, width: 1280, height: 900 },
      });
    }
  });

  test('런던 390 — 리뷰 0건 + 기행문', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await seedPlaceReviewCountHint(page, 'london', 0);
    await seedPlaceTravelogueCountHint(page, 'london', 1);
    await installReviewMocks(page, { emptySlug: 'london' });
    await page.goto('/place/london?lang=ko');
    await expect(page.locator('[data-visit-stories]')).toHaveCount(0);
    const travelogue = page.locator('[data-place-travelogue-card]:not([data-place-travelogue-loading])');
    await expect(travelogue).toBeVisible({ timeout: 30_000 });
    if (process.env.PLACE_REVIEW_CARDS_SHOTS === '1') {
      await page.screenshot({
        path: '/opt/cursor/artifacts/place-review-travelogue-london-0-390.png',
        clip: { x: 0, y: 0, width: 390, height: 844 },
      });
    }
  });

  test('사진 없음·로드 실패는 빈 칸이 아니라 아이콘', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const section = await openStories(page, 'khao-lak');
    const official = section.getByTestId('visit-story-card-fallback-official');
    const traveler = section.getByTestId('visit-story-card-fallback-traveler');
    await expect(official).toBeVisible();
    await expect(official).toContainText('사진 준비 중');
    await expect(official.locator('svg')).toBeVisible();
    await expect(official.locator('img')).toHaveCount(0);
    await expect(traveler).toBeVisible({ timeout: 15_000 });
    await expect(traveler).toContainText('여행자 후기');
    await expect(traveler.locator('svg')).toBeVisible();
    await expect(traveler.locator('img')).toHaveCount(0);
    if (process.env.PLACE_REVIEW_CARDS_SHOTS === '1') {
      await page.screenshot({
        path: '/opt/cursor/artifacts/place-review-cards-khaolak-390.png',
        clip: { x: 0, y: 0, width: 390, height: 844 },
      });
    }
    await assertNoPageScroll(page, section);
  });

  test('프라하 1280 — 라이브 레이아웃(갤러리 열) 전 구간 로딩 앵커 안정(모킹)', async ({ page }, testInfo) => {
    test.setTimeout(180_000);
    const REVIEW_DELAY_MS = 2_800;
    const REPORT_DELAY_MS = 3_400;
    const GALLERY_DELAY_MS = 600;
    const SAMPLE_TOTAL_MS = 12_500;
    const SAMPLE_INTERVAL_MS = 120;
    const MAX_LOADER_SHIFT_PX = 28;
    const MAX_TILE_SHIFT_PX = 0;

    await page.setViewportSize({ width: 1280, height: 900 });
    await seedPlaceReviewCountHint(page, 'prague', 1);
    await seedPlaceTravelogueCountHint(page, 'prague', 1);
    await installDelayedPlaceMocks(page, {
      reviewDelayMs: REVIEW_DELAY_MS,
      reportDelayMs: REPORT_DELAY_MS,
      galleryDelayMs: GALLERY_DELAY_MS,
    });

    const galleryScroll = page.locator('[data-place-gallery-scroll]');
    const seriesPromise = captureGalleryLayoutDuringNavigation(
      page,
      '/place/prague?lang=ko',
      { intervalMs: SAMPLE_INTERVAL_MS, durationMs: SAMPLE_TOTAL_MS },
    );

    await expect(galleryScroll).toBeVisible({ timeout: 60_000 });
    await expect(galleryScroll.locator('[data-place-travelogue-loading="true"]')).toBeVisible({ timeout: 15_000 });
    await expect(galleryScroll.locator('[data-visit-stories-loading="true"]')).toBeVisible({ timeout: 15_000 });

    const series = await seriesPromise;
    expect(series.length).toBeGreaterThan(20);

    const layout = await page.evaluate(() => {
      const overview = document.querySelector('[data-place-overview-scroll]');
      const scroller = document.querySelector('[data-place-gallery-scroll]');
      const leftStories = overview?.querySelector('[data-visit-stories]');
      const galleryStories = scroller?.querySelector('[data-visit-stories]');
      return {
        flagOffLiveColumn: Boolean(scroller && galleryStories && !leftStories),
      };
    });
    expect(layout.flagOffLiveColumn).toBe(true);

    const loaderShift = maxTopRange(series, 'loaderTop');
    const tileShift = maxTopRange(series, 'tileTop');
    expect(loaderShift).not.toBeNull();
    expect(loaderShift).toBeLessThanOrEqual(MAX_LOADER_SHIFT_PX);
    if (tileShift != null) {
      expect(tileShift).toBeLessThanOrEqual(MAX_TILE_SHIFT_PX);
    }

    testInfo.annotations.push({
      type: 'layout-metrics',
      description: `1280-live loaderTop range=${loaderShift}px tileTop range=${tileShift}px (n=${series.length})`,
    });

    await expect(galleryScroll.locator('[data-place-travelogue-loading="true"]')).toHaveCount(0, { timeout: 45_000 });
    await expect(galleryScroll.locator('[data-visit-story-kind="review"]').first()).toBeVisible({ timeout: 45_000 });
    await expect(galleryScroll.locator('[data-place-travelogue-card]:not([data-place-travelogue-loading])')).toBeVisible({ timeout: 45_000 });
    await expectGalleryColumnEditorialOrder(page);

    if (process.env.PLACE_REVIEW_CARDS_SHOTS === '1') {
      await page.screenshot({
        path: '/opt/cursor/artifacts/place-gallery-live-layout-prague-1280-loaded.png',
        clip: { x: 0, y: 0, width: 1280, height: 900 },
      });
    }
  });

  test('프라하 390 — 라이브 레이아웃 전 구간 로딩 앵커 안정(모킹)', async ({ page }, testInfo) => {
    test.setTimeout(180_000);
    const REVIEW_DELAY_MS = 2_400;
    const REPORT_DELAY_MS = 3_000;
    const GALLERY_DELAY_MS = 600;
    const SAMPLE_TOTAL_MS = 8_500;
    const MAX_LOADER_SHIFT_PX = 28;
    const MAX_TILE_SHIFT_PX = 0;

    await page.setViewportSize({ width: 390, height: 844 });
    await seedPlaceReviewCountHint(page, 'prague', 1);
    await seedPlaceTravelogueCountHint(page, 'prague', 1);
    await installDelayedPlaceMocks(page, {
      reviewDelayMs: REVIEW_DELAY_MS,
      reportDelayMs: REPORT_DELAY_MS,
      galleryDelayMs: GALLERY_DELAY_MS,
    });

    const galleryScroll = page.locator('[data-place-gallery-scroll]');
    const seriesPromise = captureGalleryLayoutDuringNavigation(
      page,
      '/place/prague?lang=ko',
      { intervalMs: 150, durationMs: SAMPLE_TOTAL_MS },
    );

    await expect(galleryScroll).toBeVisible({ timeout: 60_000 });
    await expect(galleryScroll.locator('[data-visit-stories-loading="true"]')).toBeVisible({ timeout: 20_000 });
    await expectGalleryColumnEditorialOrder(page);

    if (process.env.PLACE_REVIEW_CARDS_SHOTS === '1') {
      await page.screenshot({
        path: '/opt/cursor/artifacts/place-gallery-live-layout-prague-390-skeleton.png',
        clip: { x: 0, y: 0, width: 390, height: 844 },
      });
    }

    const series = await seriesPromise;
    const loaderShift = maxTopRange(series, 'loaderTop');
    const tileShift = maxTopRange(series, 'tileTop');
    expect(loaderShift).not.toBeNull();
    expect(loaderShift).toBeLessThanOrEqual(MAX_LOADER_SHIFT_PX);
    if (tileShift != null) {
      expect(tileShift).toBeLessThanOrEqual(MAX_TILE_SHIFT_PX);
    }

    testInfo.annotations.push({
      type: 'layout-metrics',
      description: `390-live loaderTop range=${loaderShift}px tileTop range=${tileShift ?? 'n/a'}px`,
    });

    await expect(galleryScroll.locator('[data-visit-story-kind="review"]').first()).toBeVisible({ timeout: 45_000 });
    await expectGalleryColumnEditorialOrder(page);

    if (process.env.PLACE_REVIEW_CARDS_SHOTS === '1') {
      await page.screenshot({
        path: '/opt/cursor/artifacts/place-gallery-live-layout-prague-390-loaded.png',
        clip: { x: 0, y: 0, width: 390, height: 844 },
      });
    }
  });

  test('런던 1280 — 리뷰 0건·기행문 1건: 전 구간 로딩·접힘 안정(모킹)', async ({ page }, testInfo) => {
    test.setTimeout(180_000);
    const REVIEW_DELAY_MS = 2_200;
    const REPORT_DELAY_MS = 3_600;
    const GALLERY_DELAY_MS = 600;
    const IMAGE_DELAY_MS = 1_200;
    const SAMPLE_INTERVAL_MS = 150;
    const SAMPLE_MAX_MS = 60_000;
    const SAMPLE_SETTLE_AFTER_LOADER_MS = 1_500;
    const MAX_WHOLE_LOAD_SHIFT_PX = 80;
    const MAX_STORY_COLLAPSE_SHIFT_PX = 80;

    await page.setViewportSize({ width: 1280, height: 900 });
    await seedPlaceReviewCountHint(page, 'london', 0);
    await seedPlaceTravelogueCountHint(page, 'london', 1);
    await installDelayedPlaceMocks(page, {
      reviewDelayMs: REVIEW_DELAY_MS,
      reportDelayMs: REPORT_DELAY_MS,
      galleryDelayMs: GALLERY_DELAY_MS,
      countProbeDelayMs: COLD_COUNT_PROBE_DELAY_MS,
      imageDelayMs: IMAGE_DELAY_MS,
      emptyReviewSlugs: ['london'],
    });

    const galleryScroll = page.locator('[data-place-gallery-scroll]');
    const seriesPromise = captureGalleryLayoutDuringNavigationUntilLoaderSettled(
      page,
      '/place/london?lang=ko',
      {
        intervalMs: SAMPLE_INTERVAL_MS,
        maxTotalMs: SAMPLE_MAX_MS,
        settleMsAfterLoaderGone: SAMPLE_SETTLE_AFTER_LOADER_MS,
      },
    );

    await expect(galleryScroll).toBeVisible({ timeout: 60_000 });

    const series = await seriesPromise;
    const hadSkeleton = series.some(
      (row) => row.visitStorySkeleton
        || row.storiesLoading
        || row.storiesInGallery
        || row.travelogueSkeleton
        || row.travelogueLoading,
    );
    expect(hadSkeleton).toBe(true);

    const loaderShift = maxTopRange(series, 'loaderTop');
    const tileShift = maxTopRange(series, 'tileTop');
    expect(loaderShift).not.toBeNull();
    expect(loaderShift).toBeLessThanOrEqual(MAX_WHOLE_LOAD_SHIFT_PX);
    if (tileShift != null) {
      expect(tileShift).toBeLessThanOrEqual(MAX_WHOLE_LOAD_SHIFT_PX);
    }
    expectNoVisitStorySkeletonHeightAlternation(series, { forbidCardsVariant: true });

    await expect(galleryScroll.locator('[data-visit-stories]')).toHaveCount(0, { timeout: 45_000 });
    await expect(galleryScroll.locator('[data-place-travelogue-card]:not([data-place-travelogue-loading])')).toBeVisible({ timeout: 45_000 });

    const gridShiftAfterAppear = maxLayoutShiftAfterGridFirstAppears(series);
    expect(gridShiftAfterAppear).not.toBeNull();
    // 12/5 owner: London 0-review — 스토리 스켈레톤 접힘이 그리드에 닿지 않음(앱 게이트)
    expect(gridShiftAfterAppear).toBeLessThanOrEqual(0);

    testInfo.annotations.push({
      type: 'layout-metrics',
      description: `london-1280-0-review loaderTop range=${loaderShift}px tileTop range=${tileShift ?? 'n/a'}px gridAfterAppear shift=${gridShiftAfterAppear}px skeletonVariants=${[...new Set(visitStorySkeletonVariantsDuringLoad(series))].join('|') || 'none'}`,
    });
  });

  test('런던 390 — 리뷰 0건·기행문 1건: 전 구간 첫 사진·로더 안정(모킹)', async ({ page }, testInfo) => {
    test.setTimeout(180_000);
    const REVIEW_DELAY_MS = 2_200;
    const REPORT_DELAY_MS = 3_600;
    const SAMPLE_TOTAL_MS = 8_500;
    const MAX_WHOLE_LOAD_SHIFT_PX = 80;

    await page.setViewportSize({ width: 390, height: 844 });
    await seedPlaceReviewCountHint(page, 'london', 0);
    await seedPlaceTravelogueCountHint(page, 'london', 1);
    await installDelayedPlaceMocks(page, {
      reviewDelayMs: REVIEW_DELAY_MS,
      reportDelayMs: REPORT_DELAY_MS,
      emptyReviewSlugs: ['london'],
    });

    const galleryScroll = page.locator('[data-place-gallery-scroll]');
    const seriesPromise = captureGalleryLayoutDuringNavigation(
      page,
      '/place/london?lang=ko',
      { intervalMs: 150, durationMs: SAMPLE_TOTAL_MS },
    );

    await expect(galleryScroll).toBeVisible({ timeout: 60_000 });

    const series = await seriesPromise;
    const loaderShift = maxTopRange(series, 'loaderTop');
    const tileShift = maxTopRange(series, 'tileTop');
    expect(loaderShift).not.toBeNull();
    expect(loaderShift).toBeLessThanOrEqual(MAX_WHOLE_LOAD_SHIFT_PX);
    if (tileShift != null) {
      expect(tileShift).toBeLessThanOrEqual(MAX_WHOLE_LOAD_SHIFT_PX);
    }
    expectNoVisitStorySkeletonHeightAlternation(series, { forbidCardsVariant: true });

    const gridShiftAfterAppear = maxLayoutShiftAfterGridFirstAppears(series);
    expect(gridShiftAfterAppear).not.toBeNull();
    expect(gridShiftAfterAppear).toBeLessThanOrEqual(0);

    testInfo.annotations.push({
      type: 'layout-metrics',
      description: `london-390-0-review loaderTop range=${loaderShift}px tileTop range=${tileShift ?? 'n/a'}px gridAfterAppear shift=${gridShiftAfterAppear}px skeletonVariants=${[...new Set(visitStorySkeletonVariantsDuringLoad(series))].join('|') || 'none'}`,
    });

    await expect(galleryScroll.locator('[data-visit-stories]')).toHaveCount(0, { timeout: 45_000 });
    await expect(galleryScroll.locator('[data-place-travelogue-card]:not([data-place-travelogue-loading])')).toBeVisible({ timeout: 45_000 });
  });

  test('순천만 1280 — 1리뷰·0기행문: 첫 사진·기행문 스켈레톤 안정(모킹)', async ({ page }, testInfo) => {
    test.setTimeout(180_000);
    const REVIEW_DELAY_MS = 2_200;
    const REPORT_DELAY_MS = 3_400;
    const SAMPLE_TOTAL_MS = 8_500;
    const MAX_SHIFT_PX = 80;

    await page.setViewportSize({ width: 1280, height: 900 });
    await seedPlaceReviewCountHint(page, 'suncheon-bay-wetland', 1);
    await seedPlaceTravelogueCountHint(page, 'suncheon-bay-wetland', 0);
    await installDelayedPlaceMocks(page, {
      reviewDelayMs: REVIEW_DELAY_MS,
      reportDelayMs: REPORT_DELAY_MS,
      galleryRow: SUNCHEON_GALLERY_ROW,
    });

    const galleryScroll = page.locator('[data-place-gallery-scroll]');
    const seriesPromise = captureGalleryLayoutDuringNavigation(
      page,
      '/place/suncheon-bay-wetland?lang=ko',
      { intervalMs: 150, durationMs: SAMPLE_TOTAL_MS },
    );

    await expect(galleryScroll).toBeVisible({ timeout: 60_000 });
    const series = await seriesPromise;
    const loaderShift = maxTopRange(series, 'loaderTop');
    const tileShift = maxTopRange(series, 'tileTop');
    expect(loaderShift).not.toBeNull();
    expect(loaderShift).toBeLessThanOrEqual(MAX_SHIFT_PX);
    if (tileShift != null) {
      expect(tileShift).toBeLessThanOrEqual(MAX_SHIFT_PX);
    }
    expectNoTravelogueSkeletonHeightAlternation(series);
    expect(series.some((row) => row.travelogueSkeletonVariant === 'card')).toBe(false);

    testInfo.annotations.push({
      type: 'layout-metrics',
      description: `suncheon-1280 loaderTop range=${loaderShift}px tileTop range=${tileShift ?? 'n/a'}px`,
    });

    await expect(galleryScroll.locator('[data-place-travelogue-loading="true"]')).toHaveCount(0, { timeout: 45_000 });
    await expect(galleryScroll.locator('[data-place-travelogue-card]')).toHaveCount(0);
    await expect(galleryScroll.locator('[data-visit-story-kind="review"]').first()).toBeVisible({ timeout: 45_000 });
  });

  test('순천만 390 — 1리뷰·0기행문: 첫 사진 안정(모킹)', async ({ page }, testInfo) => {
    test.setTimeout(180_000);
    const REVIEW_DELAY_MS = 2_200;
    const REPORT_DELAY_MS = 3_400;
    const GALLERY_DELAY_MS = 600;
    const SAMPLE_TOTAL_MS = 11_000;
    const MAX_SHIFT_PX = 80;

    await page.setViewportSize({ width: 390, height: 844 });
    await seedPlaceReviewCountHint(page, 'suncheon-bay-wetland', 1);
    await seedPlaceTravelogueCountHint(page, 'suncheon-bay-wetland', 0);
    await installDelayedPlaceMocks(page, {
      reviewDelayMs: REVIEW_DELAY_MS,
      reportDelayMs: REPORT_DELAY_MS,
      galleryDelayMs: GALLERY_DELAY_MS,
      galleryRow: SUNCHEON_GALLERY_ROW,
    });

    const galleryScroll = page.locator('[data-place-gallery-scroll]');
    const seriesPromise = captureGalleryLayoutDuringNavigation(
      page,
      '/place/suncheon-bay-wetland?lang=ko',
      { intervalMs: 150, durationMs: SAMPLE_TOTAL_MS },
    );

    await expect(galleryScroll).toBeVisible({ timeout: 60_000 });
    const series = await seriesPromise;
    const tileShift = maxTopRange(series, 'tileTop');
    const loaderShift = maxTopRange(series, 'loaderTop');
    expect(loaderShift).not.toBeNull();
    expect(loaderShift).toBeLessThanOrEqual(MAX_SHIFT_PX);
    if (tileShift != null) {
      expect(tileShift).toBeLessThanOrEqual(MAX_SHIFT_PX);
    }
    expectNoTravelogueSkeletonHeightAlternation(series);

    testInfo.annotations.push({
      type: 'layout-metrics',
      description: `suncheon-390 tileTop range=${tileShift}px loaderTop range=${loaderShift ?? 'n/a'}px`,
    });
  });

  test('암스테르담 1280 — generic 0리뷰(런던 아님): 카드 스켈레톤 없음·로더 안정(모킹)', async ({ page }, testInfo) => {
    test.setTimeout(180_000);
    const REVIEW_DELAY_MS = 2_200;
    const REPORT_DELAY_MS = 3_200;
    const SAMPLE_TOTAL_MS = 8_000;
    const MAX_SHIFT_PX = 80;

    await page.setViewportSize({ width: 1280, height: 900 });
    await seedPlaceReviewCountHint(page, 'amsterdam', 0);
    await seedPlaceTravelogueCountHint(page, 'amsterdam', 0);
    await installDelayedPlaceMocks(page, {
      reviewDelayMs: REVIEW_DELAY_MS,
      reportDelayMs: REPORT_DELAY_MS,
      emptyReviewSlugs: ['amsterdam'],
    });

    const seriesPromise = captureGalleryLayoutDuringNavigation(
      page,
      '/place/amsterdam?lang=ko',
      { intervalMs: 150, durationMs: SAMPLE_TOTAL_MS },
    );

    await expect(page.locator('[data-place-gallery-scroll]')).toBeVisible({ timeout: 60_000 });
    const series = await seriesPromise;
    expectNoVisitStorySkeletonHeightAlternation(series, { forbidCardsVariant: true });
    const loaderShift = maxTopRange(series, 'loaderTop');
    expect(loaderShift).not.toBeNull();
    expect(loaderShift).toBeLessThanOrEqual(MAX_SHIFT_PX);
    const gridShiftAfterAppear = maxLayoutShiftAfterGridFirstAppears(series);
    if (gridShiftAfterAppear != null) {
      expect(gridShiftAfterAppear).toBeLessThanOrEqual(0);
    }

    testInfo.annotations.push({
      type: 'layout-metrics',
      description: `amsterdam-1280-0-review loaderTop range=${loaderShift}px gridAfterAppear shift=${gridShiftAfterAppear ?? 'n/a'}px variants=${[...new Set(visitStorySkeletonVariantsDuringLoad(series))].join('|') || 'none'}`,
    });

    await expect(page.locator('[data-visit-stories]')).toHaveCount(0, { timeout: 45_000 });
  });

  const COLD_COUNT_PROBE_DELAY_MS = 1_500;
  const COLD_SAMPLE_TOTAL_MS = 9_500;

  test('cold 캐시 — 프라하 1280 loader·첫 사진 안정(프로브 1.5s)', async ({ page }, testInfo) => {
    test.setTimeout(180_000);
    const probeCounters = { reviewCountGets: 0 };
    await clearPlaceCountCaches(page);
    await page.setViewportSize({ width: 1280, height: 900 });
    await installDelayedPlaceMocks(page, {
      reviewDelayMs: 2_800,
      reportDelayMs: 3_400,
      countProbeDelayMs: COLD_COUNT_PROBE_DELAY_MS,
      galleryDelayMs: 600,
      galleryRow: PRAGUE_GALLERY_MANY_ROW,
      probeCounters,
    });
    const seriesPromise = captureGalleryLayoutDuringNavigation(
      page,
      '/place/prague?lang=ko',
      { intervalMs: 150, durationMs: COLD_SAMPLE_TOTAL_MS },
    );
    await expect(page.locator('[data-place-gallery-scroll]')).toBeVisible({ timeout: 60_000 });
    const series = await seriesPromise;
    const loaderShift = maxTopRange(series, 'loaderTop');
    const tileShift = maxTopRange(series, 'tileTop');
    const gridShiftAfterAppear = maxLayoutShiftAfterGridFirstAppears(series);
    expect(probeCounters.reviewCountGets).toBe(1);
    expect(loaderShift).not.toBeNull();
    expect(loaderShift).toBeLessThanOrEqual(28);
    if (tileShift != null) expect(tileShift).toBeLessThanOrEqual(0);
    expect(gridShiftAfterAppear).not.toBeNull();
    expect(gridShiftAfterAppear).toBeLessThanOrEqual(0);
    testInfo.annotations.push({
      type: 'layout-metrics',
      description: `cold-prague-1280 loaderTop range=${loaderShift}px tileTop range=${tileShift ?? 'n/a'}px gridAfterAppear shift=${gridShiftAfterAppear}px reviewProbeGets=${probeCounters.reviewCountGets}`,
    });
  });

  test('cold 캐시 — 프라하 390 loader 안정(프로브 1.5s)', async ({ page }, testInfo) => {
    test.setTimeout(180_000);
    const probeCounters = { reviewCountGets: 0 };
    await clearPlaceCountCaches(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await installDelayedPlaceMocks(page, {
      reviewDelayMs: 2_400,
      reportDelayMs: 3_000,
      countProbeDelayMs: COLD_COUNT_PROBE_DELAY_MS,
      galleryDelayMs: 600,
      galleryRow: PRAGUE_GALLERY_MANY_ROW,
      probeCounters,
    });
    const seriesPromise = captureGalleryLayoutDuringNavigation(
      page,
      '/place/prague?lang=ko',
      { intervalMs: 150, durationMs: 8_500 },
    );
    await expect(page.locator('[data-place-gallery-scroll]')).toBeVisible({ timeout: 60_000 });
    const series = await seriesPromise;
    const loaderShift = maxTopRange(series, 'loaderTop');
    const gridShiftAfterAppear = maxLayoutShiftAfterGridFirstAppears(series);
    expect(probeCounters.reviewCountGets).toBe(1);
    expect(loaderShift).not.toBeNull();
    expect(loaderShift).toBeLessThanOrEqual(28);
    expect(gridShiftAfterAppear).not.toBeNull();
    expect(gridShiftAfterAppear).toBeLessThanOrEqual(0);
    testInfo.annotations.push({
      type: 'layout-metrics',
      description: `cold-prague-390 loaderTop range=${loaderShift}px gridAfterAppear shift=${gridShiftAfterAppear}px reviewProbeGets=${probeCounters.reviewCountGets}`,
    });
  });

  test('cold 캐시 — 런던 1280 0리뷰·기행문(프로브 1.5s)', async ({ page }, testInfo) => {
    test.setTimeout(180_000);
    const probeCounters = { reviewCountGets: 0 };
    await clearPlaceCountCaches(page);
    await page.setViewportSize({ width: 1280, height: 900 });
    await installDelayedPlaceMocks(page, {
      reviewDelayMs: 2_200,
      reportDelayMs: 3_600,
      countProbeDelayMs: COLD_COUNT_PROBE_DELAY_MS,
      emptyReviewSlugs: ['london'],
      probeCounters,
    });
    const seriesPromise = captureGalleryLayoutDuringNavigation(
      page,
      '/place/london?lang=ko',
      { intervalMs: 150, durationMs: COLD_SAMPLE_TOTAL_MS },
    );
    await expect(page.locator('[data-place-gallery-scroll]')).toBeVisible({ timeout: 60_000 });
    const series = await seriesPromise;
    expect(probeCounters.reviewCountGets).toBe(1);
    const hadSkeleton = series.some(
      (row) => row.visitStorySkeleton
        || row.storiesLoading
        || row.storiesInGallery
        || row.travelogueSkeleton
        || row.travelogueLoading,
    );
    expect(hadSkeleton).toBe(true);
    expectNoVisitStorySkeletonHeightAlternation(series, { forbidCardsVariant: true });
    expectNoTravelogueSkeletonHeightAlternation(series);
    const loaderShift = maxTopRange(series, 'loaderTop');
    const gridShiftAfterAppear = maxLayoutShiftAfterGridFirstAppears(series);
    expect(loaderShift).toBeLessThanOrEqual(80);
    expect(gridShiftAfterAppear).not.toBeNull();
    expect(gridShiftAfterAppear).toBeLessThanOrEqual(0);
    testInfo.annotations.push({
      type: 'layout-metrics',
      description: `cold-london-1280 loaderTop range=${loaderShift}px gridAfterAppear shift=${gridShiftAfterAppear}px reviewProbeGets=${probeCounters.reviewCountGets}`,
    });
  });

  test('cold 캐시 — 런던 390 0리뷰(프로브 1.5s)', async ({ page }, testInfo) => {
    test.setTimeout(180_000);
    const probeCounters = { reviewCountGets: 0 };
    await clearPlaceCountCaches(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await installDelayedPlaceMocks(page, {
      reviewDelayMs: 2_200,
      reportDelayMs: 3_600,
      countProbeDelayMs: COLD_COUNT_PROBE_DELAY_MS,
      emptyReviewSlugs: ['london'],
      probeCounters,
    });
    const seriesPromise = captureGalleryLayoutDuringNavigation(
      page,
      '/place/london?lang=ko',
      { intervalMs: 150, durationMs: 8_500 },
    );
    await expect(page.locator('[data-place-gallery-scroll]')).toBeVisible({ timeout: 60_000 });
    const series = await seriesPromise;
    expect(probeCounters.reviewCountGets).toBe(1);
    expectNoVisitStorySkeletonHeightAlternation(series, { forbidCardsVariant: true });
    const loaderShift = maxTopRange(series, 'loaderTop');
    const gridShiftAfterAppear = maxLayoutShiftAfterGridFirstAppears(series);
    expect(loaderShift).toBeLessThanOrEqual(80);
    expect(gridShiftAfterAppear).not.toBeNull();
    expect(gridShiftAfterAppear).toBeLessThanOrEqual(0);
    testInfo.annotations.push({
      type: 'layout-metrics',
      description: `cold-london-390 loaderTop range=${loaderShift}px gridAfterAppear shift=${gridShiftAfterAppear}px reviewProbeGets=${probeCounters.reviewCountGets}`,
    });
  });

  test('cold 캐시 — 순천만 1280 0기행문(프로브 1.5s)', async ({ page }, testInfo) => {
    test.setTimeout(180_000);
    const probeCounters = { reviewCountGets: 0 };
    await clearPlaceCountCaches(page);
    await page.setViewportSize({ width: 1280, height: 900 });
    await installDelayedPlaceMocks(page, {
      reviewDelayMs: 2_200,
      reportDelayMs: 3_400,
      countProbeDelayMs: COLD_COUNT_PROBE_DELAY_MS,
      galleryRow: SUNCHEON_GALLERY_ROW,
      probeCounters,
    });
    const seriesPromise = captureGalleryLayoutDuringNavigation(
      page,
      '/place/suncheon-bay-wetland?lang=ko',
      { intervalMs: 150, durationMs: COLD_SAMPLE_TOTAL_MS },
    );
    await expect(page.locator('[data-place-gallery-scroll]')).toBeVisible({ timeout: 60_000 });
    const series = await seriesPromise;
    expect(probeCounters.reviewCountGets).toBe(1);
    expectNoTravelogueSkeletonHeightAlternation(series);
    expect(series.some((row) => row.travelogueSkeletonVariant === 'card')).toBe(false);
    const loaderShift = maxTopRange(series, 'loaderTop');
    const tileShift = maxTopRange(series, 'tileTop');
    const gridShiftAfterAppear = maxLayoutShiftAfterGridFirstAppears(series);
    expect(loaderShift).toBeLessThanOrEqual(80);
    if (tileShift != null) expect(tileShift).toBeLessThanOrEqual(0);
    if (gridShiftAfterAppear != null) expect(gridShiftAfterAppear).toBeLessThanOrEqual(0);
    testInfo.annotations.push({
      type: 'layout-metrics',
      description: `cold-suncheon-1280 loaderTop range=${loaderShift}px tileTop range=${tileShift ?? 'n/a'}px gridAfterAppear shift=${gridShiftAfterAppear ?? 'n/a'}px reviewProbeGets=${probeCounters.reviewCountGets}`,
    });
  });

  test('cold 캐시 — 순천만 390 0기행문(프로브 1.5s)', async ({ page }, testInfo) => {
    test.setTimeout(180_000);
    const probeCounters = { reviewCountGets: 0 };
    await clearPlaceCountCaches(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await installDelayedPlaceMocks(page, {
      reviewDelayMs: 2_200,
      reportDelayMs: 3_400,
      countProbeDelayMs: COLD_COUNT_PROBE_DELAY_MS,
      galleryDelayMs: 600,
      galleryRow: SUNCHEON_GALLERY_ROW,
      probeCounters,
    });
    const seriesPromise = captureGalleryLayoutDuringNavigation(
      page,
      '/place/suncheon-bay-wetland?lang=ko',
      { intervalMs: 150, durationMs: 11_000 },
    );
    await expect(page.locator('[data-place-gallery-scroll]')).toBeVisible({ timeout: 60_000 });
    const series = await seriesPromise;
    expect(probeCounters.reviewCountGets).toBe(1);
    expectNoTravelogueSkeletonHeightAlternation(series);
    const loaderShift = maxTopRange(series, 'loaderTop');
    const gridShiftAfterAppear = maxLayoutShiftAfterGridFirstAppears(series);
    expect(loaderShift).toBeLessThanOrEqual(80);
    if (gridShiftAfterAppear != null) expect(gridShiftAfterAppear).toBeLessThanOrEqual(0);
    testInfo.annotations.push({
      type: 'layout-metrics',
      description: `cold-suncheon-390 loaderTop range=${loaderShift}px gridAfterAppear shift=${gridShiftAfterAppear ?? 'n/a'}px reviewProbeGets=${probeCounters.reviewCountGets}`,
    });
  });

  test('프라하 390 — 갤러리 열 순서: 다녀온 이야기 → 기행문 → 사진(모킹)', async ({ page }, testInfo) => {
    test.setTimeout(180_000);
    const IMAGE_DELAY_MS = 4_500;
    const MAX_TILE_SHIFT_PX = 0;
    const MAX_SCENARIO_CLS = 0.1;

    await page.setViewportSize({ width: 390, height: 844 });
    await clearPlaceCountCaches(page);
    await installLayoutShiftObserver(page);
    await seedPlaceReviewCountHint(page, 'prague', 1);
    await seedPlaceTravelogueCountHint(page, 'prague', 1);
    await installDelayedPlaceMocks(page, {
      reviewDelayMs: 2_400,
      reportDelayMs: 3_000,
      galleryDelayMs: 500,
      imageDelayMs: IMAGE_DELAY_MS,
      galleryRow: PRAGUE_GALLERY_MANY_ROW,
    });

    const galleryScroll = page.locator('[data-place-gallery-scroll]');
    const seriesPromise = captureGalleryLayoutDuringNavigation(
      page,
      '/place/prague?lang=ko',
      { intervalMs: 150, durationMs: 9_000 },
    );

    await expect(galleryScroll).toBeVisible({ timeout: 60_000 });
    await expect(galleryScroll.locator('[data-visit-stories-loading="true"]')).toBeVisible({ timeout: 20_000 });
    await expect(galleryScroll.locator('[data-place-travelogue-loading="true"]')).toBeVisible({ timeout: 20_000 });
    await expectGalleryColumnEditorialOrder(page);

    const series = await seriesPromise;
    const gridShiftAfterAppear = maxLayoutShiftAfterGridFirstAppears(series);
    if (gridShiftAfterAppear != null) {
      expect(gridShiftAfterAppear).toBeLessThanOrEqual(MAX_TILE_SHIFT_PX);
    }

    await expect(galleryScroll.locator('[data-visit-story-kind="review"]').first()).toBeVisible({ timeout: 45_000 });
    await expect(galleryScroll.locator('[data-place-travelogue-card]:not([data-place-travelogue-loading])')).toBeVisible({ timeout: 45_000 });
    await expectGalleryColumnEditorialOrder(page);

    const cls = await page.evaluate(() => Number(window.__gateoCls) || 0);
    expect(cls).toBeLessThan(MAX_SCENARIO_CLS);

    testInfo.annotations.push({
      type: 'layout-metrics',
      description: `prague-390-column-order gridAfterAppear shift=${gridShiftAfterAppear ?? 'n/a'}px cls=${cls.toFixed(4)}`,
    });
  });

  test('프라하 1280 — 갤러리 열 순서: 다녀온 이야기 → 기행문 → 사진(모킹)', async ({ page }, testInfo) => {
    test.setTimeout(180_000);
    const IMAGE_DELAY_MS = 4_500;
    const MAX_TILE_SHIFT_PX = 0;
    const MAX_SCENARIO_CLS = 0.1;

    await page.setViewportSize({ width: 1280, height: 900 });
    await clearPlaceCountCaches(page);
    await installLayoutShiftObserver(page);
    await seedPlaceReviewCountHint(page, 'prague', 1);
    await seedPlaceTravelogueCountHint(page, 'prague', 1);
    await installDelayedPlaceMocks(page, {
      reviewDelayMs: 2_600,
      reportDelayMs: 3_200,
      galleryDelayMs: 500,
      imageDelayMs: IMAGE_DELAY_MS,
      galleryRow: PRAGUE_GALLERY_MANY_ROW,
    });

    const galleryScroll = page.locator('[data-place-gallery-scroll]');
    const seriesPromise = captureGalleryLayoutDuringNavigation(
      page,
      '/place/prague?lang=ko',
      { intervalMs: 150, durationMs: 9_500 },
    );

    await expect(galleryScroll).toBeVisible({ timeout: 60_000 });
    await expect(galleryScroll.locator('[data-visit-stories-loading="true"]')).toBeVisible({ timeout: 20_000 });
    await expect(galleryScroll.locator('[data-place-travelogue-loading="true"]')).toBeVisible({ timeout: 20_000 });
    await expectGalleryColumnEditorialOrder(page);

    const series = await seriesPromise;
    const gridShiftAfterAppear = maxLayoutShiftAfterGridFirstAppears(series);
    if (gridShiftAfterAppear != null) {
      expect(gridShiftAfterAppear).toBeLessThanOrEqual(MAX_TILE_SHIFT_PX);
    }

    await expect(galleryScroll.locator('[data-visit-story-kind="review"]').first()).toBeVisible({ timeout: 45_000 });
    await expect(galleryScroll.locator('[data-place-travelogue-card]:not([data-place-travelogue-loading])')).toBeVisible({ timeout: 45_000 });
    await expectGalleryColumnEditorialOrder(page);

    const cls = await page.evaluate(() => Number(window.__gateoCls) || 0);
    expect(cls).toBeLessThan(MAX_SCENARIO_CLS);

    testInfo.annotations.push({
      type: 'layout-metrics',
      description: `prague-1280-column-order gridAfterAppear shift=${gridShiftAfterAppear ?? 'n/a'}px cls=${cls.toFixed(4)}`,
    });
  });

  test('마라케시 1280 — 갤러리 순서·로컬하루 1건·사진 로드 후(모킹)', async ({ page }, testInfo) => {
    test.setTimeout(180_000);
    const shotsDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'qa', 'place-summary-review-regression');
    const IMAGE_DELAY_MS = 2_000;

    await page.setViewportSize({ width: 1280, height: 900 });
    await clearPlaceCountCaches(page);
    await seedPlaceReviewCountHint(page, 'marrakech', 1);
    await seedPlaceTravelogueCountHint(page, 'marrakech', 0);
    await installDelayedPlaceMocks(page, {
      reviewDelayMs: 1_800,
      reportDelayMs: 2_400,
      galleryDelayMs: 400,
      imageDelayMs: IMAGE_DELAY_MS,
      galleryRow: MARRAKECH_GALLERY_ROW,
    });
    await registerPlaceStatsGalleryMock(page, MARRAKECH_GALLERY_ROW, 400);

    const galleryScroll = page.locator('[data-place-gallery-scroll]');
    await page.goto('/place/marrakech?lang=ko', { waitUntil: 'domcontentloaded', timeout: 90_000 });
    await expect(galleryScroll).toBeVisible({ timeout: 60_000 });
    await expect(galleryScroll.locator('[data-visit-stories-loading="true"]')).toBeVisible({ timeout: 20_000 });
    await expect(galleryScroll.getByText(/로컬하루/).first()).toBeVisible({ timeout: 45_000 });
    await expect(galleryScroll.locator('[data-visit-story-kind="review"]').first()).toBeVisible({
      timeout: 45_000,
    });
    await expectStoriesReviewAbovePhotoGrid(page);
    await expect(galleryScroll.locator('[data-place-gallery-loading-status]')).toHaveCount(0, {
      timeout: 60_000,
    });
    await expect(galleryScroll.locator('img[alt^="place-img"]').first()).toBeVisible({ timeout: 60_000 });

    await page.screenshot({
      path: join(shotsDir, 'marrakech-gallery-1280-loaded.png'),
      clip: { x: 0, y: 0, width: 1280, height: 900 },
    });

    testInfo.annotations.push({ type: 'qa-shot', description: 'marrakech-gallery-1280-loaded.png' });
  });

  test('마라케시 390 — 갤러리 순서·로컬하루 1건·사진 로드 후(모킹)', async ({ page }, testInfo) => {
    test.setTimeout(180_000);
    const shotsDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'qa', 'place-summary-review-regression');
    const IMAGE_DELAY_MS = 2_000;

    await page.setViewportSize({ width: 390, height: 844 });
    await clearPlaceCountCaches(page);
    await seedPlaceReviewCountHint(page, 'marrakech', 1);
    await seedPlaceTravelogueCountHint(page, 'marrakech', 0);
    await installDelayedPlaceMocks(page, {
      reviewDelayMs: 1_800,
      reportDelayMs: 2_400,
      galleryDelayMs: 400,
      imageDelayMs: IMAGE_DELAY_MS,
      galleryRow: MARRAKECH_GALLERY_ROW,
    });
    await registerPlaceStatsGalleryMock(page, MARRAKECH_GALLERY_ROW, 400);

    const galleryScroll = page.locator('[data-place-gallery-scroll]');
    await page.goto('/place/marrakech?lang=ko', { waitUntil: 'domcontentloaded', timeout: 90_000 });
    await expect(galleryScroll).toBeVisible({ timeout: 60_000 });
    await expect(page.locator('[data-place-gallery-mobile-overview]')).toBeVisible({ timeout: 45_000 });
    await expect(galleryScroll.locator('[data-visit-stories-loading="true"]')).toBeVisible({ timeout: 20_000 });
    await expect(galleryScroll.getByText(/로컬하루/).first()).toBeVisible({ timeout: 45_000 });
    const sectionOrder = await page.evaluate(() => {
      const scroller = document.querySelector('[data-place-gallery-scroll]');
      const overview = document.querySelector('[data-place-gallery-mobile-overview]');
      const stories = scroller?.querySelector('[data-visit-stories]');
      const grid = scroller?.querySelector('[data-place-gallery-photo-grid]');
      if (!overview || !stories || !grid) return { ok: false };
      const top = (el) => el.getBoundingClientRect().top;
      return { ok: top(overview) < top(stories) && top(stories) < top(grid) };
    });
    expect(sectionOrder.ok).toBe(true);
    await expectStoriesReviewAbovePhotoGrid(page);
    await expect(galleryScroll.locator('[data-place-gallery-loading-status]')).toHaveCount(0, {
      timeout: 60_000,
    });
    await expect(galleryScroll.locator('img[alt^="place-img"]').first()).toBeVisible({ timeout: 60_000 });

    await page.screenshot({
      path: join(shotsDir, 'marrakech-gallery-390-loaded.png'),
      clip: { x: 0, y: 0, width: 390, height: 844 },
    });

    testInfo.annotations.push({ type: 'qa-shot', description: 'marrakech-gallery-390-loaded.png' });
  });

  test('cold 캐시 — 암스테르담 1280 generic 0리뷰(프로브 1.5s)', async ({ page }, testInfo) => {
    test.setTimeout(180_000);
    const probeCounters = { reviewCountGets: 0 };
    await clearPlaceCountCaches(page);
    await page.setViewportSize({ width: 1280, height: 900 });
    await installDelayedPlaceMocks(page, {
      reviewDelayMs: 2_200,
      reportDelayMs: 3_200,
      countProbeDelayMs: COLD_COUNT_PROBE_DELAY_MS,
      emptyReviewSlugs: ['amsterdam'],
      probeCounters,
    });
    const seriesPromise = captureGalleryLayoutDuringNavigation(
      page,
      '/place/amsterdam?lang=ko',
      { intervalMs: 150, durationMs: COLD_SAMPLE_TOTAL_MS },
    );
    await expect(page.locator('[data-place-gallery-scroll]')).toBeVisible({ timeout: 60_000 });
    const series = await seriesPromise;
    expect(probeCounters.reviewCountGets).toBe(1);
    expectNoVisitStorySkeletonHeightAlternation(series, { forbidCardsVariant: true });
    const loaderShift = maxTopRange(series, 'loaderTop');
    const gridShiftAfterAppear = maxLayoutShiftAfterGridFirstAppears(series);
    expect(loaderShift).toBeLessThanOrEqual(80);
    if (gridShiftAfterAppear != null) expect(gridShiftAfterAppear).toBeLessThanOrEqual(0);
    testInfo.annotations.push({
      type: 'layout-metrics',
      description: `cold-amsterdam-1280 loaderTop range=${loaderShift}px gridAfterAppear shift=${gridShiftAfterAppear ?? 'n/a'}px reviewProbeGets=${probeCounters.reviewCountGets}`,
    });
  });
});