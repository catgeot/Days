import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveTravelSpotFromSearchQuery } from '../../src/utils/travelSpotResolve.js';
import { buildLocalSearchSuggestions } from '../../src/pages/Home/lib/searchSuggestions.js';

function expectSlug(query, slug) {
  const spot = resolveTravelSpotFromSearchQuery(query);
  assert.equal(spot?.slug, slug, `${query} via resolveTravelSpotFromSearchQuery`);
  const localSlugs = buildLocalSearchSuggestions(query)
    .filter((item) => item?.kind === 'spot')
    .map((item) => item.slug);
  assert.ok(
    localSlugs.includes(slug),
    `${query} via buildLocalSearchSuggestions (got ${JSON.stringify(localSlugs)})`,
  );
}

test('tsushima — 대마도 · Tsushima · Daemado · 쓰시마 search', () => {
  for (const q of ['대마도', 'Tsushima', 'Daemado', 'daemado', '쓰시마']) {
    expectSlug(q, 'tsushima');
  }
});

test('patagonia — Patagonia · 파타고니아 · Northern Patagonia search', () => {
  for (const q of ['Patagonia', '파타고니아', 'Northern Patagonia', 'Patagonia (Northern)']) {
    expectSlug(q, 'patagonia');
  }
});