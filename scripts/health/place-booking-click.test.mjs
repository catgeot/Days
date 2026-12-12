import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import { bookingClickParams } from '../../src/pages/Korea/lib/festivalBookingLinks.js';
import { placeBookingClickBuildFlag } from '../lib/gateo-vercel-build-env.mjs';
import {
  GATEO_ENV_FLAG_NAMES,
  isGateoPlaceBookingClickEnabled,
} from '../../src/shared/gateoFeatureFlags.js';
import {
  PLACE_BOOKING_CLICK_KEYS,
  placeBookingClickParams,
} from '../../src/shared/analytics/placeBookingClick.js';
import { buildServiceModalOpenEvent } from '../../src/shared/serviceRegion/serviceRegionSearchModel.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

function read(rel) {
  return readFileSync(join(root, rel), 'utf8');
}

test('festival booking_click keys are a subset of place booking_click keys', () => {
  const festivalKeys = Object.keys(
    bookingClickParams('1', { id: 'a', provider: 'p', url: 'u', audience: 'x' }, {
      placement: 'festival_detail_top',
      uiLang: 'ko',
    }),
  );
  for (const key of festivalKeys) {
    assert.equal(PLACE_BOOKING_CLICK_KEYS.includes(key), true, key);
  }
  assert.equal(PLACE_BOOKING_CLICK_KEYS.length, 11);
});

test('place booking_click params normalize values', () => {
  const params = placeBookingClickParams({
    placeSlug: 'Kyoto',
    service: 'stay',
    provider: 'mrt',
    placement: 'place_summary_modal',
    hasDates: true,
    priceShown: false,
    uiLang: 'ko',
    url: 'https://example.com/stay',
  });
  assert.equal(params.festival_id, '');
  assert.equal(params.program_key, 'stay');
  assert.equal(params.service, 'stay');
  assert.equal(params.place_slug, 'kyoto');
  assert.equal(params.provider, 'mrt');
  assert.equal(params.placement, 'place_summary_modal');
  assert.equal(params.link_url, 'https://example.com/stay');
  assert.equal(params.ui_lang, 'ko');
  assert.equal(params.audience, '');
  assert.equal(params.has_dates, true);
  assert.equal(params.price_shown, false);
  assert.deepEqual(Object.keys(params), PLACE_BOOKING_CLICK_KEYS);
});

test('buildServiceModalOpenEvent regression for button, switch, deeplink', () => {
  const button = buildServiceModalOpenEvent({ service: 'stay', from: 'button', slug: 'jeju' });
  assert.deepEqual(button.params, { service: 'stay', from: 'button', slug: 'jeju' });

  const sw = buildServiceModalOpenEvent({ service: 'tour', from: 'switch', slug: 'Tokyo' });
  assert.deepEqual(sw.params, { service: 'tour', from: 'switch', slug: 'tokyo' });

  const deep = buildServiceModalOpenEvent({
    service: 'tour',
    from: 'deeplink',
    ref: 'review',
    slug: 'Kyoto',
  });
  assert.deepEqual(deep.params, {
    service: 'tour',
    from: 'deeplink',
    ref: 'review',
    slug: 'kyoto',
  });
});

test('buildServiceModalOpenEvent accepts section, local_info and price_shown', () => {
  const section = buildServiceModalOpenEvent({
    service: 'stay',
    from: 'section',
    slug: 'paris',
    price_shown: true,
  });
  assert.equal(section.params.from, 'section');
  assert.equal(section.params.price_shown, true);

  const local = buildServiceModalOpenEvent({
    service: 'tour',
    from: 'local_info',
    slug: 'seoul',
    price_shown: false,
  });
  assert.equal(local.params.from, 'local_info');
  assert.equal(local.params.price_shown, false);
});

test('place booking click flag build cases', () => {
  assert.equal(
    placeBookingClickBuildFlag({ VERCEL_ENV: 'production', VITE_GATEO_PLACE_BOOKING_CLICK: '1' }),
    '',
  );
  assert.equal(placeBookingClickBuildFlag({ VERCEL_ENV: 'production' }), '');
  assert.equal(
    placeBookingClickBuildFlag({ VERCEL_ENV: 'preview', VITE_GATEO_PLACE_BOOKING_CLICK: '0' }),
    '',
  );
  assert.equal(placeBookingClickBuildFlag({ VERCEL_ENV: 'preview' }), '1');
  assert.equal(placeBookingClickBuildFlag({ VITE_GATEO_PLACE_BOOKING_CLICK: '1' }), '1');
  assert.equal(placeBookingClickBuildFlag({}), '');
});

test('runtime place booking click flag follows baked env', () => {
  const key = GATEO_ENV_FLAG_NAMES.PLACE_BOOKING_CLICK;
  const prev = globalThis.__VITE_ENV__?.[key];
  globalThis.__VITE_ENV__[key] = '';
  assert.equal(isGateoPlaceBookingClickEnabled(), false);
  globalThis.__VITE_ENV__[key] = '1';
  assert.equal(isGateoPlaceBookingClickEnabled(), true);
  globalThis.__VITE_ENV__[key] = prev ?? '';
});

test('flag wiring in vite config and register-src-esm', () => {
  const vite = read('vite.config.js');
  const register = read('scripts/register-src-esm.mjs');
  assert.match(vite, /placeBookingClickBuildFlag\(\)/);
  assert.match(vite, /import\.meta\.env\.VITE_GATEO_PLACE_BOOKING_CLICK/);
  assert.match(register, /VITE_GATEO_PLACE_BOOKING_CLICK/);
  assert.match(read('src/shared/gateoFeatureFlags.js'), /isGateoPlaceBookingClickEnabled/);
});

test('QA paths wire TourCardBookingLink and Klook planner transfer tracking', () => {
  const tourCard = read('src/shared/affiliate/TourCardBookingLink.jsx');
  assert.match(tourCard, /onPartnerClick/);
  const mrtWidget = read('src/components/PlaceCard/tabs/planner/components/MrtTnaActivitiesWidget.jsx');
  assert.match(mrtWidget, /TourCardBookingLink/);
  assert.match(mrtWidget, /trackPlaceBookingClick\(/);
  assert.match(mrtWidget, /service: 'tour'/);
  const globeTour = read('src/pages/Home/components/GlobeTourStrip.jsx');
  assert.match(globeTour, /bookingPlacement = PLACE_BOOKING_PLACEMENTS\.place_summary_modal/);
  assert.match(globeTour, /partnerBookingPlacement=\{bookingPlacement\}/);
  const klookCar = read('src/components/PlaceCard/tabs/planner/components/KlookCarBannerWidget.jsx');
  assert.match(klookCar, /trackPlaceBookingClick\(/);
  assert.match(klookCar, /provider: 'klook'/);
  assert.match(klookCar, /bookingPlacement/);
  const toolkit = read('src/components/PlaceCard/tabs/planner/components/ToolkitCard.jsx');
  assert.match(toolkit, /type === 'airport_transfer'/);
  assert.match(toolkit, /bookingService="transfer"/);
});