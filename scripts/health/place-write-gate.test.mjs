import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import {
  gatePlaceChatIntroWriteKey,
  gatePlaceWriteKey,
  gateSavedTripPlaceFields,
  isIrregularPlaceWriteKey,
} from '../../src/shared/place/placeWriteGate.js';
import { gateCanonicalPlaceWriteKey } from '../../src/shared/place/placeWriteGateLookup.js';
import { isPlaceChatIntroKeyAccepted } from '../../src/pages/Home/lib/placeChatIntroLimits.js';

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
