import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dir = dirname(fileURLToPath(import.meta.url));
const RECORDED_DETAIL = JSON.parse(
  readFileSync(join(__dir, 'fixtures/festival-2989642-detail.json'), 'utf8'),
);

export const E2E_NEARBY_SIGHTS_FIXTURES = {
  donghae: {
    id: '9995821',
    title: 'E2E 동해 주변 볼거리',
    addr1: '강원특별자치도 동해시',
    mapx: '129.114',
    mapy: '37.524',
    areaCode: '32',
  },
  wonju: {
    id: '9995822',
    title: 'E2E 원주 주변 볼거리',
    addr1: '강원특별자치도 원주시',
    mapx: '127.92',
    mapy: '37.342',
    areaCode: '32',
  },
  hwacheon: {
    id: '9995823',
    title: 'E2E 화천 주변 볼거리',
    addr1: '강원특별자치도 화천군',
    mapx: '127.708',
    mapy: '38.105',
    areaCode: '32',
  },
  hampyeong: {
    id: '9995824',
    title: 'E2E 함평 주변 볼거리',
    addr1: '전라남도 함평군 함평읍',
    mapx: '126.5222',
    mapy: '35.05916',
    areaCode: '38',
  },
  step25: {
    id: '9995825',
    title: 'E2E 주변 10칸 더보기',
    addr1: '강원특별자치도 원주시',
    mapx: '127.92',
    mapy: '37.342',
    areaCode: '32',
  },
};

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'POST, GET, HEAD, OPTIONS',
  'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type, accept-profile',
};

function attractionRow(contentId, title, distKm, originLng, originLat, withCoords = true) {
  return {
    content_id: contentId,
    title,
    addr1: '강원특별자치도',
    addr2: null,
    area_code: '32',
    mapx: withCoords ? String(originLng + distKm * 0.001) : null,
    mapy: withCoords ? String(originLat + distKm / 111) : null,
    first_image: null,
    active: true,
    content_type_id: '12',
    cat1: 'A02',
    cat2: 'A0201',
    cat3: 'A02010800',
  };
}

function rowsForVariant(variant) {
  const cfg = E2E_NEARBY_SIGHTS_FIXTURES[variant];
  const lng = Number(cfg.mapx);
  const lat = Number(cfg.mapy);

  if (variant === 'donghae') {
    return ['동해 망상해수욕장', '무릉계곡', '동해 천곡동굴', '망상오토캠핑장'].map((title, i) =>
      attractionRow(`dh-${i + 1}`, title, 1.2 + i * 0.15, lng, lat),
    );
  }

  if (variant === 'wonju') {
    const ordinary = Array.from({ length: 9 }, (_, i) =>
      attractionRow(`wj-o-${i + 1}`, `E2E원주일반${String(i + 1).padStart(2, '0')}`, 1.5 + i * 0.2, lng, lat),
    );
    const pal = [
      '구룡사',
      '강원감영',
      '상원사',
      '간현관광지',
      '영원산성',
      '용소막성당',
    ].map((title, i) => attractionRow(`wj-p-${i + 1}`, title, 8 + i * 0.4, lng, lat));
    return [...ordinary, ...pal];
  }

  if (variant === 'hwacheon') {
    const ordinary = Array.from({ length: 6 }, (_, i) =>
      attractionRow(`hc-o-${i + 1}`, `E2E화천일반${i + 1}`, 1.2 + i * 0.25, lng, lat),
    );
    const gugyeong = [
      '파로호',
      '딴산',
      '비수구미계곡',
      '호양지',
      '서오지',
      '화천얼음골',
      '산천어얼음낚시터',
      '토속음식박물관',
    ].map((title, i) => attractionRow(`hc-g-${i + 1}`, title, 6 + i * 0.35, lng, lat));
    return [...ordinary, ...gugyeong];
  }

  if (variant === 'hampyeong') {
    const ordinary = Array.from({ length: 7 }, (_, i) =>
      attractionRow(`hp-o-${i + 1}`, `E2E함평일반${i + 1}`, 1.4 + i * 0.2, lng, lat),
    );
    const pal = [
      '함평엑스포공원',
      '돌머리해수욕장',
      '함평자연생태공원',
      '용천사 함평',
      '백제고도',
      '모악산',
      '삼호천',
    ].map((title, i) => attractionRow(`hp-p-${i + 1}`, title, 6 + i * 0.3, lng, lat));
    return [...ordinary, ...pal];
  }

  if (variant === 'step25') {
    return Array.from({ length: 25 }, (_, i) =>
      attractionRow(`st-${i + 1}`, `E2E스텝${String(i + 1).padStart(2, '0')}`, 1 + i * 0.18, lng, lat),
    );
  }

  return [];
}

function buildFestivalDetail(row) {
  const id = row.id;
  const hero = 'https://e2e-static.gateo.test/festival-hero.png';
  return {
    ok: true,
    contentId: id,
    intro: {
      ...RECORDED_DETAIL.intro,
      contentId: id,
      eventplace: row.title,
      eventStartDate: '20261010',
      eventEndDate: '20261012',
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

function payloadForTourAction(action, contentId, festivalRow) {
  const id = String(contentId || '').trim();
  if (action === 'festivalWindow') {
    return {
      ok: true,
      action: 'festivalWindow',
      items: [
        {
          contentId: festivalRow.id,
          contentTypeId: '15',
          title: festivalRow.title,
          eventStartDate: '20261010',
          eventEndDate: '20261012',
          addr1: festivalRow.addr1,
          mapx: festivalRow.mapx,
          mapy: festivalRow.mapy,
        },
      ],
      rawCount: 1,
    };
  }
  if (action === 'festivalDetail' && id === festivalRow.id) {
    return buildFestivalDetail(festivalRow);
  }
  if (action === 'detailIntro' && id === festivalRow.id) {
    const detail = buildFestivalDetail(festivalRow);
    return { ok: true, intro: detail.intro };
  }
  if (action === 'detailCommon' && id === festivalRow.id) {
    const detail = buildFestivalDetail(festivalRow);
    return { ok: true, common: detail.common };
  }
  if (action === 'detailImage' && id === festivalRow.id) {
    return { ok: true, items: [], rawCount: 0, fromCache: true };
  }
  if (action === 'searchPhoto') {
    return { ok: true, items: [], rawCount: 0, fromCache: true };
  }
  return { ok: true, items: [], rawCount: 0, fromCache: true };
}

export async function installFestivalNearbySightsStepFixtures(context, variant) {
  const festivalRow = E2E_NEARBY_SIGHTS_FIXTURES[variant];
  const attractionRows = rowsForVariant(variant);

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
      body: JSON.stringify(attractionRows),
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
    await jsonFulfill(route, payloadForTourAction(action, contentId, festivalRow));
  });

  return festivalRow;
}