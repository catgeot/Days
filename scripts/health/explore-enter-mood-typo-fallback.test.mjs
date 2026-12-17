import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import { isFacilityQuery } from '../../src/pages/Home/lib/geocoding.js';
import {
  isLikelyMoodQuery,
  shouldSkipGeocodeForMood as shouldSkipGeocodeForMoodIntent,
} from '../../src/pages/Home/lib/moodSearchIntent.js';
import {
  attachSearchTypoNoResults,
  resetSearchTypoSuggestForTests,
  suggestionsNeedTypoSuggest,
} from '../../src/pages/Home/lib/searchTypoSuggest.js';
import { matchDomesticHubByLiquidChoseongTypo } from '../../src/pages/Home/lib/exploreHubResolve.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const handlersPath = join(root, 'src/pages/Home/hooks/useHomeHandlers.js');

const HANGUL_RE = /[\uAC00-\uD7A3]/;

function shouldSkipOverseasAiTypoForQuery(query) {
  return (
    HANGUL_RE.test(String(query || '')) &&
    !isFacilityQuery(query) &&
    !shouldSkipGeocodeForMoodIntent(query)
  );
}

function smartSearchAllowAiTypo(query) {
  const treatAsMoodQuery = isLikelyMoodQuery(query);
  return (
    treatAsMoodQuery ||
    isFacilityQuery(query) ||
    !shouldSkipOverseasAiTypoForQuery(query)
  );
}

function smartSearchMode(query) {
  if (isLikelyMoodQuery(query)) return 'mood';
  if (isFacilityQuery(query)) return 'facility';
  return 'typo';
}

test('requireChoice Enter falls through to Smart Search fallback instead of immediate __noResults', () => {
  const handlers = readFileSync(handlersPath, 'utf8');
  assert.doesNotMatch(
    handlers,
    /requireChoiceHybridSuggestions = hybridEnterSuggestions[\s\S]{0,120}return attachSearchTypoNoResults/,
  );
  assert.match(handlers, /requireChoiceEnterNoPlaceHits = true/);
  assert.match(handlers, /requireChoiceHybridSuggestions = hybridEnterSuggestions/);
});

test('requireChoice geocode skip wires requireChoiceEnterNoPlaceHits', () => {
  const handlers = readFileSync(handlersPath, 'utf8');
  assert.match(handlers, /if \(!requireChoiceEnterNoPlaceHits && !skipEnterDirectForQa/);
  assert.match(
    handlers,
    /let coords = requireChoiceEnterNoPlaceHits\s*\?\s*null/,
  );
});

test('exact place name 강릉 — allowAiTypo gate off is irrelevant before Enter no-hits path', () => {
  assert.equal(isLikelyMoodQuery('강릉'), false);
  assert.equal(suggestionsNeedTypoSuggest('강릉', [{ name: '강릉' }]), false);
});

test('mood query 조용한 바닷가 → search_intent mode mood once (allowAiTypo)', () => {
  assert.equal(isLikelyMoodQuery('조용한 바닷가'), true);
  assert.equal(smartSearchAllowAiTypo('조용한 바닷가'), true);
  assert.equal(smartSearchMode('조용한 바닷가'), 'mood');
});

test('domestic hangul typo 강능 — allowAiTypo false (search_intent typo blocked, dictionary-only)', () => {
  assert.equal(shouldSkipOverseasAiTypoForQuery('강능'), true);
  assert.equal(smartSearchAllowAiTypo('강능'), false);
});

test('강능 is the unique ㄴ↔ㄹ choseong typo of domestic hub 강릉', () => {
  const hub = matchDomesticHubByLiquidChoseongTypo('강능');
  assert.equal(hub?.name, '강릉');
  assert.equal(matchDomesticHubByLiquidChoseongTypo('강릉'), null);
  assert.equal(matchDomesticHubByLiquidChoseongTypo('가미고치'), null);
  assert.equal(matchDomesticHubByLiquidChoseongTypo('경주'), null);
  assert.equal(matchDomesticHubByLiquidChoseongTypo('고성'), null);
});

test('requireChoice resolves a unique liquid-choseong hub before the hybrid wait', () => {
  const handlers = readFileSync(handlersPath, 'utf8');
  const curatedAt = handlers.indexOf('const curated = await buildCuratedEnterDisambiguation(query);');
  const liquidAt = handlers.indexOf('matchDomesticHubByLiquidChoseongTypo(query)');
  const hybridAt = handlers.indexOf('buildExploreSiteSearchHybridSuggestions(query)');
  assert.ok(curatedAt > 0 && liquidAt > curatedAt && hybridAt > liquidAt);
  assert.match(handlers, /buildExploreSubmitParityDisambiguation\(liquidHub\.name\)/);
});

test('Korean overseas typo 가미고치 — allowAiTypo false (block unchanged)', () => {
  assert.equal(isLikelyMoodQuery('가미고치'), false);
  assert.equal(shouldSkipOverseasAiTypoForQuery('가미고치'), true);
  assert.equal(smartSearchAllowAiTypo('가미고치'), false);
  assert.equal(smartSearchMode('가미고치'), 'typo');
});

test('Latin typo Kamikochi — allowAiTypo true for Smart Search fallback', () => {
  assert.equal(shouldSkipOverseasAiTypoForQuery('Kamikochi'), false);
  assert.equal(smartSearchAllowAiTypo('Kamikochi'), true);
});

test('dictionary Cache hit skips only the overseas hangul block and requireChoice opens the place', () => {
  const handlers = readFileSync(handlersPath, 'utf8');
  assert.match(handlers, /sourceLabel !== "Cache" &&\s*shouldSkipOverseasAiTypoForQuery\(originalQuery\)/);
  assert.match(handlers, /buildSearchTypoNotice\(query, verifiedCachedLoc\)/);
  assert.match(handlers, /if \(requireChoice\) return verifiedCachedLoc;/);
  assert.match(handlers, /!skipTypoCorrection &&\s*cachedDict &&/);
  assert.match(handlers, /if \(skipTypoCorrection\) \{\s*return \{ __noResults: true, query \};/);
  assert.equal(smartSearchAllowAiTypo('가미고치'), false);
});

test('fallback failure → __noResults still uses attachSearchTypoNoResults on requireChoice path', () => {
  const handlers = readFileSync(handlersPath, 'utf8');
  const tail = handlers.slice(handlers.indexOf('if (requireChoice) {'), handlers.indexOf('const wantsAiChat'));
  assert.match(
    tail,
    /return attachSearchTypoNoResults\(\s*\{\s*__noResults: true, query \},\s*requireChoiceEnterNoPlaceHits \? requireChoiceHybridSuggestions : \[\],\s*\{\s*searchIntentInvokedThisEnter\s*\},\s*\)/,
  );
});

test('attachSearchTypoNoResults skips when Smart Search fallback already invoked search_intent', async () => {
  resetSearchTypoSuggestForTests();
  let calls = 0;
  const result = await attachSearchTypoNoResults(
    { __noResults: true, query: '가미고치' },
    [],
    {
      enabled: true,
      searchIntentInvokedThisEnter: true,
      invoke: async () => {
        calls += 1;
        return { text: '{}' };
      },
    },
  );
  assert.equal(calls, 0);
  assert.equal(result.__noResults, true);
  assert.equal(result.typoSuggest, undefined);
});

test('attachSearchTypoNoResults with flag off does not add second search_intent after failed fallback', async () => {
  resetSearchTypoSuggestForTests();
  let calls = 0;
  const payload = { __noResults: true, query: '조용한 바닷가' };
  const result = await attachSearchTypoNoResults(payload, [], {
    enabled: false,
    invoke: async () => {
      calls += 1;
      return { text: '{}' };
    },
  });
  assert.equal(calls, 0);
  assert.equal(result, payload);
  assert.equal(suggestionsNeedTypoSuggest('조용한 바닷가', []), false);
});