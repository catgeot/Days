import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

import { GATEO_ENV_FLAG_NAMES, isGateoShareToFriendEnabled } from '../../src/shared/gateoFeatureFlags.js';
import { resolveVerifiedFacts } from '../../src/data/placeVerifiedFacts/index.js';
import { airportPickupRowForPlace } from '../../src/utils/airportPickupLinks.js';
import { getWorldEventById } from '../../src/utils/worldEvents.js';
import {
  factOfficialDestinationUrls,
  festivalContentIdForWorldEvent,
  hrefDuplicatesFactOfficialLink,
  placeOnepageEventDetailHref,
  placeOnepageLinksActive,
  resolvePlaceOnepageLocalInfoLinks,
} from '../../src/components/PlaceCard/common/placeOnepageLocalInfo.js';
import {
  floatingToolbarBuildFlag,
  placeOnepageBuildFlag,
} from '../lib/gateo-vercel-build-env.mjs';

const FLAGS = {
  onepage: GATEO_ENV_FLAG_NAMES.PLACE_ONEPAGE,
  toolbar: GATEO_ENV_FLAG_NAMES.FLOATING_TOOLBAR,
  pickup: GATEO_ENV_FLAG_NAMES.AIRPORT_PICKUP_LINKS,
  rollout: GATEO_ENV_FLAG_NAMES.LOCAL_INFO_ROLLOUT,
  share: GATEO_ENV_FLAG_NAMES.SHARE_TO_FRIEND,
};

function withFlags(values, fn) {
  const prev = {};
  for (const [key, name] of Object.entries(FLAGS)) {
    prev[name] = globalThis.__VITE_ENV__[name];
    if (Object.prototype.hasOwnProperty.call(values, key)) {
      globalThis.__VITE_ENV__[name] = values[key];
    }
  }
  try {
    return fn();
  } finally {
    for (const name of Object.values(FLAGS)) {
      globalThis.__VITE_ENV__[name] = prev[name];
    }
  }
}

const KHAO_LAK = {
  slug: 'khao-lak',
  name: '카오락',
  name_en: 'Khao Lak',
  country: '태국',
};

test('local-info links stay off unless both rollout flags are on', () => {
  withFlags({ onepage: '', toolbar: '' }, () => {
    assert.equal(placeOnepageLinksActive(), false);
  });
  withFlags({ onepage: '1', toolbar: '' }, () => {
    assert.equal(placeOnepageLinksActive(), false);
  });
  withFlags({ onepage: '', toolbar: '1' }, () => {
    assert.equal(placeOnepageLinksActive(), false);
  });
  withFlags({ onepage: '1', toolbar: '1' }, () => {
    assert.equal(placeOnepageLinksActive(), true);
  });
});

test('production Vercel builds default onepage and toolbar on; explicit 0 disables', () => {
  assert.equal(placeOnepageBuildFlag({ VERCEL_ENV: 'production' }), '1');
  assert.equal(floatingToolbarBuildFlag({ VERCEL_ENV: 'production' }), '1');
  assert.equal(
    placeOnepageBuildFlag({
      VERCEL_ENV: 'production',
      VITE_GATEO_PLACE_ONEPAGE: '0',
    }),
    '',
  );
  assert.equal(
    floatingToolbarBuildFlag({
      VERCEL_ENV: 'production',
      VITE_GATEO_FLOATING_TOOLBAR: '0',
    }),
    '',
  );
});

test('a place with no local-info data hides every link and the row', () => {
  withFlags({ onepage: '1', toolbar: '1', pickup: '', rollout: '' }, () => {
    const resolved = resolvePlaceOnepageLocalInfoLinks({
      slug: 'nowhere-spot',
      name: '없는 곳',
      isScanning: true,
    });
    assert.deepEqual(resolved.links, []);
    assert.equal(resolved.showRow, false);
  });
});

test('khao lak shows only the links that have data', () => {
  withFlags({ onepage: '1', toolbar: '1', pickup: '', rollout: '1' }, () => {
    const scanning = resolvePlaceOnepageLocalInfoLinks({ ...KHAO_LAK, isScanning: true });
    assert.deepEqual(scanning.links.map((link) => link.id), ['stay']);
    assert.equal(scanning.showRow, true);
    assert.equal(scanning.links[0].href, '/place/khao-lak?open=stay&from=local_info');

    const touring = resolvePlaceOnepageLocalInfoLinks(KHAO_LAK);
    assert.deepEqual(touring.links.map((link) => link.id), ['stay', 'tour']);
    assert.equal(touring.links[1].href, '/place/khao-lak?open=tour&from=local_info');
  });

  withFlags({ onepage: '1', toolbar: '1', pickup: '1', rollout: '0' }, () => {
    const resolved = resolvePlaceOnepageLocalInfoLinks(KHAO_LAK);
    assert.equal(resolved.links.some((link) => link.id === 'stay'), false);
    assert.equal(resolved.links.some((link) => link.id === 'pickup'), true);
  });
});

test('pickup stays an external link and does not repeat an official fact URL', () => {
  withFlags({ onepage: '1', toolbar: '1', pickup: '1', rollout: '1' }, () => {
    const resolved = resolvePlaceOnepageLocalInfoLinks(KHAO_LAK);
    const pickup = resolved.links.find((link) => link.id === 'pickup');
    assert.ok(pickup);
    assert.equal(pickup.external, true);
    assert.match(pickup.href, /^https:\/\//);
    const card = resolveVerifiedFacts(KHAO_LAK);
    assert.equal(hrefDuplicatesFactOfficialLink(pickup.href, card), false);
    assert.equal(factOfficialDestinationUrls(card).includes(pickup.href.replace(/\/$/, '')), false);

    const collided = {
      slots: [{ id: 'map', linkRole: 'map', value: pickup.href, sources: [{ name: 'x' }] }],
    };
    assert.equal(hrefDuplicatesFactOfficialLink(pickup.href, collided), true);
    const row = airportPickupRowForPlace(KHAO_LAK);
    assert.equal(row.href, pickup.href);
  });
});

test('cairo stay-area is empty so the stay link stays hidden', () => {
  withFlags({ onepage: '1', toolbar: '1', pickup: '', rollout: '' }, () => {
    const resolved = resolvePlaceOnepageLocalInfoLinks({
      slug: 'cairo',
      name: '카이로',
      name_en: 'Cairo',
      isScanning: true,
    });
    assert.equal(resolved.links.some((link) => link.id === 'stay'), false);
    assert.equal(resolved.links.some((link) => link.id === 'pickup'), false);
    assert.equal(resolved.showRow, false);
  });
});

test('seoul lantern opens the festival sheet and other events keep their page', () => {
  const seoul = getWorldEventById('seoul-lantern-festival-2026');
  assert.equal(festivalContentIdForWorldEvent(seoul), '1095732');
  assert.equal(placeOnepageEventDetailHref(seoul), '/korea?festival=1095732');
  const vienna = getWorldEventById('vienna-staatsoper-season-2026');
  assert.equal(festivalContentIdForWorldEvent(vienna), '');
  assert.equal(
    placeOnepageEventDetailHref(vienna),
    '/world-events/vienna-staatsoper-season-2026',
  );
  assert.equal(
    placeOnepageEventDetailHref({ id: 'korea-festival-42' }),
    '/korea?festival=42',
  );
});

test('both event surfaces snapshot scroll and the gallery share button is not rendered', () => {
  const section = fs.readFileSync(
    new URL('../../src/components/PlaceCard/common/PlaceWorldEventsSection.jsx', import.meta.url),
    'utf8',
  );
  const preview = fs.readFileSync(
    new URL('../../src/components/PlaceCard/common/PlaceWorldEventsChatPreview.jsx', import.meta.url),
    'utf8',
  );
  const gallery = fs.readFileSync(
    new URL('../../src/components/PlaceCard/views/PlaceGalleryView.jsx', import.meta.url),
    'utf8',
  );
  const sheet = fs.readFileSync(
    new URL('../../src/pages/Korea/FestivalDetailSheet.jsx', import.meta.url),
    'utf8',
  );
  const viteConfig = fs.readFileSync(new URL('../../vite.config.js', import.meta.url), 'utf8');
  for (const source of [section, preview]) {
    assert.match(source, /placeOnepageEventDetailHref/);
    assert.match(source, /rememberPlaceOnepageScroll/);
  }
  assert.match(gallery, /onepageEnabled && isGateoFloatingToolbarEnabled\(\)\s*\?\s*null/);
  assert.match(sheet, /ShareToFriendButton/);
  assert.equal(viteConfig.includes('VITE_GATEO_SHARE_TO_FRIEND'), false);
  withFlags({ share: '' }, () => {
    assert.equal(isGateoShareToFriendEnabled(), false);
  });
});
