import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import {
  gatePlaceChatIntroWriteKey,
  gatePlaceWriteKey,
  gateSavedTripPlaceFields,
  isIrregularPlaceWriteKey,
} from '../../src/shared/place/placeWriteGate.js';
import {
  gateCanonicalPlaceWriteKey,
  recordInteractionWriteRaw,
} from '../../src/shared/place/placeWriteGateLookup.js';
import { isPlaceChatIntroKeyAccepted } from '../../src/pages/Home/lib/placeChatIntroLimits.js';
import { getPlaceStatsId } from '../../src/utils/travelSpotResolve.js';
import { PUBLISHED_PLACE_SLUG_LIST } from '../../src/edge/publishedPlaceSlugs.generated.js';

const IRREGULAR = [
  'search-37.5-127.0',
  'loc-35.1-129.0',
  'label-65.68--18.08',
  'city-37.5-127.0',
  'geo-0.000-0.000',
  'loc--38.46-190.52',
  '',
];

test('irregular write keys are refused after canonicalization', () => {
  for (const key of IRREGULAR) {
    const gated = gateCanonicalPlaceWriteKey(key);
    assert.equal(gated.ok, false, key);
  }
  assert.equal(isIrregularPlaceWriteKey('search-37.5-127.0'), true);
  assert.equal(isIrregularPlaceWriteKey('Akureyri'), true);
  assert.equal(gateCanonicalPlaceWriteKey('Akureyri').slug, 'akureyri');
  assert.equal(gateCanonicalPlaceWriteKey('Akureyri City').ok, true);
  assert.equal(gateCanonicalPlaceWriteKey('SEOUL').slug, 'seoul');
});

test('alias slugs canonicalize before write', () => {
  assert.equal(gateCanonicalPlaceWriteKey('chuncheon-si').slug, 'chuncheon');
  assert.equal(gateCanonicalPlaceWriteKey('gangwon-do').slug, 'gangwon');
  assert.equal(gateCanonicalPlaceWriteKey('jeju-si').slug, 'jeju');
  assert.equal(gatePlaceWriteKey('gangwon-do').slug, 'gangwon');
  assert.equal(gatePlaceWriteKey('jeju-si').slug, 'jeju');
});

test('canonical latin keys pass the write gate', () => {
  for (const key of ['akureyri', 'ostersund', 'oulu', 'seogwipo', 'junggu']) {
    const gated = gateCanonicalPlaceWriteKey(key);
    assert.equal(gated.ok, true, key);
    assert.equal(gated.slug, key, key);
  }
});

test('magazine @en keys stay writable on the canonical base', () => {
  for (const key of ['haedong-yonggungsa@en', 'tahiti@en', 'Tahiti@en']) {
    const gated = gateCanonicalPlaceWriteKey(key);
    assert.equal(gated.ok, true, key);
    assert.match(gated.key, /@en$/);
    assert.equal(gated.slug, key.replace(/@en$/i, '').toLowerCase());
  }
  assert.equal(gateCanonicalPlaceWriteKey('search-1-2@en').ok, false);
});

test('place_chat_intro keeps display names and @en, rejects synthetic keys', () => {
  assert.equal(gatePlaceChatIntroWriteKey('경복궁').ok, true);
  assert.equal(gatePlaceChatIntroWriteKey('Japan Osaka@en').ok, true);
  assert.equal(isPlaceChatIntroKeyAccepted('Japan Osaka@en'), true);
  assert.equal(gatePlaceChatIntroWriteKey('search-37.5-127.0').ok, false);
  assert.equal(isPlaceChatIntroKeyAccepted('loc-1-2@en'), false);
});

test('saved_trips rejects synthetic destination/slug keys', () => {
  assert.equal(gateSavedTripPlaceFields({ destination: '춘천' }).ok, true);
  assert.equal(gateSavedTripPlaceFields({ destination: 'search-1-2' }).ok, false);
  assert.equal(
    gateSavedTripPlaceFields({ destination: '춘천', curation_data: { slug: 'loc-1-2' } }).ok,
    false,
  );
});

test('migration SQL gates stats RPCs without ALTER/DROP', () => {
  const sql = readFileSync(
    new URL('../../supabase/migrations/20261223053000_place_write_gate.sql', import.meta.url),
    'utf8',
  );
  assert.match(sql, /CREATE OR REPLACE FUNCTION public\.increment_place_stats/);
  assert.match(sql, /CREATE OR REPLACE FUNCTION public\.record_place_visit/);
  assert.match(sql, /CREATE OR REPLACE FUNCTION public\.persist_place_gallery/);
  assert.match(sql, /CREATE OR REPLACE FUNCTION public\.save_place_chat_intro/);
  assert.match(sql, /place_stats_write_key/);
  const ddl = sql.replace(/--.*$/gm, '');
  assert.doesNotMatch(ddl, /\bALTER TABLE\b/i);
  assert.doesNotMatch(ddl, /\bDROP\b/i);
});

test('edge shared placeWriteGate re-exports load as functions', async () => {
  const edgeGate = await import('../../supabase/functions/_shared/placeWriteGate.js');
  const names = Object.keys(edgeGate);
  assert.ok(names.length > 0);
  for (const name of names) {
    assert.equal(typeof edgeGate[name], 'function', name);
  }
  for (const name of [
    'canonicalizePlaceWriteKey',
    'gateCanonicalPlaceWriteKey',
    'gateCanonicalPlaceWriteKeyWithAlias',
    'gatePlaceChatIntroWriteKey',
    'gatePlaceWriteKey',
    'isIrregularPlaceWriteKey',
    'lookupPlaceAliasCanonical',
    'splitPlaceWriteLocaleKey',
  ]) {
    assert.equal(typeof edgeGate[name], 'function', name);
  }
});

test('edge write entry points call the canonical write gate', () => {
  for (const rel of [
    '../../supabase/functions/update-place-toolkit/index.ts',
    '../../supabase/functions/update-place-wiki/index.ts',
    '../../supabase/functions/generate-place-magazine/index.ts',
    '../../supabase/functions/fetch-place-videos/index.ts',
  ]) {
    const src = readFileSync(new URL(rel, import.meta.url), 'utf8');
    assert.match(src, /gateCanonicalPlaceWriteKeyWithAlias/, rel);
  }
});

test('client write entry points look up place_alias before save', () => {
  const files = {
    '../../src/shared/api/supabase.js': /lookupPlaceAliasCanonical/,
    '../../src/shared/api/placeGalleryPersist.js': /gateCanonicalPlaceWriteKeyWithAlias/,
    '../../src/hooks/usePlaceReviews.js': /gateCanonicalPlaceWriteKeyWithAlias/,
    '../../src/pages/DailyReport/Write.jsx': /gateCanonicalPlaceWriteKeyWithAlias/,
    '../../src/pages/Home/hooks/useTravelData.js': /gateCanonicalPlaceWriteKeyWithAlias/,
  };
  for (const [rel, re] of Object.entries(files)) {
    const src = readFileSync(new URL(rel, import.meta.url), 'utf8');
    assert.match(src, re, rel);
  }
});

test('recordInteraction place objects canonicalize to published slugs', () => {
  const places = [
    [{ slug: 'chuncheon', name: '춘천', name_en: 'Chuncheon', country: '대한민국' }, 'chuncheon'],
    [{ slug: 'akureyri', name: 'Akureyri', name_en: 'Akureyri', country: 'Iceland' }, 'akureyri'],
    [{ slug: 'jeju', name: '제주', name_en: 'Jeju', country: '대한민국' }, 'jeju'],
    [{ name: '춘천', name_ko: '춘천', country: '한국' }, 'chuncheon'],
    [{ name: 'Akureyri', name_en: 'Akureyri' }, 'akureyri'],
    [{ name: '제주', name_ko: '제주', country: '한국' }, 'jeju'],
  ];
  for (const [place, slug] of places) {
    const objectGate = gateCanonicalPlaceWriteKey(place);
    assert.equal(objectGate.ok, false, 'plain object must be refused');
    assert.notEqual(objectGate.slug, 'object-object');
    const rawPlaceId = getPlaceStatsId(place);
    const writeRaw = recordInteractionWriteRaw(place, rawPlaceId);
    const gated = gateCanonicalPlaceWriteKey(writeRaw);
    assert.equal(gated.ok, true, slug);
    assert.equal(gated.slug, slug, slug);
    assert.notEqual(gated.slug, 'object-object');
  }
  const supabaseSrc = readFileSync(new URL('../../src/shared/api/supabase.js', import.meta.url), 'utf8');
  assert.match(supabaseSrc, /recordInteractionWriteRaw/);
  assert.doesNotMatch(supabaseSrc, /gateCanonicalPlaceWriteKey\(placeIdOrLocation/);
  assert.doesNotMatch(supabaseSrc, /gateInput = typeof placeIdOrLocation === 'object'/);
});

test('published city- attraction slugs and compact aliases stay writable', () => {
  for (const key of [
    'city-botanic-gardens-brisbane',
    'city-gallery-klagenfurt',
    'city-mosque-kota-kinabalu',
    'city-of-arts-and-sciences',
    'city-palace-jaipur',
    'city-park-new-orleans',
    'citybotanicgardensbrisbane',
    'citygalleryklagenfurt',
    'citymosquekotakinabalu',
    'cityofartsandsciences',
    'citypalacejaipur',
    'cityparkneworleans',
    'city-palace-jaipur@en',
    'cityparkneworleans@en',
  ]) {
    const gated = gateCanonicalPlaceWriteKey(key);
    assert.equal(gated.ok, true, key);
    assert.notEqual(gated.slug, '');
  }
  assert.equal(gateCanonicalPlaceWriteKey('city-37.5-127.0').ok, false);
});

test('all published place slugs pass the write gate', () => {
  assert.equal(PUBLISHED_PLACE_SLUG_LIST.length, 12774);
  const rejected = [];
  for (const slug of PUBLISHED_PLACE_SLUG_LIST) {
    const gated = gateCanonicalPlaceWriteKey(slug);
    if (!gated.ok) rejected.push(slug);
  }
  assert.deepEqual(rejected, []);
});

test('geo write keys keep decimals and refuse invalid coordinates', () => {
  for (const key of ['geo-37.5-127.0', 'geo--33.868-151.209']) {
    const gated = gateCanonicalPlaceWriteKey(key);
    assert.equal(gated.ok, true, key);
    assert.equal(gated.slug, key, key);
  }
  for (const key of [
    'geo-91-10',
    'geo-37.5-181.0',
    'geo-0.000-0.000',
    'geo--0.000-0.000',
    'geo-0-0',
    'geo--0-0',
  ]) {
    assert.equal(gateCanonicalPlaceWriteKey(key).ok, false, key);
  }
});

test('control characters in the original write key are refused', () => {
  for (const key of ['a\nb', 'a\tb', 'a\x00b', 'a\rb']) {
    assert.equal(gateCanonicalPlaceWriteKey(key).ok, false, JSON.stringify(key));
    assert.equal(gatePlaceWriteKey(key).ok, false, JSON.stringify(key));
  }
});

test('logbook edit keeps the stored place_slug when the new key is refused', () => {
  const src = readFileSync(new URL('../../src/pages/DailyReport/Write.jsx', import.meta.url), 'utf8');
  assert.match(src, /existingPlaceSlug/);
  assert.match(src, /if \(isEditMode && existingPlaceSlug\) return existingPlaceSlug/);
});

test('SQL write gate matches production RPC signatures and narrow city coords', () => {
  const sql = readFileSync(
    new URL('../../supabase/migrations/20261223053000_place_write_gate.sql', import.meta.url),
    'utf8',
  );
  assert.match(sql, /CREATE OR REPLACE FUNCTION public\.increment_place_stats\(p_id text, i_type text\)/);
  assert.match(sql, /CREATE OR REPLACE FUNCTION public\.record_place_visit\(p_place_id text, p_lat double precision, p_lng double precision, p_name_ko text DEFAULT NULL::text, p_name_en text DEFAULT NULL::text\)/);
  assert.match(sql, /RETURNS void/);
  assert.match(sql, /SECURITY DEFINER/);
  assert.match(sql, /SET search_path TO ''/);
  assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.increment_place_stats\(text, text\) TO postgres, anon, authenticated, service_role/);
  assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.record_place_visit\(text, double precision, double precision, text, text\) TO postgres, anon, authenticated, service_role/);
  assert.match(sql, /place_stats_write_key/);
  assert.doesNotMatch(sql, /\^\(search\|loc\|label\|city\)-/);
  assert.match(sql, /\^city--\?\[0-9\]/);
  assert.match(sql, /abs\(v_lat\)|abs\(\(regexp_match\(p, '\^geo-/);
});
