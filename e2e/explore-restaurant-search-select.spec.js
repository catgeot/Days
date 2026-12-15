// 식당 검색 카드 — 본문 /place · 지도 링크 외부 (WebKit 390)
import { test, expect } from './fixtures.js';

const MINGDONG_ROW = {
  content_id: '403053',
  title: '명동교자',
  addr1: '서울특별시 중구 명동2가',
  addr2: '명동길 14',
  area_code: '1',
  sigungu_code: '24',
  mapx: '126.985032',
  mapy: '37.563569',
  first_image: 'https://tong.visitkorea.or.kr/cms/resource/e2e-mingdong-gyoja.jpg',
  active: true,
  cat1: 'A05',
  cat2: 'A0502',
  cat3: 'A05020100',
  content_type_id: '39',
  modified_time: '20260101000000',
};

const GANGNEUNG_ROW = {
  content_id: '3532662',
  title: '내마음에찜',
  addr1: '강원특별자치도 강릉시',
  addr2: '경강로',
  area_code: '32',
  sigungu_code: '1',
  mapx: '128.876',
  mapy: '37.751',
  first_image: 'https://tong.visitkorea.or.kr/cms/resource/e2e-gangneung-jjim.jpg',
  active: true,
  cat1: 'A05',
  cat2: 'A0502',
  cat3: 'A05020100',
  content_type_id: '39',
  modified_time: '20260101000000',
};

const RESTAURANT_ROWS = [MINGDONG_ROW, GANGNEUNG_ROW];

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type, prefer',
  'access-control-allow-methods': 'GET, HEAD, OPTIONS, POST',
};

function itemMatchesKeyword(item, keyword) {
  const k = String(keyword || '').trim().toLowerCase().replace(/\s+/g, '');
  const title = String(item.title || '').toLowerCase().replace(/\s+/g, '');
  return k.length >= 2 && (title === k || title.includes(k));
}

async function installRestaurantSearchMock(context) {
  await context.route(/https?:\/\/([^/]+\.)?map\.naver\.com\//i, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'text/html; charset=utf-8',
      body: '<!DOCTYPE html><html lang="ko"><head><title>naver map e2e</title></head><body>gateo e2e naver stub</body></html>',
    });
  });

  await context.route(/api\.mapbox\.com/i, async (route) => {
    const url = route.request().url();
    if (/suggest|forward|retrieve/i.test(url)) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ suggestions: [], features: [] }),
      });
      return;
    }
    await route.continue();
  });

  await context.route(/\/functions\/v1\/tourapi-proxy/i, async (route) => {
    const method = route.request().method();
    if (method === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: CORS, body: '' });
      return;
    }
    if (method !== 'POST') {
      await route.fulfill({ status: 200, headers: CORS, body: '{}' });
      return;
    }
    let body = {};
    try {
      body = route.request().postDataJSON() || {};
    } catch {
      body = {};
    }
    const action = String(body.action || body.type || '').trim();
    const contentId = String(body.contentId || body.contentid || '').trim();
    const row = RESTAURANT_ROWS.find((r) => r.content_id === contentId);

    if (action === 'detailCommon' && row) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: CORS,
        body: JSON.stringify({
          ok: true,
          items: [
            {
              contentid: row.content_id,
              contenttypeid: '39',
              title: row.title,
              addr1: row.addr1,
              addr2: row.addr2,
              mapx: row.mapx,
              mapy: row.mapy,
              overview: `${row.title} — E2E mock`,
              firstimage: row.first_image,
            },
          ],
          common: {
            contentid: row.content_id,
            contenttypeid: '39',
            title: row.title,
            addr1: row.addr1,
            addr2: row.addr2,
            mapx: row.mapx,
            mapy: row.mapy,
            overview: `${row.title} — E2E mock`,
            firstimage: row.first_image,
          },
        }),
      });
      return;
    }

    if (action === 'searchKeyword') {
      const items = RESTAURANT_ROWS.filter((row) =>
        itemMatchesKeyword(row, body.keyword),
      ).map((row) => ({
        contentId: row.content_id,
        contentid: row.content_id,
        title: row.title,
        addr1: row.addr1,
        addr2: row.addr2,
        mapx: row.mapx,
        mapy: row.mapy,
        firstimage: row.first_image,
        contentTypeId: '39',
        cat1: row.cat1,
        cat2: row.cat2,
        cat3: row.cat3,
      }));
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: CORS,
        body: JSON.stringify({ ok: true, items }),
      });
      return;
    }

    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: CORS,
      body: JSON.stringify({ ok: true, item: row || null }),
    });
  });
}

async function openExploreSearch(page) {
  await page.goto('/explore');
  const input = page.getByRole('textbox', { name: /예: 속초|e\.g\. Sokcho/i }).first();
  await expect(input).toBeVisible({ timeout: 60_000 });
  return input;
}

/** 툴킷 행 없으면 #752 빈 플래너(생성 CTA만) — tablist 필수 아님 */
async function expectRestaurantPlannerPanel(page) {
  await expect(page.getByRole('heading', { name: /여행 플래너|Travel planner/i })).toBeVisible({
    timeout: 30_000,
  });
  const tablist = page.getByRole('tablist', { name: /플래너 단계|Planner steps/i });
  const emptyToolkitCta = page.getByRole('button', {
    name: /여행 플래너 만들기|AI 툴킷 실행하기|Run.*planner|Create.*planner/i,
  });
  await expect(tablist.or(emptyToolkitCta).first()).toBeVisible({ timeout: 30_000 });
}

function restaurantSuggestionCard(page, nameRe) {
  return page
    .locator('[data-search-popover] li')
    .filter({ has: page.getByRole('link', { name: nameRe }) })
    .first();
}

async function expectRestaurantPopoverMapLink(page, nameRe) {
  const popover = page.locator('[data-search-popover]');
  await expect(popover).toBeVisible({ timeout: 30_000 });
  await expect(popover).not.toContainText(/불러오는 중|Loading/i, { timeout: 45_000 });
  const card = restaurantSuggestionCard(page, nameRe);
  await expect(card).toBeVisible({ timeout: 30_000 });
  const mapLink = card.getByRole('link', { name: nameRe }).first();
  await expect(mapLink).toBeVisible();
  await expect(mapLink).toHaveAttribute('target', '_blank');
  await expect(mapLink).toHaveAttribute('href', /map\.naver\.com/);
  await mapLink.scrollIntoViewIfNeeded();
  return { card, mapLink };
}

async function openRestaurantMapInNewTab(context, mapLink) {
  const [popup] = await Promise.all([
    context.waitForEvent('page', { timeout: 60_000 }),
    mapLink.click(),
  ]);
  await expect(popup).toHaveURL(/map\.naver\.com/, { timeout: 20_000 });
  await popup.close();
}

test.describe('explore restaurant search card split', () => {
  test.beforeEach(async ({ context }) => {
    await installRestaurantSearchMock(context);
  });

  test('명동교자 — 본문 /place/tour-403053 · 지도 링크 네이버 새 탭', async ({ page, context }) => {
    const input = await openExploreSearch(page);
    await input.fill('명동교자');
    const { card, mapLink } = await expectRestaurantPopoverMapLink(page, /명동교자.*네이버 지도/);
    const bodyBtn = card.locator('button').first();

    await bodyBtn.click();
    await page.waitForURL(/\/place\/tour-403053/, { timeout: 60_000 });
    await expect(page).toHaveURL(/\/place\/tour-403053(?:\/|$|\?)/);
    const plannerHeader = page.getByRole('button', { name: /여행 플래너|Travel planner/i });
    await expect(plannerHeader).toBeVisible({ timeout: 30_000 });
    await plannerHeader.click();
    await expectRestaurantPlannerPanel(page);

    await page.goto('/explore');
    const input2 = await openExploreSearch(page);
    await input2.click();
    await input2.fill('');
    await input2.fill('명동교자');
    const { mapLink: mapLinkAfterReturn } = await expectRestaurantPopoverMapLink(
      page,
      /명동교자.*네이버 지도/,
    );
    await openRestaurantMapInNewTab(context, mapLinkAfterReturn);
  });

  test('1280px — 명동교자 지도 CTA 가시 + gemini-proxy 미호출', async ({ page, context }) => {
    await page.setViewportSize({ width: 1280, height: 844 });
    let geminiCalls = 0;
    await context.route(/gemini-proxy/i, async (route) => {
      geminiCalls += 1;
      await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
    });

    const input = await openExploreSearch(page);
    await input.fill('명동교자');
    const { card } = await expectRestaurantPopoverMapLink(page, /명동교자.*네이버 지도/);

    const bodyBtn = card.locator('button').first();
    await bodyBtn.click();
    await page.waitForURL(/\/place\/tour-403053/, { timeout: 60_000 });
    expect(geminiCalls).toBe(0);
  });
});
