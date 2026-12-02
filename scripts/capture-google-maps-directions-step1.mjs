#!/usr/bin/env node
/**
 * 길찾기 step1 QA — /place/khao-lak + 리뷰 place 링크 (mock).
 * 선행: npm run build && npx vite preview --host 127.0.0.1 --port 4173
 */
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';

const BASE = process.env.PLAYWRIGHT_BASE_URL || 'https://127.0.0.1:4173';
const OUT = process.env.GMAPS_DIRECTIONS_OUT || '/opt/cursor/artifacts';

const KHAO_LAK_REVIEW = {
  id: 'e2e-khao-lak-place-link',
  place_slug: 'khao-lak',
  content: '카오락 근처 맛집에서 쉬다 갔어요.',
  content_blocks: [
    { type: 'text', text: '내동 카페 — 짧은 후기 본문입니다.' },
    {
      type: 'place',
      slug: 'khao-lak',
      name: '카오락',
      lat: 8.6475,
      lng: 98.2483,
    },
  ],
  persona_label: '직접 후기',
  is_public: true,
  is_editorial: false,
  images: [],
  created_at: '2026-12-01T00:00:00Z',
  rating: 5,
  user_id: 'e2e-khao-user',
  user: { id: 'e2e-khao-user', display_name: 'GATEO', avatar_url: null },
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

async function clipShot(page, name, width, dpr = 1) {
  const height = width >= 1000 ? 900 : 844;
  await page.setViewportSize({ width, height });
  if (dpr !== 1) {
    await page.evaluate((factor) => {
      document.body.style.zoom = `${factor}`;
    }, dpr);
  }
  await page.screenshot({
    path: join(OUT, name),
    clip: { x: 0, y: 0, width, height },
  });
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const browser = await chromium.launch({ headless: true });

  for (const [width, tag, dpr] of [
    [390, '390-dpr2', 2],
    [1280, '1280', 1],
  ]) {
    const context = await browser.newContext({
      viewport: { width, height: width >= 1000 ? 900 : 844 },
      locale: 'ko-KR',
      deviceScaleFactor: dpr,
      ignoreHTTPSErrors: true,
    });
    const page = await context.newPage();
    await installReviewMock(page);

    await page.goto(`${BASE}/place/khao-lak/gallery?lang=ko`, {
      waitUntil: 'domcontentloaded',
      timeout: 120_000,
    });
    await page.waitForTimeout(2500);
    const directions = page.locator('[data-google-maps-directions]').first();
    await directions.waitFor({ state: 'attached', timeout: 120_000 });
    await directions.evaluate((el) => {
      el.scrollIntoView({ block: 'center', inline: 'nearest' });
    });
    await page.waitForTimeout(500);
    await clipShot(page, `google-maps-directions-khao-lak-place-${tag}.png`, width, 1);

    await page.goto(`${BASE}/place/khao-lak/reviews?lang=ko`, {
      waitUntil: 'domcontentloaded',
      timeout: 120_000,
    });
    const placeLink = page.locator('[data-review-place-link]').first();
    await placeLink.waitFor({ state: 'visible', timeout: 120_000 });
    await clipShot(page, `google-maps-directions-khao-lak-review-place-link-${tag}.png`, width, 1);

    await context.close();
  }

  await browser.close();
  console.log('capture-google-maps-directions-step1: OK', OUT);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});