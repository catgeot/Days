import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import ko from '../../src/i18n/locales/ko.json' with { type: 'json' };
import en from '../../src/i18n/locales/en.json' with { type: 'json' };
import {
  isPlannerNarrowViewportWidth,
  resolveTripcomFlightAirportPlaceholderKey,
  TRIPCOM_FLIGHT_AIRPORT_SEARCH_DEPART_SHORT_KEY,
  TRIPCOM_FLIGHT_AIRPORT_SEARCH_KEY,
} from '../../src/components/PlaceCard/tabs/planner/components/tripcomFlightAirportPlaceholder.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');

test('placeholder key — narrow depart uses short copy, arrive/desktop use full', () => {
  assert.equal(
    resolveTripcomFlightAirportPlaceholderKey({ narrowViewport: true, slot: 'depart' }),
    TRIPCOM_FLIGHT_AIRPORT_SEARCH_DEPART_SHORT_KEY,
  );
  assert.equal(
    resolveTripcomFlightAirportPlaceholderKey({ narrowViewport: true, slot: 'arrive' }),
    TRIPCOM_FLIGHT_AIRPORT_SEARCH_KEY,
  );
  assert.equal(
    resolveTripcomFlightAirportPlaceholderKey({ narrowViewport: false, slot: 'depart' }),
    TRIPCOM_FLIGHT_AIRPORT_SEARCH_KEY,
  );
  assert.equal(isPlannerNarrowViewportWidth(390), true);
  assert.equal(isPlannerNarrowViewportWidth(1280), false);
});

test('i18n — ko/en short depart placeholder strings', () => {
  const koShort =
    ko.place.planner.banners.tripcomFlight.nativeAirportSearchDepartShort;
  const enShort =
    en.place.planner.banners.tripcomFlight.nativeAirportSearchDepartShort;
  assert.equal(koShort, '출발 공항');
  assert.equal(enShort, 'Departure airport');
  assert.ok(koShort.length < ko.place.planner.banners.tripcomFlight.nativeAirportSearch.length);
});

test('TripcomFlightNativeSearch wires narrow depart placeholder only', () => {
  const src = read(
    'src/components/PlaceCard/tabs/planner/components/TripcomFlightNativeSearch.jsx',
  );
  assert.match(src, /resolveTripcomFlightAirportPlaceholderKey/);
  assert.match(src, /departPlaceholderKey/);
  assert.match(src, /data-testid=\{inputTestId/);
  assert.match(src, /tripcom-flight-depart-input/);
});

test('GAT-377 flight depart placeholder Playwright spec is wired', () => {
  const spec = join(root, 'e2e/gat-377-flight-depart-placeholder.spec.js');
  const cfg = join(root, 'playwright.config.gat-377-flight-depart-placeholder.js');
  assert.ok(existsSync(spec), spec);
  assert.ok(existsSync(cfg), cfg);
  const specSrc = readFileSync(spec, 'utf8');
  assert.match(specSrc, /출발 공항/);
  assert.match(specSrc, /공항 이름 또는 코드/);
  assert.match(specSrc, /measureText\(placeholder\)/);
  const cfgSrc = readFileSync(cfg, 'utf8');
  assert.match(cfgSrc, /gat-377-flight-depart-placeholder/);
  assert.match(cfgSrc, /width: 390/);
  assert.match(cfgSrc, /width: 1280/);
});