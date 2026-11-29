import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { buildGygActivitiesSearchQuery } from '../../src/components/PlaceCard/tabs/planner/locationRules.js';
import { resolveTourPlaceQuery, selectTourListing } from '../../src/shared/serviceRegion/tourHomonymGuard.js';
import {
  normActivitiesFrameKey,
  resolveGygFrameGuard,
} from '../../src/shared/serviceRegion/gygActivitiesFrameGuard.js';
import frameMap from '../../src/shared/serviceRegion/gygActivitiesFrameMap.json' with { type: 'json' };

const ROMBLON_ISLAND = {
  name: '롬블론',
  name_ko: '롬블론',
  name_en: 'Romblon',
  country: '필리핀',
  country_en: 'Philippines',
  lat: 12.5789,
  lng: 122.2706,
};

const MOCK_MAP = {
  version: 1,
  queries: {
    'hidden cove': {
      q: 'Hidden Cove',
      v: 'off',
      fb: 'Philippines',
      ko: '필리핀',
      en: 'Philippines',
      countryEn: 'Philippines',
    },
    philippines: { q: 'Philippines', v: 'on' },
    'nowhere land': { q: 'Nowhere Land', v: 'off', countryEn: 'Atlantis' },
    atlantis: { q: 'Atlantis', v: 'off' },
    paris: { q: 'Paris', v: 'on' },
  },
};

test('Romblon island card and village pin use the Philippines fallback', () => {
  assert.equal(buildGygActivitiesSearchQuery(ROMBLON_ISLAND), 'Philippines');
  const live = selectTourListing(ROMBLON_ISLAND);
  assert.equal(live.status, 'fallback');
  assert.equal(live.query, 'Philippines');
  assert.equal(live.label.labelKo, '필리핀');
  assert.equal(live.label.labelEn, 'Philippines');

  const junk = [
    { title: 'From Munich: Rothenburg and Romantic Road Day Trip by Bus', location: 'Rothenburg' },
    { title: 'Rainbow Mountain day tour', location: 'Peru' },
  ];
  const listed = selectTourListing(ROMBLON_ISLAND, junk, 'Romblon');
  assert.equal(listed.status, 'fallback');
  assert.equal(listed.query, 'Philippines');
  assert.deepEqual(listed.products, []);

  const village = {
    name: '롬블론',
    name_en: 'San Jose',
    country: '필리핀',
    country_en: 'Philippines',
    lat: 12.57,
    lng: 122.27,
  };
  const villageLive = selectTourListing(village);
  assert.equal(villageLive.status, 'fallback');
  assert.equal(villageLive.query, 'Philippines');
});

test('activities.frame map: on-topic query, parent fallback, empty, unknown', () => {
  const cove = {
    name: 'Hidden Cove',
    name_en: 'Hidden Cove',
    country: '필리핀',
    country_en: 'Philippines',
  };
  const fallback = resolveGygFrameGuard(cove, 'Hidden Cove', MOCK_MAP);
  assert.equal(fallback.kind, 'fallback');
  assert.equal(fallback.query, 'Philippines');
  assert.equal(fallback.labelKo, '필리핀');
  const viaListing = selectTourListing(cove, undefined, 'Hidden Cove', MOCK_MAP);
  assert.equal(viaListing.status, 'fallback');
  assert.equal(viaListing.query, 'Philippines');

  const paris = resolveGygFrameGuard(
    { name_en: 'Paris', country_en: 'France' },
    'Paris',
    MOCK_MAP,
  );
  assert.equal(paris.kind, 'primary');
  assert.equal(paris.query, 'Paris');

  const empty = resolveGygFrameGuard(
    { name_en: 'Nowhere Land', country_en: 'Atlantis' },
    'Nowhere Land',
    MOCK_MAP,
  );
  assert.equal(empty.kind, 'empty');
  const emptyListing = selectTourListing(
    { name_en: 'Nowhere Land', country_en: 'Atlantis' },
    undefined,
    'Nowhere Land',
    MOCK_MAP,
  );
  assert.equal(emptyListing.status, 'empty');
  assert.equal(emptyListing.query, null);

  assert.equal(resolveGygFrameGuard(cove, 'Totally Unknown Atoll', MOCK_MAP), null);
  const unknown = selectTourListing(
    { name_en: 'Totally Unknown Atoll', country_en: 'Philippines' },
    undefined,
    'Totally Unknown Atoll',
    MOCK_MAP,
  );
  assert.equal(unknown.status, 'primary');
  assert.equal(unknown.query, 'Totally Unknown Atoll');
});

test('committed activities.frame map wires off-topic queries to a parent or empty', () => {
  const raw = readFileSync(
    resolve(import.meta.dirname, '../../src/shared/serviceRegion/gygActivitiesFrameMap.json'),
    'utf8',
  );
  assert.equal(raw.includes('LRKVVU4'), false);
  assert.equal(frameMap.version, 1);
  const { summary } = frameMap;
  assert.ok(summary.places > 1000);
  assert.equal(summary.onTopic + summary.fallback + summary.empty, summary.places);
  const queries = frameMap.queries;
  const off = Object.values(queries).find((row) => {
    if (row.v === 'on' || !row.fb) return false;
    const parent = queries[normActivitiesFrameKey(row.fb)];
    if (parent?.v !== 'on') return false;
    const location = {
      name: row.q,
      name_en: row.q,
      country: row.ko || row.countryEn,
      country_en: row.countryEn || row.en,
    };
    const plan = resolveTourPlaceQuery(location);
    return !plan?.directFallback && !plan?.liveEmpty && !plan?.blockBare;
  });
  assert.ok(off);
  const location = {
    name: off.q,
    name_en: off.q,
    country: off.ko || off.countryEn,
    country_en: off.countryEn || off.en,
  };
  const live = selectTourListing(location, undefined, off.q);
  assert.equal(live.status, 'fallback');
  assert.equal(live.query, queries[normActivitiesFrameKey(off.fb)].q);
});

test('Hangul alias keys survive normalization', () => {
  assert.equal(normActivitiesFrameKey('후쿠오카'), '후쿠오카');
  assert.equal(normActivitiesFrameKey('São Paulo'), 'sao paulo');
});

test('Fukuoka keeps its own tours; Romblon falls back; Diego Garcia stays empty', () => {
  const fukuoka = selectTourListing({
    slug: 'fukuoka',
    name: '후쿠오카',
    name_en: 'Fukuoka',
    country: '일본',
    country_en: 'Japan',
    lat: 33.5902,
    lng: 130.4017,
  }, undefined, 'Fukuoka');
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

  const diego = selectTourListing({
    slug: 'diego-garcia',
    name: '디에고 가르시아',
    name_en: 'Diego Garcia',
    country: '영국령 인도양 지역',
    country_en: 'Indian Ocean',
    lat: -7.3195,
    lng: 72.4229,
  }, undefined, 'Diego Garcia');
  assert.equal(diego.status, 'empty');
  assert.equal(diego.query, null);
});
