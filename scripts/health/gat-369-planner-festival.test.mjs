import assert from 'node:assert/strict';
import test from 'node:test';
import koreaOrigin from '../../src/pages/Home/data/koreaOriginCities.json' with { type: 'json' };
import {
  getFlightDestinationSearchHint,
  resolvePlannerFlightArrivalIata,
  resolveRentalPickupBannerInfo,
} from '../../src/utils/rentalAirportMatch.js';
import { placeMonthlyReasonCopy } from '../../src/pages/Home/lib/placeMonthlyReason.js';
import { resolvePlaceMonthlyPick } from '../../src/pages/Home/lib/placeMonthlyReason.js';
import { formatFestivalDetailDateRange } from '../../src/pages/Korea/festivalDateFilter.js';
import {
  buildTripcomPlannerFlightUrl,
  resolvePlannerTripcomFlightPrefill,
} from '../../src/utils/affiliate.js';
import { plannerAirportTransferPickupSubtext } from '../../src/utils/rentalAirportMatch.js';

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
const GYEONGJU = koreaPlace('gyeongju');
const JEJU = koreaPlace('jeju');
const BUSAN = koreaPlace('busan');
const FUKUOKA = {
  slug: 'fukuoka',
  name: '후쿠오카',
  lat: 33.59,
  lng: 130.4,
  country: '일본',
};
const GYEONGJU_TAE_GUIDE = { primary_arrival_airports_iata: ['TAE'] };

test('화천 — 국내 플래너 항공 채우기: 출발 비움·도착 ICN (ICN→ICN 없음)', () => {
  assert.equal(resolvePlannerFlightArrivalIata(HWACHEON), 'ICN');
  const prefill = resolvePlannerTripcomFlightPrefill(HWACHEON);
  assert.equal(prefill.usable, true);
  assert.equal(prefill.departureIata, null);
  assert.equal(prefill.arrivalIata, 'ICN');
  const url = new URL(buildTripcomPlannerFlightUrl(HWACHEON));
  assert.equal(url.searchParams.get('dAirportCode'), null);
  assert.equal(url.searchParams.get('aAirportCode'), 'ICN');
});

test('경주 — 툴킷 TAE보다 공항 매핑 PUS로 플래너·배너 일치', () => {
  assert.equal(resolvePlannerFlightArrivalIata(GYEONGJU), 'PUS');
  assert.equal(
    resolvePlannerFlightArrivalIata(GYEONGJU, { essentialGuide: GYEONGJU_TAE_GUIDE }),
    'PUS',
  );
  const banner = resolveRentalPickupBannerInfo(GYEONGJU, { essentialGuide: GYEONGJU_TAE_GUIDE });
  assert.equal(banner?.iata, 'PUS');
  const prefill = resolvePlannerTripcomFlightPrefill(GYEONGJU, { essentialGuide: GYEONGJU_TAE_GUIDE });
  assert.equal(prefill.usable, true);
  assert.equal(prefill.arrivalIata, 'PUS');
  assert.equal(prefill.departureIata, null);
});

test('플래너 공항 픽업 링크 부제에 도착 공항명(IATA) 표시', () => {
  const subtext = plannerAirportTransferPickupSubtext(GYEONGJU, null);
  assert.match(subtext, /김해|PUS/);
  assert.match(subtext, /\(PUS\)/);
});

test('국내 제주·화천·부산 — 기준 도착 공항 배너 SSOT', () => {
  assert.equal(resolveRentalPickupBannerInfo(JEJU)?.iata, 'CJU');
  assert.equal(resolveRentalPickupBannerInfo(HWACHEON)?.iata, 'ICN');
  assert.ok(resolveRentalPickupBannerInfo(BUSAN)?.linkHub?.iata === 'PUS' || resolveRentalPickupBannerInfo(BUSAN)?.iata === 'PUS');
});

test('화천 항공 힌트 — 관문 공항(ICN) 육상 이동 (도착지 오탐 문구 금지)', () => {
  const hint = getFlightDestinationSearchHint(HWACHEON);
  assert.doesNotMatch(hint, /화천.*도착/i);
  assert.match(hint, /ICN/);
  assert.match(hint, /관문|육상/);
});

test('제주 항공 힌트 — 직항 도착 공항 코드', () => {
  const hint = getFlightDestinationSearchHint(JEJU);
  assert.match(hint, /CJU/);
});

test('후쿠오카 항공 힌트 — 국내 분기 미적용', () => {
  const hint = getFlightDestinationSearchHint(FUKUOKA);
  assert.doesNotMatch(hint, /관문 공항에 도착한 뒤 육상/);
});

test('월간 픽 화천 — 축제 날짜 연도 표기', () => {
  const pick = resolvePlaceMonthlyPick({ slug: 'hwacheon', monthKey: '2027-01' });
  const copy = placeMonthlyReasonCopy(pick, 'ko');
  assert.match(copy.reason, /2027\.1\.9/);
  assert.doesNotMatch(copy.reason, /1\/9~1\/31/);
});

test('crosslink 축제 dateLabel — formatFestivalDetailDateRange 연도 포함', () => {
  const label = formatFestivalDetailDateRange('20270109', '20270131');
  assert.match(label, /2027\.1\.9/);
});