/** «안동 도산서원» 순위 — TourAPI 행만 목. 운영 DB는 호출하지 않는다. */

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type, prefer, range',
  'access-control-allow-methods': 'GET, HEAD, OPTIONS, POST',
};

function dbRow(contentId, title, addr1, addr2, mapx, mapy) {
  return {
    content_id: contentId,
    content_type_id: '12',
    title,
    addr1,
    addr2,
    area_code: '35',
    sigungu_code: '11',
    mapx,
    mapy,
    first_image: '',
    active: true,
    cat1: 'A02',
    cat2: 'A0201',
    cat3: 'A02010700',
    modified_time: '20260101000000',
  };
}

export const DOSAN_REGION_ROWS = [
  dbRow('126200', '도산서원 [유네스코 세계유산]', '경상북도 안동시 도산면', '도산서원길 154', '128.8433122', '36.726583'),
  dbRow('1955818', '도산서원(대전)', '대전광역시 서구 남선로 8', '', '127.384', '36.351'),
  dbRow('126158', '봉정사 [유네스코 세계유산]', '경상북도 안동시 서후면', '태장골길 212', '128.662725', '36.6532662'),
  dbRow('900158', '봉정사', '서울특별시 종로구', '', '126.978', '37.575'),
];

function bareTitle(title) {
  return String(title || '')
    .replace(/\s*\[[^\]]*\]/g, '')
    .replace(/\([^)]*\)/g, '')
    .replace(/\s+/g, '');
}

function rowsForRequest(url) {
  const id = String(url.searchParams.get('content_id') || '').replace(/^eq\./, '');
  if (/^\d+$/.test(id)) return DOSAN_REGION_ROWS.filter((row) => row.content_id === id);
  const hay = decodeURIComponent(url.toString());
  return DOSAN_REGION_ROWS.filter((row) => hay.includes(bareTitle(row.title)));
}

export async function installExploreDosanRegionSearchMock(contextOrPage) {
  const target =
    typeof contextOrPage.route === 'function' ? contextOrPage : contextOrPage.context();

  await target.route(/api\.mapbox\.com/i, async (route) => {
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

  await target.route('**/rest/v1/tourapi_attraction**', async (route) => {
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: CORS, body: '' });
      return;
    }
    const url = new URL(route.request().url());
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: CORS,
      body: JSON.stringify(rowsForRequest(url)),
    });
  });

  await target.route(/\/functions\/v1\/tourapi-proxy/i, async (route) => {
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: CORS, body: '' });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: CORS,
      body: JSON.stringify({ ok: true, items: [] }),
    });
  });
}
