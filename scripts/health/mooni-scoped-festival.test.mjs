import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  buildMooniKoreaFestivalSystemHint,
  buildMooniKoreaFestivalZeroCandidateUserReply,
  GATEO_KOREA_FESTIVAL_BASE,
  mergeMooniKoreaFestivalReply,
  mooniReplyLocaleIsEn,
  parseMooniFestivalTimeWindow,
  polishFestivalModelReply,
  selectMooniKoreaFestivalCandidates,
} from '../../src/shared/korea/mooniKoreaFestivalAssist.js';
import {
  MOONI_GENERAL_CHAT_MAX_AGE_MS,
  resolveMooniChatScope,
} from '../../src/pages/Home/lib/mooniChatScope.js';
import {
  decodeMooniScopedLastChatEntry,
  persistMooniLastChatId,
  readMooniLastChatId,
} from '../../src/pages/Home/lib/tripChatUtils.js';
import {
  __testResetMooniTitleEnCache,
  __testSetMooniTitleEnFetch,
  ensureKoreaFestivalItemsTitleEnForMooni,
} from '../../src/pages/Korea/fetchKoreaFestivalsWindow.js';
import {
  __testResetFetchKoreaFestivalsRolling12,
  __testSetFetchKoreaFestivalsRolling12,
  resolvePlaceChatKoreaFestivalHint,
} from '../../src/pages/Home/lib/resolvePlaceChatKoreaFestivalHint.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const weekFixture = JSON.parse(
  readFileSync(join(root, 'scripts/data/mooni-scoped-festival-week-fixture.json'), 'utf8'),
);

const FLAG = 'VITE_GATEO_MOONI_SCOPED_FESTIVAL';

function withFlag(on, fn) {
  const prev = globalThis.__VITE_ENV__?.[FLAG];
  globalThis.__VITE_ENV__ = { ...(globalThis.__VITE_ENV__ || {}), [FLAG]: on ? '1' : '' };
  try {
    return fn();
  } finally {
    if (prev === undefined) delete globalThis.__VITE_ENV__[FLAG];
    else globalThis.__VITE_ENV__[FLAG] = prev;
  }
}

function mockStorage() {
  const session = new Map();
  const local = new Map();
  globalThis.sessionStorage = {
    getItem: (k) => session.get(k) ?? null,
    setItem: (k, v) => session.set(k, v),
    removeItem: (k) => session.delete(k),
  };
  globalThis.localStorage = {
    getItem: (k) => local.get(k) ?? null,
    setItem: (k, v) => local.set(k, v),
    removeItem: (k) => local.delete(k),
  };
  return { session, local };
}

const NOW = new Date('2026-10-29T12:00:00+09:00');

assert.equal(resolveMooniChatScope(null), 'general');
assert.equal(
  resolveMooniChatScope({ mooniPlaceContext: { slug: 'seoul', name: '서울' } }),
  'place:seoul',
);

const mondayKst = parseMooniFestivalTimeWindow(
  '서울 이번주 축제',
  new Date('2026-10-26T00:10:00+09:00'),
);
assert.equal(mondayKst.startYmd, '20261026');
assert.equal(mondayKst.endYmd, '20261101');

withFlag(true, () => {
  mockStorage();
  persistMooniLastChatId('trip-seoul', null, { mooniPlaceContext: { slug: 'seoul' } });
  persistMooniLastChatId('trip-general', null, 'general');
  assert.equal(
    readMooniLastChatId(null, { mooniPlaceContext: { slug: 'seoul' } }),
    'trip-seoul',
  );
  assert.equal(readMooniLastChatId(null, 'general'), 'trip-general');
});

withFlag(true, () => {
  mockStorage();
  const savedAt = Date.now() - 1000;
  globalThis.sessionStorage.setItem('gateo_mooni_last_chat_id', 'legacy-trip-99');
  globalThis.sessionStorage.setItem('gateo_mooni_last_chat_saved_at', String(savedAt));
  const migrated = readMooniLastChatId(null, 'general');
  assert.equal(migrated, 'legacy-trip-99');
  assert.equal(globalThis.sessionStorage.getItem('gateo_mooni_last_chat_id'), null);
  const scopedRaw = globalThis.sessionStorage.getItem('gateo_mooni_last_chat_id:general');
  assert.ok(scopedRaw);
  const scoped = JSON.parse(scopedRaw);
  assert.equal(scoped.savedAt, savedAt);
});

withFlag(true, () => {
  mockStorage();
  const savedAt = Date.now() - 500;
  globalThis.sessionStorage.setItem('gateo_mooni_last_chat_id', 'legacy-local-saved-at');
  globalThis.localStorage.setItem('gateo_mooni_last_chat_saved_at', String(savedAt));
  assert.equal(globalThis.sessionStorage.getItem('gateo_mooni_last_chat_saved_at'), null);
  const migrated = readMooniLastChatId(null, 'general');
  assert.equal(migrated, 'legacy-local-saved-at');
  const scoped = JSON.parse(globalThis.sessionStorage.getItem('gateo_mooni_last_chat_id:general'));
  assert.equal(scoped.savedAt, savedAt);
});

withFlag(true, () => {
  mockStorage();
  globalThis.localStorage.setItem('gateo_mooni_last_chat_id_user-1', 'user-trip');
  globalThis.localStorage.setItem(
    'gateo_mooni_last_chat_saved_at_user-1',
    String(Date.now()),
  );
  globalThis.localStorage.setItem('gateo_mooni_last_chat_id', 'guest-trip');
  readMooniLastChatId('user-1', 'general');
  assert.equal(globalStorageGet('gateo_mooni_last_chat_id'), 'guest-trip');
});

function globalStorageGet(k) {
  return globalThis.localStorage.getItem(k);
}

withFlag(true, () => {
  mockStorage();
  globalThis.sessionStorage.setItem('gateo_mooni_last_chat_id', 'stale-plain');
  assert.equal(readMooniLastChatId(null, 'general'), null);
});

withFlag(true, () => {
  mockStorage();
  const savedAt = Date.now() - MOONI_GENERAL_CHAT_MAX_AGE_MS - 1000;
  globalThis.sessionStorage.setItem(
    'gateo_mooni_last_chat_id:general',
    JSON.stringify({ id: 'stale-general', savedAt }),
  );
  assert.equal(readMooniLastChatId(null, 'general'), null);
});

withFlag(true, () => {
  const items = weekFixture.items;
  assert.ok(Array.isArray(items) && items.length >= 5);

  const seoulPick = selectMooniKoreaFestivalCandidates(items, {
    userText: '서울 이번주 축제',
    now: NOW,
  });
  assert.ok(seoulPick.candidates.length > 0, '서울 이번 주(10.26–11.01) 후보 > 0');

  const sokchoPick = selectMooniKoreaFestivalCandidates(items, {
    userText: '속초 이번주 축제',
    now: NOW,
  });
  assert.equal(sokchoPick.candidates.length, 0, '속초 이번 주 후보 0');
  assert.equal(
    sokchoPick.candidates.some((c) => String(c.title).includes('설악')),
    false,
    '설악문화제 excluded for week 10.26–11.01',
  );

  const hint = buildMooniKoreaFestivalSystemHint({
    userText: '속초 이번주 축제',
    items: [],
    locale: 'ko',
    now: NOW,
    scopedFestivalEnabled: true,
  });
  assert.match(hint, /속초/);
  assert.doesNotMatch(hint, /속초과/);
  assert.doesNotMatch(hint, /겹치는 행사가 없습니다|목록에 있는 축제만/);

  const merged = mergeMooniKoreaFestivalReply('모델이 지어낸 축제 답변', {
    candidates: [],
    userText: '속초 이번주 축제',
    locale: 'ko',
    now: NOW,
    scopedFestivalEnabled: true,
  });
  assert.match(merged, /모델이 지어낸 축제 답변/);
  assert.match(merged, /GATEO가 날짜를 확인한 축제/);
  assert.match(merged, /https:\/\/www\.gateo\.kr\/korea\//);
  assert.doesNotMatch(merged, /겹치는 행사는 없어요/);

  const mergedEn = mergeMooniKoreaFestivalReply('Model reply', {
    candidates: [],
    userText: '속초 이번주 축제',
    locale: 'en-US',
    now: NOW,
    scopedFestivalEnabled: true,
  });
  assert.match(mergedEn, /Model reply/);
  assert.match(mergedEn, /Festivals with GATEO-confirmed dates/);
  assert.doesNotMatch(mergedEn, /[가-힣]/);
  assert.match(mergedEn, /https:\/\/www\.gateo\.kr\/korea\//);

  const weekendHint = buildMooniKoreaFestivalSystemHint({
    userText: '서울 이번주말 축제',
    items: weekFixture.items,
    locale: 'ko',
    now: NOW,
    scopedFestivalEnabled: true,
  });
  assert.match(weekendHint, /이번 주말과/);
  assert.doesNotMatch(weekendHint, /이번 주말와/);

  const mergedList = mergeMooniKoreaFestivalReply('서울 축제', {
    candidates: seoulPick.candidates.slice(0, 2),
    userText: '서울 이번주 축제',
    locale: 'ko',
    now: NOW,
    scopedFestivalEnabled: true,
  });
  assert.match(mergedList, /\[.+\]\(https:\/\/www\.gateo\.kr\/korea\/\?festival=\d+\)/);
  assert.doesNotMatch(mergedList, /\*\*\*\*/);
  const polishedList = polishFestivalModelReply(mergedList, {
    locale: 'ko',
    userText: '서울 이번주 축제',
  });
  const linkCount = (polishedList.match(/gateo\.kr\/korea\/\?festival=/g) || []).length;
  assert.ok(linkCount >= 2, `polish should keep list links, got ${linkCount}`);

  const enCandidate = {
    ...seoulPick.candidates[0],
    titleEn: 'Garden Night Market WICKED',
  };
  const mergedEnList = mergeMooniKoreaFestivalReply('intro', {
    candidates: [enCandidate],
    userText: '서울 이번주 축제',
    locale: 'en',
    now: NOW,
    scopedFestivalEnabled: true,
  });
  assert.match(mergedEnList, /Garden Night Market WICKED \(백년나이트/);
});

withFlag(false, () => {
  mockStorage();
  persistMooniLastChatId('trip-off', null, null);
  assert.equal(globalThis.sessionStorage.getItem('gateo_mooni_last_chat_saved_at'), null);
  assert.equal(globalThis.localStorage.getItem('gateo_mooni_last_chat_saved_at'), null);
  assert.equal(globalThis.sessionStorage.getItem('gateo_mooni_last_chat_id'), 'trip-off');
});

test('ensureKoreaFestivalItemsTitleEnForMooni flag OFF makes no titleEn fetch', async () => {
  const prev = globalThis.__VITE_ENV__?.[FLAG];
  globalThis.__VITE_ENV__ = { ...(globalThis.__VITE_ENV__ || {}), [FLAG]: '' };
  try {
    __testResetMooniTitleEnCache();
    let fetchCalls = 0;
    __testSetMooniTitleEnFetch(async () => {
      fetchCalls += 1;
      throw new Error('must not fetch titleEn when flag OFF');
    });
    const koItems = [{ contentId: '1', title: '축제', eventStartDate: '20260101' }];
    const out = await ensureKoreaFestivalItemsTitleEnForMooni(koItems, {
      scopedFestivalEnabled: false,
      locale: 'en-US',
    });
    assert.equal(fetchCalls, 0);
    assert.equal(out, koItems);
  } finally {
    __testResetMooniTitleEnCache();
    if (prev === undefined) delete globalThis.__VITE_ENV__[FLAG];
    else globalThis.__VITE_ENV__[FLAG] = prev;
  }
});

test('ensureKoreaFestivalItemsTitleEnForMooni keeps original items when fetch throws', async () => {
  __testResetMooniTitleEnCache();
  let fetchCalls = 0;
  __testSetMooniTitleEnFetch(async () => {
    fetchCalls += 1;
    throw new Error('network fail');
  });
  const koItems = [{ contentId: '1', title: '축제', eventStartDate: '20260101' }];
  const out = await ensureKoreaFestivalItemsTitleEnForMooni(koItems, {
    scopedFestivalEnabled: true,
    locale: 'en',
    now: NOW,
  });
  assert.equal(fetchCalls, 1);
  assert.equal(out.length, 1);
  assert.equal(out[0].title, '축제');
  assert.equal(out[0].titleEn, undefined);
  const out2 = await ensureKoreaFestivalItemsTitleEnForMooni(koItems, {
    scopedFestivalEnabled: true,
    locale: 'en',
    now: NOW,
  });
  assert.equal(fetchCalls, 1, 'failure cached — no second live fetch within 60s');
  assert.equal(out2[0].title, '축제');
  __testResetMooniTitleEnCache();
});

test('resolvePlaceChatKoreaFestivalHint flag OFF skips titleEn fetch on EN festival query', async () => {
  const prev = globalThis.__VITE_ENV__?.[FLAG];
  globalThis.__VITE_ENV__ = { ...(globalThis.__VITE_ENV__ || {}), [FLAG]: '' };
  try {
    __testResetMooniTitleEnCache();
    __testResetFetchKoreaFestivalsRolling12();
    let titleEnFetchCalls = 0;
    __testSetMooniTitleEnFetch(async () => {
      titleEnFetchCalls += 1;
      throw new Error('must not fetch');
    });
    __testSetFetchKoreaFestivalsRolling12(async () => ({
      ok: true,
      items: [{ contentId: '99', title: '축제', eventStartDate: '20261001' }],
      fromCache: true,
    }));
    await resolvePlaceChatKoreaFestivalHint({
      userText: 'Seoul festivals this week',
      locale: 'en-US',
      boundPlaceName: 'Seoul',
    });
    assert.equal(titleEnFetchCalls, 0);
  } finally {
    __testResetMooniTitleEnCache();
    __testResetFetchKoreaFestivalsRolling12();
    if (prev === undefined) delete globalThis.__VITE_ENV__[FLAG];
    else globalThis.__VITE_ENV__[FLAG] = prev;
  }
});

withFlag(false, () => {
  const mondayOff = parseMooniFestivalTimeWindow(
    '서울 이번주 축제',
    new Date('2026-10-26T00:10:00+09:00'),
  );
  assert.equal(mondayOff.startYmd, '20261026');
  assert.equal(mondayOff.endYmd, '20261101');
});

assert.equal(mooniReplyLocaleIsEn('en-US'), true);
assert.equal(mooniReplyLocaleIsEn('en-GB'), true);
assert.equal(mooniReplyLocaleIsEn('ko'), false);

withFlag(false, () => {
  const merged = mergeMooniKoreaFestivalReply('keep me', {
    candidates: [],
    userText: '서울 이번주 축제',
    now: NOW,
    scopedFestivalEnabled: false,
  });
  assert.equal(merged, 'keep me');
});

assert.equal(GATEO_KOREA_FESTIVAL_BASE, 'https://www.gateo.kr/korea/');
assert.match(
  buildMooniKoreaFestivalZeroCandidateUserReply({
    locale: 'ko',
    userText: '속초 이번주 축제',
    window: { label: '이번 주' },
  }),
  /https:\/\/www\.gateo\.kr\/korea\//,
);

test('zero-candidate KO — 다른 축제 질문에 다른과 없음', () => {
  const body = buildMooniKoreaFestivalZeroCandidateUserReply({
    locale: 'ko',
    userText: '다른 축제 있어?',
    boundPlaceName: '서울빛초롱축제',
    window: { label: '앞으로 30일' },
  });
  assert.doesNotMatch(body, /다른과/);
  assert.match(body, /다른 행사와 겹치는 행사는 없어요/);
});
