import assert from 'node:assert/strict';
import test from 'node:test';
import koreaOrigin from '../../src/pages/Home/data/koreaOriginCities.json' with { type: 'json' };
import { resolveDomesticKoreaOverseasArrivalPlannerLine } from '../../src/data/placeVerifiedFacts/plannerLocalInfo.js';

function koreaPlace(id) {
  const row = koreaOrigin.find((entry) => entry.id === id);
  return {
    slug: id,
    name: row?.name,
    lat: row?.lat,
    lng: row?.lng,
    country: '대한민국',
  };
}

const HWACHEON = koreaPlace('hwacheon');
const JEJU = koreaPlace('jeju');
const BUSAN = koreaPlace('busan');
const GYEONGJU = koreaPlace('gyeongju');
const FUKUOKA = { slug: 'fukuoka', name: '후쿠오카', country: '일본', lat: 33.59, lng: 130.4 };

const JEJU_LIVE_TRANSFER = `**공항에서 시내/숙소 이동 팁**
- 렌터카: 공항 1층 5번 게이트로 나와 길을 건너면 '렌터카 셔틀버스 탑승구역'이 나옵니다.
- 택시: 공항 앞 택시 승강장이 제주시/서귀포시 방향으로 나뉘어 있으니 목적지에 맞게 탑승하세요.
**제주도 내 교통수단**
- 렌터카: 제주 여행의 필수품입니다.`;

const BUSAN_LIVE_TRANSFER = `**공항에서 시내 진입 팁**
- 부산김해경전철: 사상역(2호선) 또는 대저역(3호선)에서 환승하여 서면/해운대 방면으로 이동하기 좋습니다.
- 공항 리무진: 해운대나 부산역 방면으로 환승 없이 편하게 갈 수 있습니다.
**시내 교통**
- 지하철: 1~4호선으로 주요 관광지 대부분 이동 가능.`;

function assertSingleOverseasArrivalSentence(line) {
  assert.ok(line, 'expected overseas arrival line');
  assert.match(line, /^해외에서 도착하는 경우: /);
  assert.doesNotMatch(line, /\n/);
  assert.doesNotMatch(line, /^\s*[-•*]\s/m);
  assert.doesNotMatch(line, /\*\*[^*]+\*\*/);
}

test('화천 — flight 해외 입국 줄과 ICN 관문', () => {
  const line = resolveDomesticKoreaOverseasArrivalPlannerLine(HWACHEON, {
    categories: {
      flight: {
        advice: `**항공편 안내**
- 국내 육로 이동 지역으로 항공권 예약이 불필요합니다.
- 해외에서 입국하는 경우 [@인천국제공항(ICN)@] 입국 후 서울역/용산역을 거쳐 경춘선 열차나 시외버스로 연결됩니다.`,
      },
      airport_transfer: { advice: '서울(용산)에서 ITX·시외버스로 화천까지 이동하세요.' },
    },
    journey_timeline: [{ step: 1, title: '화천 도착', duration: '1일' }],
  });
  assertSingleOverseasArrivalSentence(line);
  assert.match(line, /인천국제공항|ICN/);
  assert.match(line, /서울역\/용산역/);
});

test('제주 — 제주국제공항(CJU) 관문', () => {
  const line = resolveDomesticKoreaOverseasArrivalPlannerLine(JEJU, {
    categories: {
      airport_transfer: { advice: JEJU_LIVE_TRANSFER },
      transport: { advice: '카셰어링·뚜벅이 여행 팁' },
    },
    journey_timeline: [{ step: 1, title: '제주공항 도착', duration: '30분' }],
  });
  assertSingleOverseasArrivalSentence(line);
  assert.match(line, /제주국제공항|제주공항/);
  assert.match(line, /\(CJU\)/);
  assert.match(line, /이동·통신/);
  assert.doesNotMatch(line, /렌터카 셔틀/);
  assert.doesNotMatch(line, /제주도 내 교통수단/);
});

test('부산 — 김해국제공항(PUS) 관문', () => {
  const line = resolveDomesticKoreaOverseasArrivalPlannerLine(BUSAN, {
    categories: {
      airport_transfer: { advice: BUSAN_LIVE_TRANSFER },
      transport: { advice: '부산시티투어버스' },
    },
    journey_timeline: [{ step: 1, title: '김해공항 도착', duration: '40분' }],
  });
  assertSingleOverseasArrivalSentence(line);
  assert.match(line, /김해|국제공항/);
  assert.match(line, /\(PUS\)/);
  assert.match(line, /이동·통신/);
  assert.doesNotMatch(line, /부산김해경전철/);
  assert.doesNotMatch(line, /시내 교통/);
});

test('경주 — 툴킷 TAE 힌트여도 PUS 관문', () => {
  const line = resolveDomesticKoreaOverseasArrivalPlannerLine(GYEONGJU, {
    primary_arrival_airports_iata: ['TAE'],
    categories: {
      airport_transfer: { advice: '김해공항에서 KTX·버스로 경주까지 이동하세요.' },
    },
    journey_timeline: [{ step: 1, title: '경주 도착', duration: '2시간' }],
  });
  assert.ok(line);
  assert.match(line, /\(PUS\)/);
  assert.doesNotMatch(line, /\(TAE\)/);
});

test('후쿠오카 — 해외 장소는 한 줄 없음', () => {
  const line = resolveDomesticKoreaOverseasArrivalPlannerLine(FUKUOKA, {
    categories: {
      airport_transfer: { advice: '후쿠오카 공항에서 지하철로 시내 이동' },
      flight: { advice: 'ICN-FUK 직항' },
    },
    journey_timeline: [{ step: 1, title: 'FUK 도착', duration: '1시간' }],
  });
  assert.equal(line, null);
});

test('국내 — essentialGuide 없으면 숨김', () => {
  assert.equal(resolveDomesticKoreaOverseasArrivalPlannerLine(JEJU, null), null);
});