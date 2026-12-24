import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  isGenericMooniDestinationKeyword,
  resolveDestinationFromChat,
  resolveSessionBoundSpot,
} from '../../src/utils/resolveDestinationFromChat.js';
import {
  resolveMooniTurnCatalogSlug,
  resolveMooniTurnChipDestination,
  resolveMooniTurnDestinationName,
} from '../../src/pages/Home/lib/mooniTurnDestinationMeta.js';

const GANGWON_WINTER = '강원 겨울 여행 추천해줘';

test('theme keyword 겨울여행 is not a destination alias', () => {
  assert.equal(isGenericMooniDestinationKeyword('겨울여행'), true);
  assert.equal(isGenericMooniDestinationKeyword('가족여행'), true);
  assert.equal(isGenericMooniDestinationKeyword('국내여행'), false);
  assert.equal(isGenericMooniDestinationKeyword('삿포로'), false);
});

test('강원 겨울 여행 — binds 강원, not sapporo keyword spill', () => {
  const r = resolveDestinationFromChat(GANGWON_WINTER, [], 'MOONi');
  assert.equal(r.confidence, 'high');
  assert.equal(r.name, '강원');
  assert.equal(r.slug, null);
  assert.notEqual(r.slug, 'sapporo');
  assert.equal(r.candidates?.[0]?.reason, 'region');
});

test('겨울 여행 alone does not bind sapporo', () => {
  const r = resolveDestinationFromChat('겨울 여행 추천해줘', [], 'MOONi');
  assert.notEqual(r.slug, 'sapporo');
  assert.notEqual(r.name, '삿포로');
});

test('sapporo session + 강원 겨울 여행 rebinds to 강원', () => {
  const history = [
    {
      role: 'user',
      text: '삿포로 3박',
      confirmedDestination: { slug: 'sapporo', name: '삿포로' },
    },
  ];
  const r = resolveDestinationFromChat(GANGWON_WINTER, history, '삿포로');
  assert.equal(r.confidence, 'high');
  assert.equal(r.name, '강원');
  assert.equal(r.slug, null);
});

test('explicit 삿포로 winter ask still binds sapporo', () => {
  const r = resolveDestinationFromChat('삿포로 겨울 여행 추천해줘', [], 'MOONi');
  assert.equal(r.confidence, 'high');
  assert.equal(r.slug, 'sapporo');
});

test('name-only 강원 rebind does not keep previous sapporo slug for CTA', () => {
  const resolution = resolveDestinationFromChat(GANGWON_WINTER, [], '삿포로');
  const lookupTripBinding =
    resolution?.confidence === 'high' &&
    resolution.source === 'lookup' &&
    resolution.name
      ? resolution
      : null;
  const slug = resolveMooniTurnCatalogSlug({
    catalogPlacePinned: false,
    placeBound: { slug: 'sapporo', name: '일본 삿포로' },
    lookupTripBinding,
    resolution,
    sessionBound: { slug: 'sapporo', name: '삿포로' },
    destForPrompt: '강원',
    resolveSlugFromDestination: () => 'sapporo',
  });
  const destName = resolveMooniTurnDestinationName({
    catalogPlacePinned: false,
    placeBound: { slug: 'sapporo', name: '일본 삿포로' },
    lookupTripBinding,
    destForPrompt: '강원',
    resolution,
  });
  const chip = resolveMooniTurnChipDestination({
    catalogPlacePinned: false,
    resolution,
  });
  assert.equal(slug, null);
  assert.equal(destName, '강원');
  assert.equal(chip?.name, '강원');
  assert.equal(chip?.slug, null);
});

test('mapping miss with stated 강원 does not fall back to sapporo slug', () => {
  const slug = resolveMooniTurnCatalogSlug({
    lookupTripBinding: { slug: null, name: '강원' },
    placeBound: { slug: 'sapporo', name: '삿포로' },
    sessionBound: { slug: 'sapporo', name: '삿포로' },
    destForPrompt: '강원',
    resolveSlugFromDestination: () => 'sapporo',
  });
  assert.equal(slug, null);
});

const HANOK_DOMESTIC_QUERIES = [
  '전주 한옥마을 국내여행',
  '한옥마을 국내여행',
  '경주 한옥마을 국내여행',
];

test('한옥마을 + 국내여행 stays multi-candidate, not cinque-terre high', () => {
  for (const q of HANOK_DOMESTIC_QUERIES) {
    const r = resolveDestinationFromChat(q, [], 'MOONi');
    assert.notEqual(r.confidence, 'high', q);
    assert.notEqual(r.slug, 'cinque-terre', q);
    assert.notEqual(r.name, '친퀘테레', q);
    assert.equal(r.confidence, 'low', q);
    const slugs = (r.candidates || []).map((c) => c.slug);
    assert.equal(slugs.includes('jeju'), true, q);
    assert.equal(slugs.includes('seogwipo'), true, q);
  }
});

function gangwonAfterSapporoHistory() {
  return [
    {
      role: 'user',
      text: '삿포로 3박',
      confirmedDestination: { slug: 'sapporo', name: '삿포로' },
    },
    {
      role: 'model',
      text: '삿포로 안내',
      confirmedDestination: { slug: 'sapporo', name: '삿포로' },
    },
    {
      role: 'user',
      text: GANGWON_WINTER,
    },
    {
      role: 'model',
      text: '강원 안내',
      confirmedDestination: { slug: null, name: '강원' },
    },
  ];
}

test('name-only 강원 stays session destination after omitted-region follow-up', () => {
  const history = gangwonAfterSapporoHistory();
  const session = resolveSessionBoundSpot('강원', history);
  assert.equal(session?.name, '강원');
  assert.equal(session?.slug, null);
  const sessionFromHistory = resolveSessionBoundSpot('MOONi', history);
  assert.equal(sessionFromHistory?.name, '강원');
  assert.equal(sessionFromHistory?.slug, null);

  for (const follow of ['맛집 추천해줘', '숙소 알려줘']) {
    const r = resolveDestinationFromChat(follow, history, '강원');
    assert.equal(r.confidence, 'high', follow);
    assert.equal(r.name, '강원', follow);
    assert.equal(r.slug, null, follow);
    assert.notEqual(r.slug, 'sapporo', follow);
    assert.notEqual(r.name, '삿포로', follow);

    const slug = resolveMooniTurnCatalogSlug({
      catalogPlacePinned: false,
      placeBound: { slug: session.slug, name: session.name },
      lookupTripBinding: null,
      resolution: r,
      sessionBound: session,
      destForPrompt: '강원',
      resolveSlugFromDestination: () => 'sapporo',
    });
    const destName = resolveMooniTurnDestinationName({
      catalogPlacePinned: false,
      placeBound: { slug: session.slug, name: session.name },
      destForPrompt: '강원',
      resolution: r,
      sessionDest: '강원',
    });
    assert.equal(slug, null, follow);
    assert.equal(destName, '강원', follow);
  }
});
