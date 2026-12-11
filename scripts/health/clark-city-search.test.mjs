import assert from 'node:assert/strict';
import test from 'node:test';

import { getLocalizedPlaceDesc } from '../../src/pages/Home/lib/placeSeoText.js';
import { resolvePlaceTargetFromSlug } from '../../src/pages/Home/lib/placeRouteHydrate.js';
import { buildLocalSearchSuggestions } from '../../src/pages/Home/lib/searchSuggestions.js';

const CLARK_DESC =
  '필리핀 팜팡가의 클락 프리포트예요. 중부 루손의 관광·항공 거점이고, 앙헬레스에서 약 5km 거리의 클락국제공항(CRK)이 관문이에요.';

function clarkCard(query) {
  return buildLocalSearchSuggestions(query).find((item) => item.slug === 'clark');
}

test('search 클락 and Clark returns the Clark city card', () => {
  for (const query of ['클락', 'Clark']) {
    const card = clarkCard(query);
    assert.ok(card, query);
    assert.equal(card.name, '클락', query);
    assert.equal(card.name_en, 'Clark', query);
    assert.equal(card.country, '필리핀', query);
    assert.equal(card.country_en, 'Philippines', query);
    assert.equal(card.slug, 'clark', query);
    assert.equal(card.lat, 15.186, query);
    assert.equal(card.lng, 120.56, query);
    assert.notEqual(card.name, '클락스데일', query);
  }
});

test('clark place route matches the Cebu-style travel spot', () => {
  const place = resolvePlaceTargetFromSlug('clark');
  const cebu = resolvePlaceTargetFromSlug('cebu');
  assert.equal(place?.slug, 'clark');
  assert.equal(place?.name, '클락');
  assert.equal(place?.name_en, 'Clark');
  assert.equal(place?.country, '필리핀');
  assert.equal(place?.id, 397);
  assert.equal(place?.uiPlace, undefined);
  assert.equal(typeof cebu?.desc, 'string');
  assert.ok(place.desc.length >= 60 && place.desc.length <= 130);
  assert.equal(place.desc, CLARK_DESC);
  assert.match(place.desc, /예요|이에요/);
  assert.doesNotMatch(place.desc, /한다|된다|합니다|입니다/);
  assert.equal(getLocalizedPlaceDesc(place, 'ko'), CLARK_DESC);
  const en = getLocalizedPlaceDesc(place, 'en');
  assert.match(en, /Clark/);
  assert.match(en, /Pampanga/);
  assert.equal(/[\u3131-\u318e\uac00-\ud7a3]/.test(en), false);
});
