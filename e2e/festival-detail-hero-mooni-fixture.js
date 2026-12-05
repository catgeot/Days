import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG_1X1 } from './festival-back-overview-fixture.js';

const __dir = dirname(fileURLToPath(import.meta.url));

const TALL_PNG = readFileSync(join(__dir, '../public/e2e/tall-festival-thumb.png'));
const WIDE_PNG = readFileSync(join(__dir, '../public/e2e/wide-festival-thumb.png'));

export const PORTRAIT_FESTIVAL_IDS = ['4127713', '3111731', '5011234'];
export const LANDSCAPE_FESTIVAL_ID = '2048902';

const FESTIVAL_ROWS = {
  '4127713': {
    id: '4127713',
    title: '서울빛초롱축제 e2e',
    addr1: '서울특별시 중구',
    mapx: '126.98827',
    mapy: '37.569',
    eventStartDate: '20261211',
    eventEndDate: '20270131',
    venue: '청계천',
    heroKind: 'portrait',
  },
  '3111731': {
    id: '3111731',
    title: '부산불꽃축제 e2e',
    addr1: '부산광역시 중구',
    mapx: '129.032',
    mapy: '35.096',
    eventStartDate: '20261101',
    eventEndDate: '20261108',
    venue: '광안리',
    heroKind: 'portrait',
  },
  '5011234': {
    id: '5011234',
    title: '울산공업축제 e2e',
    addr1: '울산광역시 남구',
    mapx: '129.332',
    mapy: '35.538',
    eventStartDate: '20261020',
    eventEndDate: '20261025',
    venue: '문수경기장',
    heroKind: 'portrait',
  },
  [LANDSCAPE_FESTIVAL_ID]: {
    id: LANDSCAPE_FESTIVAL_ID,
    title: '해운대 빛축제 e2e',
    addr1: '부산광역시 해운대구',
    mapx: '129.160384',
    mapy: '35.158698',
    eventStartDate: '20261128',
    eventEndDate: '20270110',
    venue: '해운대해수욕장',
    heroKind: 'landscape',
  },
};

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'POST, OPTIONS',
  'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type',
};

function jsonFulfill(route, payload) {
  return route.fulfill({
    status: 200,
    contentType: 'application/json',
    headers: CORS,
    body: JSON.stringify(payload),
  });
}

function buildDetail(row) {
  const heroPath =
    row.heroKind === 'landscape' ? '/e2e/wide-festival-thumb.png' : '/e2e/tall-festival-thumb.png';
  return {
    ok: true,
    contentId: row.id,
    intro: {
      contentId: row.id,
      contentTypeId: '15',
      eventStartDate: row.eventStartDate,
      eventEndDate: row.eventEndDate,
      eventplace: row.venue,
      playtime: '10:00~22:00',
      program: 'e2e 프로그램 안내',
      mapx: row.mapx,
      mapy: row.mapy,
    },
    common: {
      contentId: row.id,
      title: row.title,
      addr1: row.addr1,
      overview: 'e2e 축제 상세 요약 본문입니다.',
      firstimage: heroPath,
      imageUrl: heroPath,
      mapx: row.mapx,
      mapy: row.mapy,
    },
    info: [],
    items: [],
    fromCache: true,
  };
}

/**
 * @param {import('@playwright/test').BrowserContext} context
 */
export async function installFestivalDetailHeroMooniFixtures(context) {
  await context.route(/\/e2e\/tall-festival-thumb\.png/, (route) =>
    route.fulfill({ status: 200, contentType: 'image/png', body: TALL_PNG }),
  );
  await context.route(/\/e2e\/wide-festival-thumb\.png/, (route) =>
    route.fulfill({ status: 200, contentType: 'image/png', body: WIDE_PNG }),
  );
  await context.route(/\/e2e\/.*\.png/, (route) =>
    route.fulfill({ status: 200, contentType: 'image/png', body: PNG_1X1 }),
  );

  await context.route(/supabase\.co|\/rest\/v1\//i, (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }),
  );

  await context.route(/functions\/v1\/tourapi-proxy/i, async (route) => {
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: CORS });
      return;
    }
    let action = '';
    let contentId = '';
    try {
      const body = route.request().postDataJSON();
      action = String(body?.action || '');
      contentId = String(body?.contentId || body?.contentid || '');
    } catch {
      action = '';
    }
    if (action === 'festivalWindow') {
      await jsonFulfill(route, {
        ok: true,
        items: Object.values(FESTIVAL_ROWS).map((row) => ({
          contentId: row.id,
          title: row.title,
          addr1: row.addr1,
          eventStartDate: row.eventStartDate,
          eventEndDate: row.eventEndDate,
          mapx: row.mapx,
          mapy: row.mapy,
          firstimage:
            row.heroKind === 'landscape'
              ? '/e2e/wide-festival-thumb.png'
              : '/e2e/tall-festival-thumb.png',
        })),
      });
      return;
    }
    if (action === 'festivalDetail' || action === 'detailCommon' || action === 'detailIntro') {
      const row = FESTIVAL_ROWS[contentId];
      if (row) {
        const detail = buildDetail(row);
        if (action === 'detailIntro') {
          await jsonFulfill(route, { ok: true, intro: detail.intro });
          return;
        }
        if (action === 'detailCommon') {
          await jsonFulfill(route, { ok: true, common: detail.common });
          return;
        }
        await jsonFulfill(route, detail);
        return;
      }
    }
    if (action === 'festivalImages' || action === 'detailImages') {
      await jsonFulfill(route, { ok: true, items: [] });
      return;
    }
    await jsonFulfill(route, { ok: true, items: [] });
  });

  await context.route(/generativelanguage|gemini/i, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ candidates: [{ content: { parts: [{ text: 'e2e' }] } }] }),
    }),
  );
}

export function festivalRow(id) {
  return FESTIVAL_ROWS[String(id)];
}