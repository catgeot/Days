import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  installPlaceIntroEnsureFetchMock,
  installPlaceIntroMockStorage,
} from './place-chat-intro-ensure-fetch-mock.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function decodePostgrestEq(raw) {
  let value = decodeURIComponent(String(raw).replace(/\+/g, ' '));
  if (value.startsWith('"') && value.endsWith('"')) {
    value = value.slice(1, -1).replace(/""/g, '"');
  }
  return value;
}

function rovaniemiPin(country = '') {
  return {
    id: 'rovaniemi',
    slug: 'rovaniemi',
    place_id: 'rovaniemi',
    name: '로바니에미',
    country,
    country_en: country ? 'Finland' : '',
    lat: 66.5039,
    lng: 25.7294,
  };
}

async function loadIntroApi() {
  return import('../../src/pages/Home/lib/placeChatIntro.js');
}

test('검색 진입 — 나라 보강 뒤 생성 1회', async () => {
  installPlaceIntroMockStorage();
  const counters = installPlaceIntroEnsureFetchMock({ geminiDelayMs: 80 });
  const {
    ensurePlaceChatIntroForLocation,
    resolvePlaceChatIntroLocationAfterCountryHeal,
    resetPlaceChatIntroEnsureStateForTests,
  } = await loadIntroApi();
  resetPlaceChatIntroEnsureStateForTests();

  const searchSrc = readFileSync(join(root, 'src/pages/Home/hooks/useHomeHandlers.js'), 'utf8');
  assert.match(searchSrc, /scheduleHealThenIntro/);
  assert.match(searchSrc, /resolvePlaceChatIntroLocationAfterCountryHeal/);
  assert.equal(searchSrc.includes('scheduleIntroHydrate(unified);\n      return;'), false);
  assert.equal(searchSrc.includes('scheduleIntroHydrate(finalLoc);'), false);

  const bare = rovaniemiPin('');
  const heal = async (pin) => {
    await delay(40);
    return { ...pin, country: '핀란드', country_en: 'Finland' };
  };

  const ready = await resolvePlaceChatIntroLocationAfterCountryHeal(bare, heal);
  assert.equal(ready.country, '핀란드');
  const searchEnsure = ensurePlaceChatIntroForLocation(ready, { lng: 'ko', generateIfMissing: true });
  const afterHealCountry = ensurePlaceChatIntroForLocation(rovaniemiPin('핀란드'), {
    lng: 'ko',
    generateIfMissing: true,
  });

  const [first] = await Promise.all([searchEnsure, afterHealCountry]);
  assert.ok(first);
  assert.equal(counters.geminiCalls, 1, '검색 진입 place_intro');
  assert.equal(counters.saveCalls, 1, '검색 진입 save');
});

test('직접 진입 — 나라 보강 뒤 생성 1회, 보강 실패 때만 이름 키', async () => {
  installPlaceIntroMockStorage();
  const counters = installPlaceIntroEnsureFetchMock({ geminiDelayMs: 80 });
  const {
    ensurePlaceChatIntroForLocation,
    resolvePlaceChatIntroLocationAfterCountryHeal,
    resolvePlaceChatIntroPersistKey,
    resetPlaceChatIntroEnsureStateForTests,
  } = await loadIntroApi();
  resetPlaceChatIntroEnsureStateForTests();

  const directSrc = readFileSync(join(root, 'src/pages/Home/index.jsx'), 'utf8');
  const hangulRestore = directSrc.slice(
    directSrc.indexOf('} else if (isHangulPlaceStatsSlug(targetSlug)'),
    directSrc.indexOf('} else {\n        queueMicrotask(() => setIsCardExpanded(true));'),
  );
  assert.ok(hangulRestore.length > 40);
  assert.match(directSrc, /resolvePlaceChatIntroLocationAfterCountryHeal\(focusTarget/);
  assert.match(directSrc, /if \(needsCountryHeal\)/);
  assert.equal(
    /ensurePlaceChatIntroForLocation\(focusTarget, \{ generateIfMissing: true \}\)/.test(directSrc),
    false,
  );
  assert.match(hangulRestore, /resolvePlaceChatIntroLocationAfterCountryHeal\(focusTarget/);
  assert.match(hangulRestore, /startStatsIntroEnsure/);
  assert.match(hangulRestore, /ensurePlaceChatIntroForLocation\(introTarget, \{ generateIfMissing: true \}\)/);

  const bare = rovaniemiPin('');
  const healOk = async (pin) => {
    await delay(40);
    return { ...pin, country: '핀란드', country_en: 'Finland' };
  };
  const ready = await resolvePlaceChatIntroLocationAfterCountryHeal(bare, healOk);
  assert.equal(resolvePlaceChatIntroPersistKey(ready, 'ko'), '핀란드 로바니에미');

  const first = ensurePlaceChatIntroForLocation(ready, { lng: 'ko', generateIfMissing: true });
  const second = ensurePlaceChatIntroForLocation(rovaniemiPin('핀란드'), {
    lng: 'ko',
    generateIfMissing: true,
  });
  await Promise.all([first, second]);
  assert.equal(counters.geminiCalls, 1, '직접 진입 place_intro');
  assert.equal(counters.saveCalls, 1, '직접 진입 save');

  resetPlaceChatIntroEnsureStateForTests();
  installPlaceIntroMockStorage();
  const failCounters = installPlaceIntroEnsureFetchMock({});
  const healFail = async () => {
    throw new Error('reverse geocode failed');
  };
  const fallback = await resolvePlaceChatIntroLocationAfterCountryHeal(bare, healFail);
  assert.equal(fallback.country, '');
  assert.equal(resolvePlaceChatIntroPersistKey(fallback, 'ko'), '로바니에미');
  const failedHealText = await ensurePlaceChatIntroForLocation(fallback, {
    lng: 'ko',
    generateIfMissing: true,
  });
  assert.ok(failedHealText);
  assert.equal(failCounters.geminiCalls, 1, '보강 실패 이름 키 생성');
});

test('place_stats 직접 진입 — 조회 키는 보강 뒤 정식 키', async () => {
  installPlaceIntroMockStorage();
  const lookupKeys = [];
  const counters = installPlaceIntroEnsureFetchMock({ geminiDelayMs: 60 });
  const prevFetch = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    const url = String(input);
    const method = (init?.method || 'GET').toUpperCase();
    if (method === 'GET' && url.includes('/rest/v1/place_chat_intro')) {
      const eq = url.match(/destination_key=eq\.([^&]+)/);
      if (eq) lookupKeys.push(decodePostgrestEq(eq[1]));
    }
    return prevFetch(input, init);
  };

  const {
    ensurePlaceChatIntroForLocation,
    resolvePlaceChatIntroLocationAfterCountryHeal,
    resolvePlaceChatIntroPersistKey,
    resetPlaceChatIntroEnsureStateForTests,
  } = await loadIntroApi();
  resetPlaceChatIntroEnsureStateForTests();

  const bare = rovaniemiPin('');
  const heal = async (pin) => {
    await delay(30);
    return { ...pin, country: '핀란드', country_en: 'Finland' };
  };
  const ready = await resolvePlaceChatIntroLocationAfterCountryHeal(bare, heal);
  assert.equal(resolvePlaceChatIntroPersistKey(ready, 'ko'), '핀란드 로바니에미');
  await ensurePlaceChatIntroForLocation(ready, { lng: 'ko', generateIfMissing: true });
  assert.ok(lookupKeys.includes('핀란드 로바니에미'), `조회 키: ${lookupKeys.join(', ')}`);
  assert.equal(lookupKeys[0], '핀란드 로바니에미');
  assert.equal(counters.geminiCalls, 1);
  assert.equal(counters.saveCalls, 1);
  assert.equal(resolvePlaceChatIntroPersistKey(ready, 'ko'), '핀란드 로바니에미');
});

test('여행 스케치 — 나라 보강 뒤 generateIfMissing 1회', async () => {
  installPlaceIntroMockStorage();
  const counters = installPlaceIntroEnsureFetchMock({ geminiDelayMs: 60 });
  const {
    ensurePlaceChatIntroForLocation,
    resolvePlaceChatIntroLocationAfterCountryHeal,
    resetPlaceChatIntroEnsureStateForTests,
  } = await loadIntroApi();
  resetPlaceChatIntroEnsureStateForTests();

  const wikiSrc = readFileSync(
    join(root, 'src/components/PlaceCard/views/PlaceWikiDetailsView.jsx'),
    'utf8',
  );
  assert.match(wikiSrc, /resolvePlaceChatIntroLocationAfterCountryHeal\(loc/);
  assert.match(wikiSrc, /healMagazineIntroCountry/);
  assert.ok(
    wikiSrc.indexOf('resolvePlaceChatIntroLocationAfterCountryHeal') <
      wikiSrc.indexOf('ensurePlaceChatIntroForLocation(ready'),
  );

  const bare = rovaniemiPin('');
  const heal = async (pin) => ({ ...pin, country: '핀란드', country_en: 'Finland' });
  const ready = await resolvePlaceChatIntroLocationAfterCountryHeal(bare, heal);
  const a = ensurePlaceChatIntroForLocation(ready, { lng: 'ko', generateIfMissing: true });
  const b = ensurePlaceChatIntroForLocation(rovaniemiPin('핀란드'), {
    lng: 'ko',
    generateIfMissing: true,
  });
  await Promise.all([a, b]);
  assert.equal(counters.geminiCalls, 1, '스케치 place_intro');
  assert.equal(counters.saveCalls, 1, '스케치 save');
});

test('같은 장소 빠른 두 번 열기 — slug 잠금으로 생성 1회', async () => {
  installPlaceIntroMockStorage();
  const counters = installPlaceIntroEnsureFetchMock({ geminiDelayMs: 120 });
  const {
    ensurePlaceChatIntroForLocation,
    placeChatIntroEnsureInflightKey,
    resetPlaceChatIntroEnsureStateForTests,
  } = await loadIntroApi();
  resetPlaceChatIntroEnsureStateForTests();

  const bare = rovaniemiPin('');
  const withCountry = rovaniemiPin('핀란드');
  assert.equal(
    placeChatIntroEnsureInflightKey(bare, 'ko'),
    placeChatIntroEnsureInflightKey(withCountry, 'ko'),
  );
  assert.notEqual(
    placeChatIntroEnsureInflightKey(bare, 'ko'),
    placeChatIntroEnsureInflightKey(bare, 'en'),
  );

  const [a, b] = await Promise.all([
    ensurePlaceChatIntroForLocation(bare, { lng: 'ko', generateIfMissing: true }),
    ensurePlaceChatIntroForLocation(withCountry, { lng: 'ko', generateIfMissing: true }),
  ]);
  assert.ok(a);
  assert.equal(a, b);
  assert.equal(counters.geminiCalls, 1, '빠른 재오픈 place_intro');
  assert.equal(counters.saveCalls, 1, '빠른 재오픈 save');
  assert.ok(counters.maxConcurrentGemini <= 1, '단일 inflight');
});

test('비용 가드·자동 세션 차단은 그대로', async () => {
  const eligibility = readFileSync(
    join(root, 'src/shared/place/placeChatIntroEligibility.js'),
    'utf8',
  );
  assert.match(eligibility, /if \(!location\?\.name\) return false;/);
  assert.match(eligibility, /if \(isPlaceChatIntroGenerationBlocked\(location\)\) return false;/);
  assert.match(eligibility, /if \(isClientAutomatedSession\(\)\) return false;/);

  installPlaceIntroMockStorage();
  const counters = installPlaceIntroEnsureFetchMock({});
  const { ensurePlaceChatIntroForLocation, resetPlaceChatIntroEnsureStateForTests } =
    await loadIntroApi();
  resetPlaceChatIntroEnsureStateForTests();
  const restaurant = {
    id: 'search-37.54496525-127.05632469',
    name: '갯벌의조개 성수역점',
    kind: 'restaurant',
    badge: '식당',
    exploreRestaurant: true,
    lat: 37.54496525,
    lng: 127.05632469,
  };
  const text = await ensurePlaceChatIntroForLocation(restaurant, {
    lng: 'ko',
    generateIfMissing: true,
  });
  assert.equal(text, null);
  assert.equal(counters.geminiCalls, 0);
});
