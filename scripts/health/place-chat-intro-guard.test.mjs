import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PLACE_INTRO_LOCKED_SLUGS } from '../../src/data/placeIntroLocked.js';
import {
  PLACE_CHAT_INTRO_GUARD_MAX_ATTEMPTS,
  assessPlaceChatIntroSummary,
  placeChatIntroKeysAreSamePlace,
  placeChatIntroWrongOverviewFindings,
  textMentionsPlaceName,
} from '../../src/pages/Home/lib/placeChatIntroGuard.js';
import {
  acceptedFixtureIntro,
  installPlaceIntroEnsureFetchMock,
  installPlaceIntroMockStorage,
} from './place-chat-intro-ensure-fetch-mock.mjs';

const TOKYO_OVERVIEW =
  '도쿄는 첨단 기술과 오랜 전통이 어우러져 독특한 매력을 뽐내는 활기찬 대도시입니다. 눈부신 빌딩 숲 사이로 고즈넉한 신사와 아름다운 정원이 자리해 다채로운 분위기를 선사합니다. 최신 유행을 선도하는 쇼핑 거리, 세계적인 미식 경험, 그리고 깊이 있는 문화 체험까지, 도쿄는 방문객에게 잊지 못할 순간을 선물할 것입니다.';

const SINGAPORE_TEMP =
  '마리나 베이에서는 높은 마천루와 스카이라인이 보이고, 가든스 바이 더 베이의 슈퍼트리와 냉방 온실을 둘러볼 수 있어요. 슈퍼트리는 수직 정원이고, 해가 진 뒤에는 빛과 소리 쇼를 볼 수 있어요. 영어는 공용어 중 하나이고, 싱가포르 사람과 영어로 이야기할 수 있어요.';

const CLARK_OVERVIEW =
  '필리핀 클락은 과거 미 공군 기지였던 곳이 국제 공항과 골프 휴양지로 바뀐 여행지입니다. 가까운 피나투보 화산으로 가는 길이 여기서 시작됩니다.';

const TOKYO_ROW = { destination_key: '일본 도쿄', summary: TOKYO_OVERVIEW };

test('재생성 상한은 첫 시도를 포함해 3번이다', () => {
  assert.equal(PLACE_CHAT_INTRO_GUARD_MAX_ATTEMPTS, 3);
  for (const slug of ['khao-lak', 'cairo', 'paris']) {
    assert.ok(PLACE_INTRO_LOCKED_SLUGS.includes(slug), slug);
  }
});

test('헬스 덤프 오탐 유형은 지명 대조를 통과한다', () => {
  const rows = [
    { destination_key: '보로네오', summary: '보르네오는 울창한 열대우림과 풍부한 생물 다양성으로 유명한 섬입니다.' },
    { destination_key: '대한민국 강원대', summary: '강원대학교 춘천캠퍼스는 넓고 푸른 자연과 젊음의 활기가 어우러진 매력적인 공간입니다.' },
    { destination_key: 'La Reunion@en', summary: 'La Réunion offers dramatic volcanic landscapes and lush rainforests.' },
    { destination_key: 'South Korea 순천만습지@en', summary: 'Suncheonman Wetland offers peaceful coastal reed fields.' },
    {
      destination_key: '북마리아나 제도 San Jose (Tinian)',
      summary: '산호세는 티니안섬의 중심 마을로, 고대 차모로 문명의 흔적이 골목마다 남아 있습니다.',
    },
  ];
  const findings = placeChatIntroWrongOverviewFindings(rows);
  assert.equal(findings.ok, true, findings.failures.map((r) => r.destination_key).join(', '));
});

test('포함된 지명은 따로 선 이름만 센다', () => {
  assert.equal(textMentionsPlaceName('해파리가 떠 있는 바다입니다.', '파리'), false);
  assert.equal(textMentionsPlaceName('남태평양을 건너는 배입니다.', '평양'), false);
  assert.equal(textMentionsPlaceName('무인도에 사람이 살지 않습니다.', '인도'), false);
  assert.equal(textMentionsPlaceName('일본어를 쓰는 거리입니다.', '일본'), false);
  assert.equal(textMentionsPlaceName('일본의 수도를 걷습니다.', '일본'), true);
  assert.equal(textMentionsPlaceName('필리핀 클락은 공항이 있습니다.', '클락'), true);
});

test('싱가포르 키와 도쿄 문단은 저장하지 않는다', () => {
  const paraphrase =
    '도쿄는 신사와 마천루가 함께 있는 일본의 수도입니다. 쇼핑 거리와 미식 골목이 여행자를 맞이합니다.';
  const copied = assessPlaceChatIntroSummary({
    destinationKey: '싱가포르',
    summary: TOKYO_OVERVIEW,
    knownRows: [TOKYO_ROW],
  });
  assert.equal(copied.ok, false);
  assert.ok(copied.reasons.includes('missing_place_name'));
  assert.ok(copied.reasons.includes('other_city_subject'));
  assert.ok(copied.reasons.includes('duplicate_summary'));

  const rewritten = assessPlaceChatIntroSummary({
    destinationKey: '싱가포르',
    summary: paraphrase,
    knownRows: [TOKYO_ROW],
  });
  assert.equal(rewritten.ok, false);
  assert.ok(rewritten.reasons.includes('other_city_subject'));
  assert.equal(rewritten.reasons.includes('duplicate_summary'), false);
});

test('싱가포르 임시 문장과 필리핀 클락 개요는 통과한다', () => {
  const singapore = assessPlaceChatIntroSummary({
    destinationKey: '싱가포르',
    summary: SINGAPORE_TEMP,
    placeNames: ['싱가포르', 'Singapore'],
    countryNames: ['싱가포르', 'Singapore'],
    knownRows: [TOKYO_ROW],
  });
  assert.deepEqual(singapore.reasons, []);
  assert.equal(singapore.ok, true);

  const clark = assessPlaceChatIntroSummary({
    destinationKey: '필리핀 클락',
    summary: CLARK_OVERVIEW,
    placeNames: ['클락', 'Clark'],
    countryNames: ['필리핀', 'Philippines'],
    knownRows: [TOKYO_ROW],
  });
  assert.deepEqual(clark.reasons, []);
  assert.equal(clark.ok, true);
});

test('다른 지명이 나와도 그 장소를 설명하면 통과한다', () => {
  const cases = [
    {
      destinationKey: '태국 아유타야',
      summary:
        '방콕에서 기차나 차로 약 한두 시간 거리에 위치한 아유타야는 수백 년간 번영했던 옛 시암 왕국의 수도로, 도시 전체가 유네스코 세계문화유산에 등재된 거대한 역사 도시입니다.',
    },
    {
      destinationKey: '우붓',
      placeNames: ['우붓', 'Ubud'],
      countryNames: ['인도네시아', 'Indonesia'],
      summary:
        '발리의 예술과 문화가 살아 숨 쉬는 우붓은 푸른 계단식 논과 울창한 정글이 어우러진 평화로운 마을입니다.',
    },
    {
      destinationKey: '아르헨티나 부에노스아이레스',
      summary:
        "부에노스아이레스는 탱고의 뜨거운 열정이 숨 쉬고, '남미의 파리'라 불릴 만큼 매혹적인 유럽풍 분위기가 가득한 도시입니다.",
    },
    {
      destinationKey: '일본 도톤보리',
      summary:
        '오사카 도톤보리는 거대한 글리코상 간판과 화려한 네온사인이 수로를 따라 반짝이는 활기찬 거리입니다.',
    },
    {
      destinationKey: 'Mississauga',
      placeNames: ['Mississauga', '미시소가'],
      countryNames: ['캐나다', 'Canada'],
      summary:
        '미시소가는 토론토 서쪽에 자리한 활기찬 도시로, 현대적인 편리함과 자연의 아름다움이 조화롭게 어우러진 곳입니다.',
    },
    {
      destinationKey: 'Federated States of Micronesia Pohnpei@en',
      placeNames: ['Pohnpei', '폰페이'],
      countryNames: ['Micronesia', '미크로네시아'],
      summary:
        'Pohnpei invites you to explore Nan Madol, a UNESCO site often called the Venice of the Pacific.',
    },
  ];

  for (const row of cases) {
    const verdict = assessPlaceChatIntroSummary({
      ...row,
      knownRows: [TOKYO_ROW],
    });
    assert.deepEqual(verdict.reasons, [], row.destinationKey);
    assert.equal(verdict.ok, true, row.destinationKey);
  }
});

test('나라는 있는데 다른 도시가 주어이면 거절하고, 같은 장소 키는 중복이 아니다', () => {
  const osaka = assessPlaceChatIntroSummary({
    destinationKey: '일본 오사카',
    summary:
      '일본의 수도 도쿄는 신사와 높은 빌딩이 섞인 대도시입니다. 전철로 동네마다 다른 거리를 걸을 수 있습니다.',
    placeNames: ['오사카', 'Osaka'],
    countryNames: ['일본', 'Japan'],
  });
  assert.equal(osaka.ok, false);
  assert.equal(osaka.reasons.includes('missing_place_name'), false);
  assert.ok(osaka.reasons.includes('other_city_subject'));

  const peak = '완도 상왕봉은 다도해의 능선을 바라보는 봉우리입니다. 숲길을 따라 오르면 바다가 열립니다.';
  const samePlace = assessPlaceChatIntroSummary({
    destinationKey: '완도 상왕봉',
    summary: peak,
    knownRows: [{ destination_key: '대한민국 완도 상왕봉', summary: peak }],
  });
  assert.equal(placeChatIntroKeysAreSamePlace('완도 상왕봉', '대한민국 완도 상왕봉'), true);
  assert.equal(samePlace.ok, true, samePlace.reasons.join(','));
});

test('저장된 행 묶음은 다른 장소와 같은 문장만 실패하고 79행 유형은 통과한다', () => {
  const ayutthaya =
    '방콕에서 기차로 가는 아유타야는 옛 시암 왕국의 수도로, 사원 유적이 도시 안에 남아 있습니다.';
  const findings = placeChatIntroWrongOverviewFindings([
    TOKYO_ROW,
    { destination_key: '싱가포르', summary: TOKYO_OVERVIEW },
    { destination_key: '태국 아유타야', summary: ayutthaya },
    {
      destination_key: 'Punta Arenas',
      summary: '푼타 아레나스는 파타고니아의 관문 도시입니다. 남극으로 가는 배가 여기서 뜹니다.',
    },
  ]);
  assert.equal(findings.ok, false);
  const byKey = Object.fromEntries(findings.failures.map((row) => [row.destination_key, row.reasons]));
  assert.ok(byKey['싱가포르']?.includes('missing_place_name'));
  assert.ok(byKey['싱가포르']?.includes('duplicate_summary'));
  assert.deepEqual(byKey['일본 도쿄'], ['duplicate_summary']);
  assert.equal(
    findings.failures.some((row) => row.destination_key === '태국 아유타야'),
    false,
  );
  assert.equal(
    findings.warnings.some((row) => row.destination_key === '태국 아유타야'),
    false,
  );
  assert.equal(
    findings.failures.some((row) => row.destination_key === 'Punta Arenas'),
    false,
  );
});

test('검사에 떨어지면 저장 RPC를 부르지 않고 세 번까지만 다시 만든다', async () => {
  installPlaceIntroMockStorage();
  const counters = installPlaceIntroEnsureFetchMock({ geminiTexts: [TOKYO_OVERVIEW, TOKYO_OVERVIEW, TOKYO_OVERVIEW] });
  const { ensurePlaceChatIntroForLocation, resetPlaceChatIntroEnsureStateForTests } = await import(
    '../../src/pages/Home/lib/placeChatIntro.js'
  );
  resetPlaceChatIntroEnsureStateForTests();

  const text = await ensurePlaceChatIntroForLocation(
    { slug: 'singapore', name: '싱가포르', name_en: 'Singapore', country: '싱가포르', country_en: 'Singapore' },
    { lng: 'ko' },
  );
  assert.equal(text, null);
  assert.equal(counters.geminiCalls, PLACE_CHAT_INTRO_GUARD_MAX_ATTEMPTS);
  assert.equal(counters.saveCalls, 0);

  const again = await ensurePlaceChatIntroForLocation(
    { slug: 'singapore', name: '싱가포르', name_en: 'Singapore', country: '싱가포르', country_en: 'Singapore' },
    { lng: 'ko' },
  );
  assert.equal(again, null);
  assert.equal(counters.geminiCalls, PLACE_CHAT_INTRO_GUARD_MAX_ATTEMPTS);
});

test('두 번 거절된 뒤 통과한 문장만 저장한다', async () => {
  installPlaceIntroMockStorage();
  const good = acceptedFixtureIntro('싱가포르');
  const counters = installPlaceIntroEnsureFetchMock({
    geminiTexts: [TOKYO_OVERVIEW, TOKYO_OVERVIEW, good],
  });
  const { ensurePlaceChatIntroForLocation, resetPlaceChatIntroEnsureStateForTests } = await import(
    '../../src/pages/Home/lib/placeChatIntro.js'
  );
  resetPlaceChatIntroEnsureStateForTests();

  const text = await ensurePlaceChatIntroForLocation(
    { slug: 'singapore-retry', name: '싱가포르', name_en: 'Singapore', country: '싱가포르' },
    { lng: 'ko' },
  );
  assert.ok(text?.includes('싱가포르'));
  assert.equal(counters.geminiCalls, 3);
  assert.equal(counters.saveCalls, 1);
});

test('장소 이름이 있어도 다른 행과 같은 문장이면 저장하지 않는다', async () => {
  installPlaceIntroMockStorage();
  const copied = acceptedFixtureIntro('싱가포르');
  const counters = installPlaceIntroEnsureFetchMock({
    geminiTexts: [copied, copied, copied],
    dbRows: { '일본 도쿄': copied },
  });
  const { ensurePlaceChatIntroForLocation, resetPlaceChatIntroEnsureStateForTests } = await import(
    '../../src/pages/Home/lib/placeChatIntro.js'
  );
  resetPlaceChatIntroEnsureStateForTests();

  const text = await ensurePlaceChatIntroForLocation(
    { slug: 'singapore-copy', name: '싱가포르', country: '싱가포르' },
    { lng: 'ko' },
  );
  assert.equal(text, null);
  assert.equal(counters.geminiCalls, 3);
  assert.equal(counters.saveCalls, 0);
});

function introCacheId(destinationKey, lng = 'ko') {
  const storage = lng === 'en' ? `${destinationKey}@en` : destinationKey;
  return `days_place_chat_intro:${encodeURIComponent(storage)}`;
}

function seedIntroCache(destinationKey, summary, lng = 'ko') {
  localStorage.setItem(
    introCacheId(destinationKey, lng),
    JSON.stringify({ summary, savedAt: Date.now() }),
  );
}

const AYUTTHAYA_OVERVIEW =
  '방콕에서 기차나 차로 약 한두 시간 거리에 위치한 아유타야는 수백 년간 번영했던 옛 시암 왕국의 수도로, 도시 전체가 유네스코 세계문화유산에 등재된 거대한 역사 도시입니다.';

const TOKYO_EN_OVERVIEW =
  'Tokyo is a busy capital where old shrines sit beside modern districts. Visitors walk shopping streets and ride trains between neighborhoods.';

const P0_7_BAD_ROWS = [
  { key: '알 수 없는 지역', lng: 'ko', summary: TOKYO_OVERVIEW },
  { key: '대한민국 도담삼봉', lng: 'ko', summary: TOKYO_OVERVIEW },
  { key: 'France Eiffel Tower', lng: 'en', summary: TOKYO_EN_OVERVIEW },
  { key: 'Maldives', lng: 'en', summary: TOKYO_EN_OVERVIEW },
  { key: '사하라 사막', lng: 'ko', summary: TOKYO_OVERVIEW },
];

test('읽을 때 검사: 잘못된 DB 개요는 거절하고 localStorage를 지운다', async () => {
  installPlaceIntroMockStorage();
  const dbRows = { 싱가포르: TOKYO_OVERVIEW };
  for (const row of P0_7_BAD_ROWS) {
    const storage = row.lng === 'en' ? `${row.key}@en` : row.key;
    dbRows[storage] = row.summary;
    seedIntroCache(row.key, row.summary, row.lng);
  }
  seedIntroCache('싱가포르', TOKYO_OVERVIEW, 'ko');
  const counters = installPlaceIntroEnsureFetchMock({
    geminiTexts: [TOKYO_OVERVIEW, TOKYO_OVERVIEW, TOKYO_OVERVIEW],
    dbRows,
  });
  const {
    ensurePlaceChatIntroForLocation,
    fetchPlaceChatIntroSummary,
    resetPlaceChatIntroEnsureStateForTests,
  } = await import('../../src/pages/Home/lib/placeChatIntro.js');
  const { hydratePlaceGalleryOverview, resetPlaceGalleryOverviewCacheForTests } = await import(
    '../../src/pages/Home/lib/hydratePlaceGalleryOverview.js'
  );
  resetPlaceChatIntroEnsureStateForTests();
  resetPlaceGalleryOverviewCacheForTests();

  const singapore = {
    slug: 'singapore',
    name: '싱가포르',
    name_en: 'Singapore',
    country: '싱가포르',
    country_en: 'Singapore',
  };
  const text = await ensurePlaceChatIntroForLocation(singapore, { lng: 'ko' });
  assert.equal(text, null);
  assert.equal(counters.geminiCalls, 0);
  assert.equal(counters.saveCalls, 0);
  assert.equal(localStorage.getItem(introCacheId('싱가포르')), null);

  for (const row of P0_7_BAD_ROWS) {
    const read = await fetchPlaceChatIntroSummary(row.key, row.lng);
    assert.equal(read, null, row.key);
    assert.equal(localStorage.getItem(introCacheId(row.key, row.lng)), null, row.key);
  }

  seedIntroCache('싱가포르', TOKYO_OVERVIEW, 'ko');
  const gallery = await hydratePlaceGalleryOverview(singapore, {
    lng: 'ko',
    readIntro: async () => TOKYO_OVERVIEW,
    readTour: async () => '',
  });
  assert.equal(gallery.includes('도쿄'), false);
  assert.equal(localStorage.getItem(introCacheId('싱가포르')), null);
  resetPlaceGalleryOverviewCacheForTests();
});

test('읽을 때 검사: 정상 개요와 잠금 장소의 검수 문장은 통과한다', async () => {
  installPlaceIntroMockStorage();
  const khaoReviewed =
    '카오락은 안다만 해안의 긴 백사장과 시미란 제도로 이어지는 태국의 휴양지입니다. 잔잔한 바다에서 스노클과 산책을 하기 좋습니다.';
  const counters = installPlaceIntroEnsureFetchMock({
    geminiTexts: [TOKYO_OVERVIEW],
    dbRows: {
      '필리핀 클락': CLARK_OVERVIEW,
      '태국 아유타야': AYUTTHAYA_OVERVIEW,
      '태국 카오락': khaoReviewed,
    },
  });
  const {
    ensurePlaceChatIntroForLocation,
    fetchPlaceChatIntroSummary,
    fetchPlaceChatIntroSummaryForLocation,
    resetPlaceChatIntroEnsureStateForTests,
  } = await import('../../src/pages/Home/lib/placeChatIntro.js');
  const { hydratePlaceGalleryOverview, resetPlaceGalleryOverviewCacheForTests } = await import(
    '../../src/pages/Home/lib/hydratePlaceGalleryOverview.js'
  );
  resetPlaceChatIntroEnsureStateForTests();
  resetPlaceGalleryOverviewCacheForTests();

  const clark = await fetchPlaceChatIntroSummary('필리핀 클락', 'ko');
  assert.match(clark, /클락/);
  assert.match(localStorage.getItem(introCacheId('필리핀 클락')) || '', /클락/);

  const ayutthaya = await fetchPlaceChatIntroSummaryForLocation(
    { name: '아유타야', name_en: 'Ayutthaya', country: '태국', country_en: 'Thailand' },
    'ko',
  );
  assert.match(ayutthaya, /아유타야/);
  assert.match(ayutthaya, /방콕/);

  const clarkPin = {
    slug: 'clark',
    name: '클락',
    name_en: 'Clark',
    country: '필리핀',
    country_en: 'Philippines',
  };
  const hydrated = await hydratePlaceGalleryOverview(clarkPin, { lng: 'ko' });
  assert.match(hydrated, /클락/);
  assert.match(hydrated, /피나투보/);

  const locked = await ensurePlaceChatIntroForLocation(
    { slug: 'khao-lak', name: '카오락', name_en: 'Khao Lak', country: '태국', country_en: 'Thailand' },
    { lng: 'ko' },
  );
  assert.match(locked, /카오락/);
  assert.match(locked, /시미란/);
  assert.equal(counters.geminiCalls, 0);
  assert.equal(counters.saveCalls, 0);
  resetPlaceGalleryOverviewCacheForTests();
});

test('잠금 장소도 다른 도시 문단은 저장하지 않고 세 번까지만 다시 만든다', async () => {
  installPlaceIntroMockStorage();
  const counters = installPlaceIntroEnsureFetchMock({ geminiTexts: [TOKYO_OVERVIEW] });
  const { ensurePlaceChatIntroForLocation, resetPlaceChatIntroEnsureStateForTests } = await import(
    '../../src/pages/Home/lib/placeChatIntro.js'
  );
  resetPlaceChatIntroEnsureStateForTests();

  const lockedPlaces = [
    { slug: 'singapore', name: '싱가포르', name_en: 'Singapore', country: '싱가포르', country_en: 'Singapore' },
    { slug: 'khao-lak', name: '카오락', name_en: 'Khao Lak', country: '태국', country_en: 'Thailand' },
  ];
  for (const loc of lockedPlaces) {
    const before = counters.geminiCalls;
    const text = await ensurePlaceChatIntroForLocation(loc, { lng: 'ko' });
    assert.equal(text, null);
    assert.equal(counters.geminiCalls - before, PLACE_CHAT_INTRO_GUARD_MAX_ATTEMPTS);
  }
  assert.equal(counters.saveCalls, 0);
});
