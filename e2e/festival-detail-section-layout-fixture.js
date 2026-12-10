import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dir = dirname(fileURLToPath(import.meta.url));
const RECORDED_DETAIL = JSON.parse(
  readFileSync(join(__dir, 'fixtures/festival-2989642-detail.json'), 'utf8'),
);

/** Section layout + bundle collapse (함평8경), separate from load-more append festival. */
export const E2E_SECTION_LAYOUT_FESTIVAL_ID = '9995702';
const ORIGIN_LAT = 35.05916;
const ORIGIN_LNG = 126.5222;

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'POST, GET, HEAD, OPTIONS',
  'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type, accept-profile',
};

const FESTIVAL_ROW = {
  id: E2E_SECTION_LAYOUT_FESTIVAL_ID,
  title: 'E2E 섹션·팔경 접기',
  addr1: '전라남도 함평군 함평읍',
  mapx: String(ORIGIN_LNG),
  mapy: String(ORIGIN_LAT),
  eventStartDate: '20261010',
  eventEndDate: '20261012',
  venue: '함평엑스포공원',
  homepage: 'https://e2e-static.gateo.test/festival-layout',
};

const ORDINARY_TITLES = [
  'E2E일반명소01',
  'E2E일반명소02',
  'E2E일반명소03',
  'E2E일반명소04',
  'E2E일반명소05',
  'E2E일반명소06',
  'E2E일반명소07',
];

/** 함평8경 members (deduped from ordinary list in merge). */
export const E2E_PALGYEONG_TITLES = [
  '함평엑스포공원',
  '돌머리해수욕장',
  '함평자연생태공원',
  '용천사 함평',
  '백제고도',
  '모악산',
  '삼호천',
];

function attractionRow(contentId, title, distKm) {
  return {
    content_id: contentId,
    title,
    addr1: '전라남도 함평군',
    addr2: null,
    area_code: '38',
    mapx: String(ORIGIN_LNG + distKm * 0.001),
    mapy: String(ORIGIN_LAT + distKm / 111),
    first_image: null,
    active: true,
    content_type_id: '12',
    cat1: 'A02',
    cat2: 'A0201',
    cat3: 'A02010800',
  };
}

export const E2E_SECTION_LAYOUT_ATTRACTION_ROWS = [
  ...ORDINARY_TITLES.map((title, i) => attractionRow(`e2e-ord-${i + 1}`, title, 1.8 + i * 0.22)),
  ...E2E_PALGYEONG_TITLES.map((title, i) =>
    attractionRow(`e2e-pal-${i + 1}`, title, 6.2 + i * 0.3),
  ),
];

function buildFestivalDetail(row) {
  const id = row.id;
  const hero = 'https://e2e-static.gateo.test/festival-hero.png';
  return {
    ok: true,
    contentId: id,
    intro: {
      ...RECORDED_DETAIL.intro,
      contentId: id,
      eventplace: row.venue,
      eventStartDate: row.eventStartDate,
      eventEndDate: row.eventEndDate,
      mapx: row.mapx,
      mapy: row.mapy,
    },
    common: {
      ...RECORDED_DETAIL.common,
      contentId: id,
      title: row.title,
      addr1: row.addr1,
      mapx: row.mapx,
      mapy: row.mapy,
      firstimage: hero,
      imageUrl: hero,
    },
    info: [],
    items: [{ ...RECORDED_DETAIL.intro, contentId: id }],
    fromCache: true,
  };
}

function jsonFulfill(route, payload) {
  return route.fulfill({
    status: 200,
    contentType: 'application/json',
    headers: CORS,
    body: JSON.stringify(payload),
  });
}

function payloadForTourAction(action, contentId) {
  const id = String(contentId || '').trim();
  if (action === 'festivalWindow') {
    return {
      ok: true,
      action: 'festivalWindow',
      items: [
        {
          contentId: FESTIVAL_ROW.id,
          contentTypeId: '15',
          title: FESTIVAL_ROW.title,
          eventStartDate: FESTIVAL_ROW.eventStartDate,
          eventEndDate: FESTIVAL_ROW.eventEndDate,
          addr1: FESTIVAL_ROW.addr1,
          mapx: FESTIVAL_ROW.mapx,
          mapy: FESTIVAL_ROW.mapy,
        },
      ],
      rawCount: 1,
    };
  }
  if (action === 'festivalDetail' && id === FESTIVAL_ROW.id) {
    return buildFestivalDetail(FESTIVAL_ROW);
  }
  if (action === 'detailIntro' && id === FESTIVAL_ROW.id) {
    const detail = buildFestivalDetail(FESTIVAL_ROW);
    return { ok: true, intro: detail.intro };
  }
  if (action === 'detailCommon' && id === FESTIVAL_ROW.id) {
    const detail = buildFestivalDetail(FESTIVAL_ROW);
    return { ok: true, common: detail.common };
  }
  if (action === 'detailImage' && id === FESTIVAL_ROW.id) {
    return { ok: true, items: [], rawCount: 0, fromCache: true };
  }
  if (action === 'searchPhoto') {
    return { ok: true, items: [], rawCount: 0, fromCache: true };
  }
  return { ok: true, items: [], rawCount: 0, fromCache: true };
}

export async function installFestivalDetailSectionLayoutFixtures(context) {
  await context.addInitScript(() => {
    try {
      for (const key of Object.keys(sessionStorage)) {
        if (key.startsWith('gateo:nearby-attractions:')) sessionStorage.removeItem(key);
      }
    } catch {
      /* quota */
    }
  });

  await context.route('**/rest/v1/tourapi_attraction**', async (route) => {
    const method = route.request().method();
    if (method === 'OPTIONS') {
      await route.fulfill({
        status: 204,
        headers: {
          ...CORS,
          'access-control-allow-methods': 'GET, HEAD, OPTIONS',
        },
        body: '',
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { ...CORS, 'content-type': 'application/json' },
      body: JSON.stringify(E2E_SECTION_LAYOUT_ATTRACTION_ROWS),
    });
  });

  await context.route(/\/functions\/v1\/fetch-place-videos/i, async (route) => {
    await jsonFulfill(route, { ok: true, videos: [] });
  });

  await context.route(/tourapi-proxy/i, async (route) => {
    const method = route.request().method();
    if (method === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: CORS, body: '' });
      return;
    }
    if (method !== 'POST') {
      await route.fulfill({ status: 200, headers: CORS, body: '' });
      return;
    }
    let body = {};
    try {
      body = route.request().postDataJSON() || {};
    } catch {
      body = {};
    }
    const action = String(body.action || '');
    const contentId = String(body.contentId || body.contentid || '').trim();
    await jsonFulfill(route, payloadForTourAction(action, contentId));
  });
}