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
  assert.ok(line);
  assert.match(line, /^해외에서 도착하는 경우:/);
  assert.match(line, /인천국제공항|ICN/);
});

test('제주 — 제주국제공항(CJU) 관문', () => {
  const line = resolveDomesticKoreaOverseasArrivalPlannerLine(JEJU, {
    categories: {
      airport_transfer: { advice: '제주공항에서 렌터카·시내버스로 숙소까지 이동하세요.' },
    },
    journey_timeline: [{ step: 1, title: '제주공항 도착', duration: '30분' }],
  });
  assert.ok(line);
  assert.match(line, /제주국제공항|제주공항/);
  assert.match(line, /\(CJU\)/);
});

test('부산 — 김해국제공항(PUS) 관문', () => {
  const line = resolveDomesticKoreaOverseasArrivalPlannerLine(BUSAN, {
    categories: {
      airport_transfer: { advice: '김해공항에서 지하철 2호선 또는 택시로 시내로 이동하세요.' },
    },
    journey_timeline: [{ step: 1, title: '김해공항 도착', duration: '40분' }],
  });
  assert.ok(line);
  assert.match(line, /김해|국제공항/);
  assert.match(line, /\(PUS\)/);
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

test('국내 — 공항·이동 데이터 없으면 숨김', () => {
  assert.equal(
    resolveDomesticKoreaOverseasArrivalPlannerLine(JEJU, {
      journey_timeline: [{ step: 1, title: '제주', duration: '1일' }],
    }),
    null,
  );
});