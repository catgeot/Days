import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  isGenericMooniDestinationKeyword,
  resolveDestinationFromChat,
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
