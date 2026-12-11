const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type, prefer, accept',
  'access-control-allow-methods': 'GET, HEAD, OPTIONS, POST',
};

const CLARK_CITY_INTRO =
  '필리핀 팜팡가의 클락 프리포트예요. 중부 루손의 관광·항공 거점이고, 앙헬레스에서 약 5km 거리의 클락국제공항(CRK)이 관문이에요.';
const CLARKSDALE_INTRO =
  '미국 미시시피 델타의 심장부에 위치한 클락스데일은 델타 블루스의 고향으로 알려져 있으며, 강변의 음악과 역사 이야기가 여행자에게 오래 남아 있습니다.';
const CLARK_STORE_INTRO =
  '서울의 클락스토어는 골목 안쪽에 있는 작은 편집 매장으로, 창가의 소품과 동네 풍경이 여행자에게 오래 남아 있습니다.';
const CAFE_INTRO =
  '카페 오 클락은 동네 골목의 작은 카페로, 창가 자리와 조용한 오후 시간이 여행자에게 오래 남아 있습니다.';

function clarkFeature({
  id,
  name,
  nameEn,
  featureType,
  lng,
  lat,
  place,
  country,
  countryCode,
  poiCategory,
}) {
  return {
    type: 'Feature',
    geometry: { type: 'Point', coordinates: [lng, lat] },
    properties: {
      mapbox_id: id,
      feature_type: featureType,
      name,
      name_preferred: nameEn,
      place_formatted: `${place}, ${country}`,
      full_address: `${place}, ${country}`,
      context: {
        place: { name: place },
        country: { name: country, country_code: countryCode },
      },
      ...(poiCategory
        ? { poi_category: [poiCategory], poi_category_ids: [poiCategory] }
        : {}),
    },
  };
}

const CLARKSDALE_PLACE_FEATURES = [
  clarkFeature({
    id: 'e2e-clarksdale',
    name: '클락스데일',
    nameEn: 'Clarksdale',
    featureType: 'place',
    lng: -90.5709,
    lat: 34.2001,
    place: 'Clarksdale',
    country: '미국',
    countryCode: 'us',
  }),
  clarkFeature({
    id: 'e2e-clarksdale-museum',
    name: '클락스데일 박물관',
    nameEn: 'Clarksdale Museum',
    featureType: 'place',
    lng: -90.56,
    lat: 34.21,
    place: 'Clarksdale',
    country: '미국',
    countryCode: 'us',
  }),
];

export const CLARK_SEARCH_FEATURES = [
  clarkFeature({
    id: 'e2e-clarksdale',
    name: '클락스데일',
    nameEn: 'Clarksdale',
    featureType: 'place',
    lng: -90.5709,
    lat: 34.2001,
    place: 'Clarksdale',
    country: '미국',
    countryCode: 'us',
  }),
  clarkFeature({
    id: 'e2e-clark-store',
    name: '클락스토어',
    nameEn: 'Clark Store',
    featureType: 'poi',
    lng: 126.978,
    lat: 37.5665,
    place: '서울',
    country: '대한민국',
    countryCode: 'kr',
  }),
  clarkFeature({
    id: 'e2e-cafe-o-clark',
    name: '카페 오 클락',
    nameEn: 'Cafe O Clark',
    featureType: 'poi',
    lng: 126.99,
    lat: 37.55,
    place: '서울',
    country: '대한민국',
    countryCode: 'kr',
    poiCategory: 'cafe',
  }),
];

function introForKey(key) {
  const decoded = decodeURIComponent(key);
  if (decoded.includes('클락스토어')) return CLARK_STORE_INTRO;
  if (decoded.includes('카페')) return CAFE_INTRO;
  if (decoded.includes('클락스데일') || /clarksdale/i.test(decoded)) return CLARKSDALE_INTRO;
  if (decoded.includes('클락') || /(^|[^a-z])clark([^a-z]|$)/i.test(decoded)) return CLARK_CITY_INTRO;
  return CLARKSDALE_INTRO;
}

export async function installExploreClarkSearchMock(contextOrPage) {
  const target =
    typeof contextOrPage.route === 'function' ? contextOrPage : contextOrPage.context();

  await target.route(/api\.mapbox\.com/i, async (route) => {
    const url = decodeURIComponent(route.request().url());
    if (/searchbox\/v1\/forward/i.test(url) && /클락스데일|clarksdale/i.test(url)) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: CORS,
        body: JSON.stringify({ type: 'FeatureCollection', features: CLARKSDALE_PLACE_FEATURES }),
      });
      return;
    }
    if (/searchbox\/v1\/forward/i.test(url) && /클락|clark/i.test(url)) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: CORS,
        body: JSON.stringify({ type: 'FeatureCollection', features: CLARK_SEARCH_FEATURES }),
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: CORS,
      body: JSON.stringify({ type: 'FeatureCollection', features: [], suggestions: [] }),
    });
  });

  await target.route(/\.supabase\.co\//i, async (route) => {
    const request = route.request();
    const url = decodeURIComponent(request.url());
    if (request.method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: CORS, body: '' });
      return;
    }
    if (url.includes('/auth/v1')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: CORS,
        body: JSON.stringify({ user: null, session: null }),
      });
      return;
    }
    if (url.includes('/rest/v1/place_chat_intro')) {
      const key = url.match(/destination_key=eq\.([^&]+)/)?.[1] || '';
      const summary = introForKey(key);
      const body = url.includes('destination_key=in.')
        ? JSON.stringify([{ destination_key: key || '클락스데일', summary }])
        : JSON.stringify({ summary });
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: CORS,
        body,
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: CORS,
      body: '[]',
    });
  });
}

export async function seedClarkSearchChrome(context) {
  await context.addInitScript(() => {
    const searches = Array.from({ length: 25 }, (_, index) => `최근어${index + 1}`);
    const visited = Array.from({ length: 30 }, (_, index) => `방문지${index + 1}`);
    localStorage.setItem('gateo_recent_search_keywords', JSON.stringify(searches));
    localStorage.setItem('gateo_recent_visited_destinations', JSON.stringify(visited));
    localStorage.setItem(
      'gateo:travel-agencies:v1:visits',
      JSON.stringify([
        { agencyId: 'mrt', href: 'https://www.myrealtrip.com/', kind: 'browse', placeLabel: '', visitedAt: 1 },
        { agencyId: 'klook', href: 'https://www.klook.com/', kind: 'browse', placeLabel: '', visitedAt: 2 },
        { agencyId: 'tripcom', href: 'https://kr.trip.com/', kind: 'browse', placeLabel: '', visitedAt: 3 },
        { agencyId: 'getyourguide', href: 'https://www.getyourguide.com/', kind: 'browse', placeLabel: '', visitedAt: 4 },
      ]),
    );
  });
}
