import assert from 'node:assert/strict';
import test from 'node:test';
import koreaOrigin from '../../src/pages/Home/data/koreaOriginCities.json' with { type: 'json' };
import {
  buildTripcomPlannerFlightUrl,
  resolvePlannerTripcomFlightPrefill,
} from '../../src/utils/affiliate.js';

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
const FUKUOKA = {
  slug: 'fukuoka',
  name: '후쿠오카',
  name_en: 'Fukuoka',
  country: '일본',
  lat: 33.5904,
  lng: 130.4017,
};

function tripAirportParams(location, options) {
  const url = new URL(buildTripcomPlannerFlightUrl(location, options));
  return {
    depart: url.searchParams.get('dAirportCode'),
    arrive: url.searchParams.get('aAirportCode'),
  };
}

test('국내 장소 — 플래너 항공 기본값은 출발 비움·도착만', () => {
  const cases = [
    [HWACHEON, 'ICN'],
    [JEJU, 'CJU'],
    [BUSAN, 'PUS'],
  ];
  for (const [place, expectedArrive] of cases) {
    const prefill = resolvePlannerTripcomFlightPrefill(place);
    assert.equal(prefill.usable, true, place.slug);
    assert.equal(prefill.departureIata, null, `${place.slug} departure`);
    assert.equal(prefill.arrivalIata, expectedArrive, `${place.slug} arrival`);
    assert.notEqual(prefill.departureIata, prefill.arrivalIata, `${place.slug} same OD`);
    const { depart, arrive } = tripAirportParams(place);
    assert.equal(depart, null, `${place.slug} url depart`);
    assert.equal(arrive, expectedArrive, `${place.slug} url arrive`);
  }
});

test('해외 장소 — 플래너 항공 출발 기본값(ICN) 유지', () => {
  const prefill = resolvePlannerTripcomFlightPrefill(FUKUOKA);
  assert.equal(prefill.usable, true);
  assert.equal(prefill.departureIata, 'ICN');
  assert.equal(prefill.arrivalIata, 'FUK');
  const { depart, arrive } = tripAirportParams(FUKUOKA);
  assert.equal(depart, 'ICN');
  assert.equal(arrive, 'FUK');
});

test('국내 장소 — 명시 출발은 prefill에 반영(폼 선택)', () => {
  const prefill = resolvePlannerTripcomFlightPrefill(JEJU, { departureIata: 'PUS' });
  assert.equal(prefill.usable, true);
  assert.equal(prefill.departureIata, 'PUS');
  assert.equal(prefill.arrivalIata, 'CJU');
});