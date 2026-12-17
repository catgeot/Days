import assert from 'node:assert/strict';
import test from 'node:test';

import {
  classifyGeminiProxyFailure,
  GeminiProxyError,
} from '../../src/pages/Home/lib/geminiProxyError.js';
import {
  placeFromTypoSource,
  attachSearchTypoNoResults,
  requestSearchTypoSuggest,
  typoPlaceMatchesQuery,
  resetSearchTypoSuggestForTests,
  scheduleSearchTypoSuggest,
  classifySearchTypoOpening,
  buildSearchTypoNotice,
  armSearchTypoOriginal,
  isSearchTypoOriginalArmed,
  clearSearchTypoOriginal,
  SEARCH_TYPO_SESSION_MAX,
  suggestionsNeedTypoSuggest,
} from '../../src/pages/Home/lib/searchTypoSuggest.js';
import { classifySupabaseRequest } from '../../e2e/readOnlyGuard.js';
import { GATEO_ENV_FLAG_NAMES, isSearchTypoSuggestEnabled } from '../../src/shared/gateoFeatureFlags.js';

const PLACE_JSON = {
  intent_type: 'typo',
  name: '가미코치',
  name_en: 'Kamikochi',
  country: '일본',
  country_en: 'Japan',
  lat: 36.248,
  lng: 137.638,
  reason: '가미고치 오타',
};

function memoryStorage() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
  };
}

function successText() {
  return { text: JSON.stringify(PLACE_JSON) };
}

function callDeps(extra = {}) {
  return {
    enabled: true,
    storage: memoryStorage(),
    readDictionary: async () => null,
    writeDictionary: async () => {},
    invoke: async () => successText(),
    ...extra,
  };
}

test.beforeEach(() => {
  resetSearchTypoSuggestForTests();
});

test('VITE_GATEO_SEARCH_TYPO_SUGGEST defaults off', () => {
  const key = GATEO_ENV_FLAG_NAMES.SEARCH_TYPO_SUGGEST;
  const prev = globalThis.__VITE_ENV__?.[key];
  try {
    delete globalThis.__VITE_ENV__[key];
    assert.equal(isSearchTypoSuggestEnabled(), false);
    globalThis.__VITE_ENV__[key] = '1';
    assert.equal(isSearchTypoSuggestEnabled(), true);
    globalThis.__VITE_ENV__[key] = '0';
    assert.equal(isSearchTypoSuggestEnabled(), false);
  } finally {
    if (prev === undefined) delete globalThis.__VITE_ENV__[key];
    else globalThis.__VITE_ENV__[key] = prev;
  }
});

test('suggestionsNeedTypoSuggest is only for an unconfident name', () => {
  assert.equal(suggestionsNeedTypoSuggest('가미고치', []), true);
  assert.equal(suggestionsNeedTypoSuggest('가미고치', [{ name: 'Salon Kecantikan Kamikochi' }]), true);
  assert.equal(suggestionsNeedTypoSuggest('가미고치', [{ name: '가미코치' }]), false);
  assert.equal(suggestionsNeedTypoSuggest('번아웃', []), false);
  assert.equal(suggestionsNeedTypoSuggest('가', []), false);
});

test('attachSearchTypoNoResults keeps no-results when the flag is off', async () => {
  const payload = { __noResults: true, query: '가미고치' };
  const result = await attachSearchTypoNoResults(payload, [], { enabled: false });
  assert.equal(result, payload);
});

test('attachSearchTypoNoResults adds the place on the no-results path', async () => {
  const result = await attachSearchTypoNoResults(
    { __noResults: true, query: '가미고치' },
    [],
    callDeps(),
  );
  assert.equal(result.__noResults, true);
  assert.equal(result.typoSuggest.place.name, '가미코치');
});

test('flag off does not call search_intent', async () => {
  let calls = 0;
  const result = await requestSearchTypoSuggest('가미고치', callDeps({
    enabled: false,
    invoke: async () => {
      calls += 1;
      return successText();
    },
  }));
  assert.equal(result.status, 'skipped');
  assert.equal(calls, 0);
});

test('가미고치 resolves once and the next call uses the local cache', async () => {
  let calls = 0;
  let writes = 0;
  const storage = memoryStorage();
  const deps = callDeps({
    storage,
    invoke: async () => {
      calls += 1;
      return successText();
    },
    writeDictionary: async () => {
      writes += 1;
    },
  });
  const first = await requestSearchTypoSuggest('가미고치', deps);
  const second = await requestSearchTypoSuggest('가미고치', deps);
  assert.equal(first.status, 'place');
  assert.equal(first.place.name, '가미코치');
  assert.equal(first.place.name_en, 'Kamikochi');
  assert.equal(first.place.lat, 36.248);
  assert.equal(second.cached, 'local');
  assert.equal(calls, 1);
  assert.equal(writes, 1);
});

test('search_dictionary hit does not call search_intent', async () => {
  let calls = 0;
  const result = await requestSearchTypoSuggest('가미고치', callDeps({
    invoke: async () => {
      calls += 1;
      return successText();
    },
    readDictionary: async () => placeFromTypoSource('가미고치', PLACE_JSON),
  }));
  assert.equal(result.cached, 'dictionary');
  assert.equal(result.place.name, '가미코치');
  assert.equal(calls, 0);
});

test('dictionary write failure still returns the place', async () => {
  const result = await requestSearchTypoSuggest('가미고치', callDeps({
    writeDictionary: async () => {
      throw new Error('rpc down');
    },
  }));
  assert.equal(result.status, 'place');
  assert.equal(result.place.name, '가미코치');
  await new Promise((resolve) => setTimeout(resolve, 0));
});

test('invalid JSON is a visible invalid result and is not cached', async () => {
  const storage = memoryStorage();
  const first = await requestSearchTypoSuggest('가미고치', callDeps({
    storage,
    invoke: async () => ({ text: 'not-json' }),
  }));
  let calls = 0;
  const second = await requestSearchTypoSuggest('가미고치', callDeps({
    storage,
    invoke: async () => {
      calls += 1;
      return successText();
    },
  }));
  assert.equal(first.status, 'error');
  assert.equal(first.code, 'invalid');
  assert.equal(second.code, 'invalid');
  assert.equal(calls, 0);
  resetSearchTypoSuggestForTests();
  const third = await requestSearchTypoSuggest('가미고치', callDeps({
    storage,
    invoke: async () => {
      calls += 1;
      return successText();
    },
  }));
  assert.equal(third.status, 'place');
  assert.equal(calls, 1);
});

test('a name that matches the query is a result row, not a did-you-mean line', async () => {
  assert.equal(typoPlaceMatchesQuery('가미코치', { name: '가미코치', name_en: 'Kamikochi' }), true);
  assert.equal(typoPlaceMatchesQuery('  Kami Kochi ', { name: '가미코치', name_en: 'Kamikochi' }), true);
  assert.equal(typoPlaceMatchesQuery('가미고치', { name: '가미코치', name_en: 'Kamikochi' }), false);
  const result = await requestSearchTypoSuggest('가미코치', callDeps());
  assert.equal(result.status, 'place');
  assert.equal(result.sameAsQuery, true);
  assert.equal(result.place.lat, 36.248);
  const typo = await requestSearchTypoSuggest('가미고치', callDeps());
  assert.equal(typo.sameAsQuery, false);
});

test('the same failed query is not sent to search_intent again', async () => {
  let calls = 0;
  const invoke = async () => {
    calls += 1;
    throw new Error('network down');
  };
  const deps = callDeps({ invoke });
  const first = await requestSearchTypoSuggest('가미고치', deps);
  const second = await requestSearchTypoSuggest('가미고치', deps);
  assert.deepEqual(first, { status: 'error', code: 'failed' });
  assert.deepEqual(second, { status: 'error', code: 'failed' });
  assert.equal(calls, 1);
});

test('flag off never calls upsert_search_dictionary', async () => {
  let writes = 0;
  const writeDictionary = async () => {
    writes += 1;
  };
  const key = GATEO_ENV_FLAG_NAMES.SEARCH_TYPO_SUGGEST;
  const prev = globalThis.__VITE_ENV__?.[key];
  try {
    delete globalThis.__VITE_ENV__[key];
    await requestSearchTypoSuggest('가미고치', {
      storage: memoryStorage(),
      readDictionary: async () => null,
      writeDictionary,
      invoke: async () => successText(),
    });
    await attachSearchTypoNoResults({ __noResults: true, query: '가미고치' }, [], {
      storage: memoryStorage(),
      readDictionary: async () => null,
      writeDictionary,
      invoke: async () => successText(),
    });
    assert.equal(writes, 0);
  } finally {
    if (prev === undefined) delete globalThis.__VITE_ENV__[key];
    else globalThis.__VITE_ENV__[key] = prev;
  }
});

test('quota is a limit result', async () => {
  const result = await requestSearchTypoSuggest('가미고치', callDeps({
    invoke: async () => {
      throw new GeminiProxyError(classifyGeminiProxyFailure({
        data: { error: 'quota' },
        httpStatus: 429,
      }));
    },
  }));
  assert.deepEqual(result, { status: 'error', code: 'limit' });
});

test('network failure stays a failed result', async () => {
  const result = await requestSearchTypoSuggest('가미고치', callDeps({
    invoke: async () => {
      throw new Error('network down');
    },
  }));
  assert.deepEqual(result, { status: 'error', code: 'failed' });
});

test('session allows 8 real calls and the 9th does not call', async () => {
  let calls = 0;
  const invoke = async () => {
    calls += 1;
    return { text: 'not-json' };
  };
  for (let i = 0; i < SEARCH_TYPO_SESSION_MAX; i += 1) {
    const result = await requestSearchTypoSuggest(`오타${i}번`, callDeps({ invoke }));
    assert.equal(result.code, 'invalid');
  }
  const blocked = await requestSearchTypoSuggest('오타마지막', callDeps({
    invoke: async () => {
      calls += 1;
      return successText();
    },
  }));
  assert.equal(blocked.code, 'limit');
  assert.equal(calls, SEARCH_TYPO_SESSION_MAX);
});

test('the same query shares one in-flight call', async () => {
  let calls = 0;
  let release;
  const pending = new Promise((resolve) => {
    release = () => resolve(successText());
  });
  const deps = callDeps({
    storage: memoryStorage(),
    invoke: () => {
      calls += 1;
      return pending;
    },
  });
  const first = requestSearchTypoSuggest('가미고치', deps);
  const second = requestSearchTypoSuggest('가미고치', deps);
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(calls, 1);
  release();
  const [a, b] = await Promise.all([first, second]);
  assert.equal(a.status, 'place');
  assert.equal(b.place.name, '가미코치');
  assert.equal(calls, 1);
});

test('a second query waits until the in-flight call finishes', async () => {
  let calls = 0;
  let release;
  const pending = new Promise((resolve) => {
    release = () => resolve(successText());
  });
  const storage = memoryStorage();
  const invoke = (query) => {
    calls += 1;
    if (query === '가미고치') return pending;
    return Promise.resolve({
      text: JSON.stringify({ ...PLACE_JSON, name: '다른곳', name_en: 'Other' }),
    });
  };
  const first = requestSearchTypoSuggest('가미고치', callDeps({ storage, invoke }));
  const second = requestSearchTypoSuggest('가마고치', callDeps({ storage, invoke }));
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(calls, 1);
  release();
  await first;
  const other = await second;
  assert.equal(calls, 2);
  assert.equal(other.place.name, '다른곳');
});

test('local cache expires after 30 days', async () => {
  const storage = memoryStorage();
  let now = 1_000;
  await requestSearchTypoSuggest('가미고치', callDeps({
    storage,
    now: () => now,
  }));
  now += 31 * 24 * 60 * 60 * 1000;
  let calls = 0;
  const again = await requestSearchTypoSuggest('가미고치', callDeps({
    storage,
    now: () => now,
    invoke: async () => {
      calls += 1;
      return successText();
    },
  }));
  assert.equal(again.status, 'place');
  assert.equal(calls, 1);
});

test('one confirmed place opens, two places stay a choice, and none stays put', async () => {
  const one = await requestSearchTypoSuggest('가미고치', callDeps());
  assert.equal(classifySearchTypoOpening(one).action, 'open');
  assert.equal(buildSearchTypoNotice('가미고치', one.place).correctedName, '가미코치');
  assert.equal(buildSearchTypoNotice('가미코치', one.place), null);
  assert.equal(classifySearchTypoOpening({ status: 'place', place: one.place, places: [one.place], sameAsQuery: true }).action, 'same');

  resetSearchTypoSuggestForTests();
  let writes = 0;
  const two = await requestSearchTypoSuggest('가미후보', callDeps({
    invoke: async () => ({
      text: JSON.stringify({
        intent_type: 'typo',
        candidates: [
          PLACE_JSON,
          { ...PLACE_JSON, name: '가미코우치', name_en: 'Kamikouchi', lat: 36.25, lng: 137.64 },
        ],
      }),
    }),
    writeDictionary: async () => {
      writes += 1;
    },
  }));
  const choice = classifySearchTypoOpening(two);
  assert.equal(choice.action, 'choose');
  assert.equal(choice.places.length, 2);
  assert.equal(writes, 0);
  assert.equal(classifySearchTypoOpening({ status: 'error', code: 'failed' }).action, 'keep');
  assert.equal(classifySearchTypoOpening({ status: 'place', places: [] }).action, 'keep');
});

test('original-term arm matches only that query', () => {
  const store = new Map();
  const previous = globalThis.sessionStorage;
  globalThis.sessionStorage = {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
  };
  try {
    armSearchTypoOriginal('가미고치');
    assert.equal(isSearchTypoOriginalArmed('가미고치'), true);
    assert.equal(isSearchTypoOriginalArmed('가미코치'), false);
    clearSearchTypoOriginal('가미고치');
    assert.equal(isSearchTypoOriginalArmed('가미고치'), false);
  } finally {
    if (previous === undefined) delete globalThis.sessionStorage;
    else globalThis.sessionStorage = previous;
  }
});

test('place-stat and dictionary writes stay outside the read-only allowlist', () => {
  for (const rpc of [
    'increment_place_stats',
    'record_place_visit',
    'increment_report_view',
    'upsert_search_dictionary',
    'bump_search_dictionary_served',
  ]) {
    assert.equal(
      classifySupabaseRequest('POST', `https://example.supabase.co/rest/v1/rpc/${rpc}`),
      'reject',
      rpc,
    );
  }
});

test('schedule waits for the debounce and cancel drops the result', async () => {
  let seen = 0;
  const cancel = scheduleSearchTypoSuggest('가미고치', () => {
    seen += 1;
  }, callDeps({ debounceMs: 30 }));
  cancel();
  await new Promise((resolve) => setTimeout(resolve, 50));
  assert.equal(seen, 0);

  let result = null;
  scheduleSearchTypoSuggest('가미고치', (next) => {
    result = next;
  }, callDeps({ debounceMs: 15 }));
  await new Promise((resolve) => setTimeout(resolve, 40));
  assert.equal(result?.place?.name, '가미코치');
});
