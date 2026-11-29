import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { normActivitiesFrameKey } from '../../src/shared/serviceRegion/gygActivitiesFrameGuard.js';
import { selectTourListing } from '../../src/shared/serviceRegion/tourHomonymGuard.js';
import {
  canonCountry,
  isRelevanceExcludedQuery,
  selectCuratedCandidates,
  selectNearbyCandidates,
} from '../../src/shared/serviceRegion/gygNearbyFallback.js';
import { buildNearbyFallbackMap, renderRejectedMarkdown } from '../build-gyg-nearby-fallback.mjs';
import frameMap from '../../src/shared/serviceRegion/gygActivitiesFrameMap.json' with { type: 'json' };
import nearbyMap from '../../src/shared/serviceRegion/gygNearbyFallbackMap.json' with { type: 'json' };

const REASONS = new Set(['same-parent', 'same-country-180km', 'same-island-label', 'curated-flight']);

function onQuery(place) {
  return place.onQuery || '';
}

test('nearby candidates stay in-country, on-topic, and within 180 km', () => {
  const catalog = [
    {
      q: 'Saipan',
      name: '사이판',
      name_en: 'Saipan',
      country_en: 'Northern Mariana Islands',
      lat: 15.19,
      lng: 145.75,
      kind: 'spot',
      onQuery: 'Saipan',
    },
    {
      q: 'Rota',
      name: '로타',
      name_en: 'Rota',
      country_en: 'Northern Mariana Islands',
      lat: 14.15,
      lng: 145.2,
      kind: 'spot',
      onQuery: 'Rota',
    },
    {
      q: 'Guam',
      name: '괌',
      name_en: 'Guam',
      country_en: 'Guam',
      lat: 13.44,
      lng: 144.79,
      kind: 'spot',
      onQuery: 'Guam',
    },
    {
      q: 'Far Town',
      name: '먼 곳',
      name_en: 'Far Town',
      country_en: 'Northern Mariana Islands',
      lat: 20,
      lng: 145.7,
      kind: 'spot',
      onQuery: 'Far Town',
    },
    {
      q: 'Off Isle',
      name: '없는 섬',
      name_en: 'Off Isle',
      country_en: 'Northern Mariana Islands',
      lat: 15.05,
      lng: 145.7,
      kind: 'spot',
    },
  ];
  const tinian = {
    q: 'Tinian',
    name: '티니안',
    name_en: 'Tinian',
    country_en: 'Northern Mariana Islands',
    lat: 15,
    lng: 145.63,
    kind: 'spot',
  };
  const picked = selectNearbyCandidates(tinian, catalog, onQuery);
  assert.deepEqual(
    picked.map((row) => row.q),
    ['Saipan', 'Rota'],
  );
  assert.equal(picked[0].reason, 'same-country-180km');
  assert.ok(picked[0].km < picked[1].km);
  assert.equal(canonCountry('Indian Ocean'), '');
  assert.equal(canonCountry('USA'), 'united states');

  const park = {
    q: 'Saipan American Memorial Park',
    name: '사이판 아메리칸 메모리얼 파크',
    name_en: 'Saipan American Memorial Park',
    country_en: 'USA',
    lat: 15.2139,
    lng: 145.7194,
    kind: 'attr',
    onQuery: 'Saipan American Memorial Park',
  };
  const guam = {
    q: 'Guam',
    name_en: 'Guam',
    country_en: 'Guam',
    lat: 13.44,
    lng: 144.79,
    kind: 'spot',
    onQuery: 'Guam',
  };
  assert.deepEqual(selectNearbyCandidates(tinian, [park, guam], onQuery), []);
  const curated = selectCuratedCandidates(tinian, [park, guam], onQuery);
  assert.deepEqual(curated.map((row) => row.q), ['Saipan American Memorial Park']);
  assert.equal(curated[0].name, '사이판');
  assert.equal(curated[0].reason, 'curated-flight');
  assert.equal(curated[0].source, 'https://www.starmarianasair.com/flights-schedules');
  assert.deepEqual(
    selectCuratedCandidates(tinian, [park], onQuery, [
      {
        from: ['tinian'],
        toQuery: 'Saipan American Memorial Park',
        labelKo: '사이판',
        labelEn: 'Saipan',
        mode: 'flight',
        maxKm: 80,
        source: '',
      },
    ]),
    [],
  );
  assert.deepEqual(
    selectCuratedCandidates(tinian, [{ ...park, onQuery: '' }], onQuery),
    [],
  );

  const diego = {
    q: 'Diego Garcia',
    name_en: 'Diego Garcia',
    country_en: 'Indian Ocean',
    lat: -7.32,
    lng: 72.42,
  };
  assert.deepEqual(
    selectNearbyCandidates(
      diego,
      [
        {
          q: 'Male',
          name_en: 'Male',
          country_en: 'Maldives',
          lat: 4.17,
          lng: 73.5,
          onQuery: 'Male',
        },
      ],
      onQuery,
    ),
    [],
  );
});

test('same-island label repairs a split country string inside 25 km only', () => {
  const origin = {
    q: 'Saipan',
    name_en: 'Saipan',
    country_en: 'Northern Mariana Islands',
    lat: 15.19,
    lng: 145.75,
    kind: 'spot',
  };
  const park = {
    q: 'Saipan American Memorial Park',
    name: '사이판 아메리칸 메모리얼 파크',
    name_en: 'Saipan American Memorial Park',
    parentNameEn: 'Saipan',
    country_en: 'USA',
    lat: 15.22,
    lng: 145.72,
    kind: 'attr',
    onQuery: 'Saipan American Memorial Park',
  };
  const picked = selectNearbyCandidates(origin, [park], onQuery);
  assert.equal(picked.length, 1);
  assert.equal(picked[0].reason, 'same-island-label');
  assert.equal(picked[0].q, 'Saipan American Memorial Park');

  const farPark = { ...park, lat: 15.5, lng: 145.75 };
  assert.equal(selectNearbyCandidates(origin, [farPark], onQuery).length, 0);
});

test('nearest four distinct on queries are kept', () => {
  const origin = {
    q: 'Origin',
    name_en: 'Origin',
    country_en: 'Chile',
    lat: -33.45,
    lng: -70.66,
    kind: 'hub',
  };
  const catalog = [];
  for (let i = 0; i < 6; i += 1) {
    catalog.push({
      q: `Town ${i}`,
      name: `마을 ${i}`,
      name_en: `Town ${i}`,
      country_en: 'Chile',
      lat: -33.45 + i * 0.05,
      lng: -70.66,
      kind: 'settlement',
      onQuery: i === 3 ? 'Town 1' : `Town ${i}`,
    });
  }
  const picked = selectNearbyCandidates(origin, catalog, onQuery);
  assert.equal(picked.length, 4);
  assert.deepEqual(
    picked.map((row) => row.q),
    ['Town 0', 'Town 1', 'Town 2', 'Town 4'],
  );
  assert.ok(picked.every((row, index) => index === 0 || row.km >= picked[index - 1].km));
});

test('committed nearby map matches the offline rule', () => {
  const built = buildNearbyFallbackMap();
  assert.deepEqual(built.summary, nearbyMap.summary);
  assert.deepEqual(built.places, nearbyMap.places);
  assert.deepEqual(built.stillEmpty, nearbyMap.stillEmpty);
  assert.equal(nearbyMap.summary.frameEmpty, 127);
  assert.equal(nearbyMap.summary.liveEmpty, 1);
  assert.equal(nearbyMap.summary.nearby + nearbyMap.summary.stillEmpty, nearbyMap.summary.considered);
  assert.equal(nearbyMap.summary.nearby, 3);
  assert.equal(nearbyMap.summary.stillEmpty, 125);
  assert.deepEqual(
    nearbyMap.places.map((place) => place.q),
    ['Mercado Central', 'San Bernardo', 'Santiago'],
  );
  assert.equal(
    nearbyMap.places.some((place) => place.q === 'Diego Garcia' || place.q === 'Fukuoka'),
    false,
  );
  assert.ok(nearbyMap.stillEmpty.some((place) => place.q === 'Diego Garcia'));
  for (const place of nearbyMap.places) {
    assert.ok(place.candidates.length >= 1 && place.candidates.length <= 4);
    const seen = new Set();
    for (const candidate of place.candidates) {
      const key = normActivitiesFrameKey(candidate.q);
      assert.equal(seen.has(key), false);
      seen.add(key);
      assert.equal(frameMap.queries[key]?.v, 'on');
      assert.equal(frameMap.queries[key]?.q, candidate.q);
      assert.ok(candidate.km <= 180);
      assert.ok(REASONS.has(candidate.reason));
      if (candidate.reason.startsWith('curated-')) {
        assert.match(candidate.source, /^https:\/\//);
        assert.ok(candidate.via);
      }
      assert.equal(isRelevanceExcludedQuery(candidate.q), false);
    }
  }
  const tinianRow = nearbyMap.places.find((place) => place.q === 'Tinian');
  assert.equal(tinianRow, undefined);
  const tinianEmpty = nearbyMap.stillEmpty.find((place) => place.q === 'Tinian');
  assert.equal(tinianEmpty.reject, 'curated-destination-not-on');
  assert.equal(
    nearbyMap.places.find((place) => place.q === 'Santiago').candidates[0].q,
    'Palacio de La Moneda',
  );
  assert.equal(
    nearbyMap.places.find((place) => place.q === 'Mercado Central').candidates[0].q,
    'Santiago Plaza de Armas',
  );
  const diego = nearbyMap.stillEmpty.find((place) => place.q === 'Diego Garcia');
  assert.equal(diego.reject, 'non-country');
  assert.ok(diego.nearestOn);
  assert.equal(
    readFileSync(new URL('../../src/shared/serviceRegion/gygNearbyFallbackRejected.md', import.meta.url), 'utf8'),
    renderRejectedMarkdown(nearbyMap),
  );
});

test('listing keeps on and parent fallback, and uses nearby only when empty', () => {
  const fukuoka = selectTourListing(
    {
      slug: 'fukuoka',
      name: '후쿠오카',
      name_en: 'Fukuoka',
      country: '일본',
      country_en: 'Japan',
      lat: 33.5902,
      lng: 130.4017,
    },
    undefined,
    'Fukuoka',
  );
  assert.equal(fukuoka.status, 'primary');
  assert.equal(fukuoka.query, '후쿠오카');

  const romblon = selectTourListing({
    name: '롬블론',
    name_en: 'Romblon',
    country: '필리핀',
    country_en: 'Philippines',
    lat: 12.5789,
    lng: 122.2706,
  });
  assert.equal(romblon.status, 'fallback');
  assert.equal(romblon.query, 'Philippines');
  assert.equal(romblon.label.labelKo, '필리핀');

  const diego = selectTourListing(
    {
      slug: 'diego-garcia',
      name: '디에고 가르시아',
      name_en: 'Diego Garcia',
      country: '영국령 인도양 지역',
      country_en: 'Indian Ocean',
      lat: -7.3195,
      lng: 72.4229,
    },
    undefined,
    'Diego Garcia',
  );
  assert.equal(diego.status, 'empty');
  assert.equal(diego.query, null);

  const tinian = selectTourListing({
    slug: 'tinian',
    name: '티니안',
    name_en: 'Tinian',
    country: '북마리아나 제도',
    country_en: 'Northern Mariana Islands',
    lat: 14.97,
    lng: 145.63,
  });
  assert.equal(tinian.status, 'empty');
  assert.equal(tinian.query, null);
  assert.equal(tinian.displayEn, 'Tinian');

  const sanJoseTinian = selectTourListing({
    slug: 'san-jose-tinian',
    name: '티니안',
    name_en: 'San Jose (Tinian)',
    country_en: 'Northern Mariana Islands',
    lat: 14.97,
    lng: 145.63,
  });
  assert.equal(sanJoseTinian.status, 'empty');
  assert.equal(sanJoseTinian.query, null);
  assert.equal(sanJoseTinian.displayEn, 'Tinian');

  const santiago = selectTourListing({
    slug: 'santiago',
    name: '산티아고',
    name_en: 'Santiago',
    country: '칠레',
    country_en: 'Chile',
    lat: -33.4489,
    lng: -70.6693,
  });
  assert.equal(santiago.status, 'nearby');
  assert.equal(santiago.query, 'Palacio de La Moneda');
  assert.equal(santiago.label.labelKo, '산티아고 라 모네다');
  assert.ok(santiago.candidates.length >= 2);
  assert.equal(
    santiago.candidates.some((row) => row.query === 'Museo de la Memoria'),
    false,
  );

  const frame = {
    version: 1,
    queries: {
      'primary city': { q: 'Primary City', v: 'on' },
      'lonely isle': { q: 'Lonely Isle', v: 'off', countryEn: 'Philippines' },
    },
  };
  const primary = selectTourListing(
    { slug: 'primary-city', name_en: 'Primary City', country_en: 'France' },
    undefined,
    'Primary City',
    frame,
    {
      places: [
        {
          slug: 'primary-city',
          q: 'Primary City',
          candidates: [{ q: 'Other', name: '다른', nameEn: 'Other', km: 1, reason: 'same-country-180km' }],
        },
      ],
    },
  );
  assert.equal(primary.status, 'primary');
  assert.equal(primary.query, 'Primary City');

  const lonely = selectTourListing(
    {
      slug: 'lonely-isle',
      name: '외딴 섬',
      name_en: 'Lonely Isle',
      country_en: 'Philippines',
    },
    undefined,
    'Lonely Isle',
    frame,
    {
      places: [
        {
          slug: 'lonely-isle',
          q: 'Lonely Isle',
          candidates: [
            { q: 'Cebu', name: '세부', nameEn: 'Cebu', km: 12, reason: 'same-country-180km' },
            { q: 'Manila', name: '마닐라', nameEn: 'Manila', km: 40, reason: 'same-country-180km' },
          ],
        },
      ],
    },
  );
  assert.equal(lonely.status, 'nearby');
  assert.equal(lonely.query, 'Cebu');
  assert.equal(lonely.candidates[1].query, 'Manila');
});
