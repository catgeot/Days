#!/usr/bin/env node
/**
 * 길찾기 step1 QA captures (preview).
 * 선행: npm run build && npx vite preview --host 127.0.0.1 --port 4173
 */
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { buildDirectionsUrl } from '../src/utils/placeDirectionsUrl.js';

const BASE = process.env.PLAYWRIGHT_BASE_URL || 'https://127.0.0.1:4173';
const OUT = process.env.GMAPS_DIRECTIONS_OUT || '/opt/cursor/artifacts';

const KHAO_LAK_HREF = buildDirectionsUrl({
  lat: 8.6475,
  lng: 98.2483,
  name: '카오락',
  country: '태국',
});
const SAHA_DADAEPO_HREF = buildDirectionsUrl({
  lat: 35.0475,
  lng: 128.9655,
  name: '사하 다대포해수욕장',
  country: '대한민국',
});

const KHAO_LAK_REVIEW = {
  id: 'e2e-khao-lak-cafe-place-link',
  place_slug: 'khao-lak',
  content: null,
  content_blocks: [
    {
      type: 'text',
      text: [
        '낭통 해변 근처 카페에서 쉬었어요.',
        '오전에는 해변 산책, 오후엔 로컬 카페에서 브루를 마셨습니다.',
        '비가 올 뻔했지만 저녁엔 맑아져서 노을이 예뻤어요.',
        '다음에는 시미란 당일투어 전날 숙소로도 괜찮을 것 같아요.',
      ].join('\n'),
    },
    {
      type: 'place',
      slug: 'khao-lak',
      name: '낭통 해변 카페',
      lat: 8.648986,
      lng: 98.2462864,
      country: '태국',
      suffix: '영업시간·후기',
    },
  ],
  persona_label: '카페 후기',
  is_public: true,
  is_editorial: false,
  images: [],
  created_at: '2026-12-01T08:00:00Z',
  rating: 5,
  user_id: 'e2e-khao-cafe-user',
  user: { id: 'e2e-khao-cafe-user', display_name: 'GATEO', avatar_url: null },
  likes: [],
};

async function installReviewMock(page) {
  await page.route(/\/rest\/v1\/place_reviews/i, async (route) => {
    const url = new URL(route.request().url());
    const slugParam = url.searchParams.get('place_slug');
    const slug = slugParam ? slugParam.replace(/^eq\./, '') : '';
    const body = slug === 'khao-lak' ? [KHAO_LAK_REVIEW] : [];
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(body),
    });
  });
}

/** @param {import('playwright').Page} page */
async function scrollPlaceLinkIntoView(page) {
  const placeLink = page.locator('[data-review-place-link]').first();
  await placeLink.waitFor({ state: 'visible', timeout: 120_000 });

  const expand = page.locator('[data-review-expand-toggle]').first();
  if (await expand.isVisible().catch(() => false)) {
    const expanded = await expand.getAttribute('aria-expanded');
    if (expanded !== 'true') {
      await expand.click();
      await page.waitForTimeout(400);
    }
  }

  await placeLink.evaluate((el) => {
    let node = el;
    while (node && node !== document.body) {
      const style = window.getComputedStyle(node);
      const oy = style.overflowY;
      if (/(auto|scroll|overlay)/.test(oy) && node.scrollHeight > node.clientHeight + 4) {
        const rect = el.getBoundingClientRect();
        const parent = node.getBoundingClientRect();
        const delta = rect.top - parent.top - parent.height / 2 + rect.height / 2;
        node.scrollTop += delta;
        break;
      }
      node = node.parentElement;
    }
    el.scrollIntoView({ block: 'center', inline: 'nearest' });
  });
  await page.waitForTimeout(500);
  return placeLink;
}

/** @param {import('playwright').Locator} locator */
async function shotLocator(locator, fileName, padding = 16) {
  const box = await locator.boundingBox();
  if (!box) throw new Error(`no bounding box: ${fileName}`);
  await locator.page().screenshot({
    path: join(OUT, fileName),
    clip: {
      x: Math.max(0, box.x - padding),
      y: Math.max(0, box.y - padding),
      width: box.width + padding * 2,
      height: box.height + padding * 2,
    },
  });
}

/** @param {import('playwright').Page} page */
async function shotViewport(page, fileName, width) {
  const height = width >= 1000 ? 900 : 844;
  await page.setViewportSize({ width, height });
  await page.screenshot({
    path: join(OUT, fileName),
    clip: { x: 0, y: 0, width, height },
  });
}

/** Strip bundled lat/lng for khao-lak so gallery shows no directions CTA. */
async function installKhaoLakCoordsStrip(page) {
  await page.route(/\/assets\/index-[^/]+\.js$/, async (route) => {
    const response = await route.fetch();
    let body = await response.text();
    if (body.includes('khao-lak') && body.includes('8.6475')) {
      body = body.replaceAll('"lat":8.6475,"lng":98.2483', '"lat":null,"lng":null');
      body = body.replaceAll('"lat":8.648986,"lng":98.2462864', '"lat":null,"lng":null');
    }
    await route.fulfill({ response, body, headers: response.headers() });
  });
}

async function openHomePlaceSummaryFromSearch(page) {
  await page.goto(`${BASE}/?lang=ko`, { waitUntil: 'domcontentloaded', timeout: 120_000 });
  await page.locator('.mapboxgl-canvas, .mapboxgl-map').first().waitFor({ state: 'visible', timeout: 120_000 });
  const searchOpen = page.getByRole('button', { name: /여행지 검색|Search destinations/i }).first();
  await searchOpen.waitFor({ state: 'visible', timeout: 60_000 });
  await searchOpen.click();
  const popover = page.locator('[data-search-popover]');
  await popover.waitFor({ state: 'visible', timeout: 30_000 });
  const input = popover.locator('input').first();
  await input.fill('카오락');
  const row = popover
    .locator('button')
    .filter({ hasNotText: 'MOONi' })
    .filter({ hasText: /카오락|Khao/i })
    .first();
  await row.waitFor({ state: 'visible', timeout: 30_000 });
  await row.click();
  await page.waitForTimeout(2000);
  if (page.url().includes('/place/')) {
    await page.goto(`${BASE}/?lang=ko`, { waitUntil: 'domcontentloaded' });
    await searchOpen.click();
    await popover.waitFor({ state: 'visible', timeout: 30_000 });
    await input.fill('카오락');
    await row.click();
    await page.waitForTimeout(2000);
  }
}

async function captureHomeSummary(page, width, tag) {
  await page.setViewportSize({ width, height: 844 });
  await openHomePlaceSummaryFromSearch(page);
  const card = page.locator('.place-summary-card').first();
  await card.waitFor({ state: 'visible', timeout: 120_000 });
  const directions = card.locator('[data-place-directions], [data-google-maps-directions]').first();
  await directions.waitFor({ state: 'visible', timeout: 60_000 });
  await shotLocator(
    card,
    `google-maps-directions-home-place-summary-${tag}.png`,
    width === 390 ? 8 : 12,
  );
}

async function captureGalleryWithDirections(page, width, tag) {
  await page.goto(`${BASE}/place/khao-lak/gallery?lang=ko`, {
    waitUntil: 'domcontentloaded',
    timeout: 120_000,
  });
  await page.waitForTimeout(2500);
  const directions = page.locator('[data-place-directions], [data-google-maps-directions]').first();
  await directions.waitFor({ state: 'attached', timeout: 120_000 });
  if (width >= 1000) {
    await directions.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(500);
  }
  await shotViewport(page, `google-maps-directions-khao-lak-place-${tag}.png`, width);
}

async function captureGalleryWithoutDirections(page) {
  await installKhaoLakCoordsStrip(page);
  await page.goto(`${BASE}/place/khao-lak/gallery?lang=ko`, {
    waitUntil: 'domcontentloaded',
    timeout: 120_000,
  });
  await page.waitForTimeout(3000);
  const count = await page.locator('[data-place-directions], [data-google-maps-directions]').count();
  if (count !== 0) {
    throw new Error(`expected 0 directions CTAs after coord strip, got ${count}`);
  }
  const mobileOverview = page.locator('.place-summary-card, [class*="rounded-2xl"]').first();
  await shotViewport(page, 'google-maps-directions-hidden-no-coords-gallery-390-dpr2.png', 390);
}

async function captureReviewPlaceLink(page, width, tag) {
  await page.goto(`${BASE}/place/khao-lak/reviews?lang=ko`, {
    waitUntil: 'domcontentloaded',
    timeout: 120_000,
  });
  await page.waitForTimeout(2000);
  const placeLink = await scrollPlaceLinkIntoView(page);
  await shotLocator(
    placeLink,
    `google-maps-directions-khao-lak-review-place-link-${tag}.png`,
    12,
  );
  if (width >= 1000) {
    const reviewShell = page.locator('[data-review-body]').first();
    await reviewShell.evaluate((el) => el.scrollIntoView({ block: 'start' }));
    await shotViewport(page, `google-maps-directions-khao-lak-review-place-link-${tag}-viewport.png`, width);
  }
}

async function main() {
  await mkdir(OUT, { recursive: true });
  console.log('Khao Lak directions href:', KHAO_LAK_HREF);
  console.log('saha-dadaepo-beach directions href:', SAHA_DADAEPO_HREF);

  const browser = await chromium.launch({ headless: true });

  {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      locale: 'ko-KR',
      deviceScaleFactor: 2,
      ignoreHTTPSErrors: true,
    });
    const page = await context.newPage();
    await installReviewMock(page);
    await captureGalleryWithDirections(page, 390, '390-dpr2');
    await captureReviewPlaceLink(page, 390, '390-dpr2');
    await captureHomeSummary(page, 390, '390-dpr2');
    await context.close();
  }

  {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 900 },
      locale: 'ko-KR',
      deviceScaleFactor: 1,
      ignoreHTTPSErrors: true,
    });
    const page = await context.newPage();
    await installReviewMock(page);
    await captureGalleryWithDirections(page, 1280, '1280');
    await captureReviewPlaceLink(page, 1280, '1280');
    await context.close();
  }

  {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      locale: 'ko-KR',
      deviceScaleFactor: 2,
      ignoreHTTPSErrors: true,
    });
    const page = await context.newPage();
    try {
      await captureGalleryWithoutDirections(page);
    } catch (err) {
      console.warn('no-coords gallery capture skipped:', err?.message || err);
    }
    await context.close();
  }

  await browser.close();
  console.log('capture-google-maps-directions-step1: OK', OUT);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});