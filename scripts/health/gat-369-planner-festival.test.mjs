import assert from 'node:assert/strict';
import test from 'node:test';
import koreaOrigin from '../../src/pages/Home/data/koreaOriginCities.json' with { type: 'json' };
import {
  resolvePlannerFlightArrivalIata,
  resolveRentalPickupBannerInfo,
} from '../../src/utils/rentalAirportMatch.js';
import {
  buildTripcomPlannerFlightUrl,
  resolvePlannerTripcomFlightPrefill,
} from '../../src/utils/affiliate.js';
import { plannerAirportTransferPickupSubtext } from '../../src/components/PlaceCard/tabs/planner/utils.js';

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