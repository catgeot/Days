import assert from 'node:assert/strict';
import test from 'node:test';
import { getPlaceTitleLines } from '../../src/components/PlaceCard/common/locationDisplay.js';
import { buildGygActivitiesSearchQuery } from '../../src/components/PlaceCard/tabs/planner/locationRules.js';
import { resolveGlobeLabelPinFields } from '../../src/pages/Home/lib/resolveGlobeLabelPin.js';
import { settlementToPlacePin } from '../../src/pages/Home/lib/mapboxSettlementPlaces.js';
import {
  homonymAuditRow,
  selectTourListing,
} from '../../src/shared/serviceRegion/tourHomonymGuard.js';
import travelSpotsList from '../../src/pages/Home/data/travelSpots-list.json' with { type: 'json' };
import settlements from '../../src/pages/Home/data/mapboxSettlementPlaces.json' with { type: 'json' };
import { TRAVEL_SPOTS } from '../../src/pages/Home/data/travelSpots.js';

const TINIAN_LABEL = {
  clickedLabel: '티니안',
  clickedLabelEn: 'San Jose (Tinian)',
  address: {
    name_en: 'Marpo Heights',
    country: '북마리아나 제도',
    country_en: 'Northern Mariana Islands',
  },
  lat: 14.97,
  lng: 145.63,
};

test('Tinian globe label — subtitle and tour query use Tinian, not San Jose', () => {
  const fields = resolveGlobeLabelPinFields(TINIAN_LABEL);
  assert.equal(fields.name, '티니안');
  assert.equal(fields.name_en, 'Tinian');
  assert.equal(fields.slug, 'tinian');
  const location = { ...fields, ...TINIAN_LABEL.address, lat: TINIAN_LABEL.lat, lng: TINIAN_LABEL.lng, name_en: fields.name_en, name: fields.name };
  const { primaryName, secondaryName } = getPlaceTitleLines(location);
  assert.equal(primaryName, '티니안');
  assert.equal(secondaryName, 'Tinian');
  assert.equal(buildGygActivitiesSearchQuery(location), null);
  const live = selectTourListing(location);
  assert.equal(live.status, 'nearby');
  assert.equal(live.query, 'Saipan American Memorial Park');
  assert.equal(live.label.labelKo, '사이판');
  assert.equal(live.displayEn, 'Tinian');
});

test('Tinian stored English "San Jose (Tinian)" does not survive into the card or the query', () => {
  const location = {
    slug: 'san-jose-tinian',
    name: '티니안',
    name_ko: '티니안',
    name_en: 'San Jose (Tinian)',
    country: '북마리아나 제도',
    country_en: 'Northern Mariana Islands',
    lat: 14.97,
    lng: 145.63,
  };
  const { secondaryName } = getPlaceTitleLines(location);
  assert.equal(secondaryName, 'Tinian');
  assert.equal(buildGygActivitiesSearchQuery(location), null);
  const live = selectTourListing(location);
  assert.equal(live.status, 'nearby');
  assert.equal(live.query, 'Saipan American Memorial Park');
  assert.equal(live.displayEn, 'Tinian');
});

test('unrelated San Jose products are dropped; parent region is the fallback', () => {
  const location = {
    name: '티니안',
    name_en: 'San Jose (Tinian)',
    country_en: 'Northern Mariana Islands',
    lat: 14.97,
    lng: 145.63,
  };
  const yosemite = [
    {
      title: '요세미티 국립공원 및 자이언트 세쿼이아 여행',
      location: 'San Jose, California',
      country: 'United States',
    },
  ];
  const wrong = selectTourListing(location, yosemite, 'San Jose (Tinian)');
  assert.equal(wrong.status, 'empty');
  assert.equal(wrong.query, null);
  assert.deepEqual(wrong.products, []);
  const live = selectTourListing(location);
  assert.equal(live.status, 'nearby');
  assert.equal(live.query, 'Saipan American Memorial Park');
  assert.equal(live.displayEn, 'Tinian');

  const tinianTours = [{ title: 'Tinian North Field historical tour', location: 'Tinian' }];
  const right = selectTourListing(location, tinianTours, 'Tinian');
  assert.equal(right.status, 'primary');
  assert.equal(right.query, 'Tinian');
  assert.equal(right.products.length, 1);

  const noParent = selectTourListing(
    {
      name: 'Paris',
      name_en: 'Paris',
      country_en: 'United States',
      lat: 33.66,
      lng: -95.55,
    },
    [{ title: 'Eiffel Tower skip the line', location: 'Paris, France' }],
    'Paris',
  );
  assert.equal(noParent.status, 'empty');
  assert.equal(noParent.query, null);
  assert.deepEqual(noParent.products, []);
});

test('famous default cities keep a bare tour query', () => {
  const paris = TRAVEL_SPOTS.find((spot) => spot.slug === 'paris');
  assert.ok(paris);
  assert.equal(buildGygActivitiesSearchQuery(paris), 'Paris');
  const sanJose = {
    slug: 'san-jose',
    name: '산호세',
    name_en: 'San Jose',
    country: '미국',
    country_en: 'USA',
    lat: 37.3382,
    lng: -121.8863,
  };
  assert.equal(buildGygActivitiesSearchQuery(sanJose), 'San Jose');
  assert.equal(getPlaceTitleLines(sanJose).primaryName, '산호세');
  assert.equal(getPlaceTitleLines(sanJose).secondaryName, 'San Jose');
});

test('clear homonym settlements query the local place, not the famous city', () => {
  const cases = [
    ['boston-cambridge', 'Boston Cambridge'],
    ['washington-dc-alexandria', 'National Mall'],
    ['hobart-kingston', 'Kingston Tasmania'],
    ['london-richmond', 'Richmond London'],
  ];
  for (const [placeId, query] of cases) {
    const row = settlements.find((hub) => (hub.settlements || []).some((s) => s.placeId === placeId));
    const settlement = row.settlements.find((s) => s.placeId === placeId);
    const pin = settlementToPlacePin(row, settlement);
    assert.equal(buildGygActivitiesSearchQuery(pin), query, placeId);
    const title = getPlaceTitleLines(pin);
    assert.doesNotMatch(title.secondaryName, /San Jose/i);
  }
});

test('place catalog has no bare homonym tour query outside its home city', () => {
  const rows = [];
  for (const spot of travelSpotsList) {
    const full = TRAVEL_SPOTS.find((row) => row.slug === spot.slug) || spot;
    rows.push(homonymAuditRow({ ...spot, ...full }));
  }
  for (const hub of settlements) {
    for (const settlement of hub.settlements || []) {
      rows.push(homonymAuditRow(settlementToPlacePin(hub, settlement)));
    }
  }
  const high = rows.filter((row) => row.risk === 'high');
  assert.deepEqual(
    high.map((row) => `${row.id}|${row.raw}|${row.query}`),
    [],
  );
  const tinian = homonymAuditRow({
    slug: 'tinian',
    name: '티니안',
    name_en: 'San Jose (Tinian)',
    country_en: 'Northern Mariana Islands',
    lat: 14.97,
    lng: 145.63,
  });
  assert.equal(tinian.fixed, true);
  assert.equal(tinian.query, '');
  const romblon = {
    name: '롬블론',
    name_ko: '롬블론',
    name_en: 'San Jose',
    country_en: 'Philippines',
  };
  const romblonLive = selectTourListing(romblon);
  assert.equal(romblonLive.status, 'fallback');
  assert.equal(romblonLive.query, 'Philippines');
  assert.equal(romblonLive.label.labelKo, '필리핀');
  assert.equal(buildGygActivitiesSearchQuery(romblon), 'Philippines');
});
