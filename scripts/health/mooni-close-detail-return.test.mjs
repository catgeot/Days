import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

import {
  resolveMooniChatDetailNavigation,
  mooniChatDetailSurfaceMatches,
  mooniChatReturnPathMatches,
} from '../../src/shared/lib/mooniChatDetailHref.js';
import {
  consumeMooniChatPlannerReturn,
  peekMooniChatDetailReturn,
  peekMooniChatPlannerReturn,
  setMooniChatPlannerReturn,
} from '../../src/shared/lib/mooniChatPlannerReturn.js';
import { resolveHubPlaceFromSlug } from '../../src/pages/Home/lib/cityAttractionHubs.js';
import { buildMooniBoundSpotFromLocation } from '../../src/pages/Home/lib/mooniPlaceChatLabel.js';
import { buildPlaceChatIntroKeys } from '../../src/pages/Home/lib/placeChatIntro.js';
import { stripDisallowedFestivalLinks } from '../../src/shared/korea/mooniKoreaFestivalAssist.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

function installSessionStorage() {
  const store = new Map();
  globalThis.sessionStorage = {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => {
      store.set(key, String(value));
    },
    removeItem: (key) => {
      store.delete(key);
    },
  };
}

test('T-60 #1 — compass on /place navigates home and chat close falls back off /place', () => {
  const home = readFileSync(join(root, 'src/pages/Home/index.jsx'), 'utf8');
  const compass = home.slice(
    home.indexOf('const handleClearMooniPlaceBinding'),
    home.indexOf('const handleStartNewMooniChat'),
  );
  assert.match(compass, /routeLocation\.pathname\.startsWith\('\/place\/'\)/);
  assert.match(compass, /skipHomeSummaryRestoreRef\.current = true/);
  assert.match(compass, /navigate\('\/'\)/);

  const close = home.slice(home.indexOf('data-testid') === -1 ? home.indexOf('onClose={() => {') : 0);
  assert.match(
    home,
    /routeLocation\.pathname\.startsWith\('\/place\/'\) && !selectedLocation/,
  );
  assert.match(close, /navigate\('\/'\)/);
});

test('T-61 — place back and festival close restore chat origin', () => {
  const panel = readFileSync(join(root, 'src/components/PlaceCard/panels/PlaceChatPanel.jsx'), 'utf8');
  assert.match(panel, /peekMooniChatDetailReturn/);
  assert.match(panel, /mooniChatDetailSurfaceMatches/);
  const korea = readFileSync(join(root, 'src/pages/Korea/index.jsx'), 'utf8');
  assert.match(korea, /peekMooniChatDetailReturn/);
  const home = readFileSync(join(root, 'src/pages/Home/index.jsx'), 'utf8');
  assert.match(home, /leavePlaceCard/);
  assert.match(home, /handleMooniDetailHandoff/);
});

test('T-61 — detail return restores scrollTop after messages paint and skips auto-scroll', () => {
  const chat = readFileSync(join(root, 'src/pages/Home/components/ChatModal.jsx'), 'utf8');
  assert.match(chat, /pendingScrollRestoreRef/);
  assert.match(chat, /if \(messages\.length === 0\) return undefined/);
  assert.match(chat, /if \(pendingScrollRestoreRef\.current != null\) \{\s*return undefined;/);
  assert.match(chat, /if \(pendingScrollRestoreRef\.current != null\) return;/);
  const restore = chat.slice(
    chat.indexOf('pendingScrollRestoreRef.current = Math.max'),
    chat.indexOf('const introDestinationRaw'),
  );
  assert.match(restore, /messages\.length === 0/);
  assert.match(restore, /requestAnimationFrame/);
  assert.match(restore, /onScrollRestoreConsumed/);
  const autoScroll = chat.slice(
    chat.indexOf('if (pendingScrollRestoreRef.current != null)'),
    chat.indexOf('scrollIntoView'),
  );
  assert.match(autoScroll, /suppressMessageScrollRef/);
});

test('T-61 — chat detail hrefs stay in-app for place, festival, and event', () => {
  assert.deepEqual(resolveMooniChatDetailNavigation('/place/eiffel-tower'), {
    kind: 'place',
    path: '/place/eiffel-tower',
  });
  assert.deepEqual(resolveMooniChatDetailNavigation('/place/eiffel-tower/gallery'), {
    kind: 'place',
    path: '/place/eiffel-tower/gallery',
  });
  assert.deepEqual(resolveMooniChatDetailNavigation('/place/paris/planner'), {
    kind: 'planner',
    path: '/place/paris/planner',
  });
  assert.deepEqual(resolveMooniChatDetailNavigation('/korea?festival=790124'), {
    kind: 'festival',
    path: '/korea?festival=790124',
  });
  assert.deepEqual(resolveMooniChatDetailNavigation('/world-events/oktoberfest'), {
    kind: 'event',
    path: '/world-events/oktoberfest',
  });
  assert.equal(resolveMooniChatDetailNavigation('https://example.com/place/eiffel-tower'), null);
  assert.equal(resolveMooniChatDetailNavigation('/explore'), null);
  assert.deepEqual(
    resolveMooniChatDetailNavigation('https://www.gateo.kr/place/louvre-museum'),
    { kind: 'place', path: '/place/louvre-museum' },
  );
  assert.match(
    stripDisallowedFestivalLinks(
      '[루브르 박물관](https://www.gateo.kr/place/louvre-museum)',
    ),
    /\/place\/louvre-museum/,
  );
  assert.match(
    stripDisallowedFestivalLinks(
      '[옥토버페스트](https://www.gateo.kr/world-events/munich-oktoberfest-2026)',
    ),
    /\/world-events\/munich-oktoberfest-2026/,
  );
  assert.equal(stripDisallowedFestivalLinks('[이동](https://www.gateo.kr/)'), '이동');
});

test('T-61 — detail return storage does not collide with planner return', () => {
  installSessionStorage();
  setMooniChatPlannerReturn({
    kind: 'detail',
    host: 'home',
    originPath: '/place/paris',
    detailPath: '/place/eiffel-tower',
    slug: 'paris',
    activeChatId: 'chat-1',
    scrollTop: 180,
  });
  assert.equal(peekMooniChatPlannerReturn('paris'), null);
  const detail = peekMooniChatDetailReturn();
  assert.equal(detail?.kind, 'detail');
  assert.equal(detail?.originPath, '/place/paris');
  assert.equal(detail?.scrollTop, 180);
  assert.equal(
    mooniChatDetailSurfaceMatches(detail.detailPath, '/place/eiffel-tower/gallery', ''),
    true,
  );
  assert.equal(mooniChatDetailSurfaceMatches(detail.detailPath, '/place/louvre-museum', ''), false);
  assert.equal(mooniChatReturnPathMatches('/place/paris', '/place/paris', ''), true);
  consumeMooniChatPlannerReturn();
  assert.equal(peekMooniChatDetailReturn(), null);

  setMooniChatPlannerReturn({
    slug: 'paris',
    activeChatId: 'chat-2',
    scrollTop: 40,
  });
  assert.equal(peekMooniChatPlannerReturn('paris')?.activeChatId, 'chat-2');
  assert.equal(peekMooniChatDetailReturn(), null);
});

test('T-60 #2 — Eiffel hub pin and bound spot look up 파리 에펠탑 before country+name', () => {
  const pin = resolveHubPlaceFromSlug('eiffel-tower');
  assert.equal(pin?.name, '에펠탑');
  assert.equal(pin?.parentCity, '파리');
  assert.equal(pin?.country, '프랑스');

  const koKeys = buildPlaceChatIntroKeys(pin, 'ko');
  assert.equal(koKeys[0], '파리 에펠탑');
  assert.ok(koKeys.includes('프랑스 에펠탑'));
  assert.equal(koKeys.includes('에펠탑'), false);
  assert.equal(koKeys.includes('eiffel-tower'), false);

  const bound = buildMooniBoundSpotFromLocation(pin);
  assert.equal(bound?.parentCity, '파리');
  assert.equal(bound?.hubId, 'paris');
  assert.equal(buildPlaceChatIntroKeys(bound, 'ko')[0], '파리 에펠탑');

  const unboundKeys = buildPlaceChatIntroKeys(
    { name: '에펠탑', country: '프랑스' },
    'ko',
  );
  assert.equal(unboundKeys.includes('파리 에펠탑'), false);
  assert.equal(unboundKeys[0], '프랑스 에펠탑');

  const enKeys = buildPlaceChatIntroKeys(pin, 'en');
  assert.ok(enKeys.some((key) => key.includes('Eiffel Tower')));
});
