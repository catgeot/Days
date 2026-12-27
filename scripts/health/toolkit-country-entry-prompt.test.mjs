import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { buildToolkitPrompts } from '../../supabase/functions/_shared/toolkitPrompts.js';
import {
  fetchToolkitCountryEntryInfo,
  formatToolkitOfficialEntryFacts,
  resolveToolkitCountryEntryLookup,
} from '../../supabase/functions/_shared/toolkitCountryEntryInfo.js';

const ASOF = '2026-12-27';

const CN_ROW = {
  country_iso2: 'CN',
  country_nm: '중국',
  country_eng_nm: 'China',
  gnrl_pspt_visa_cn: '30일(한시적 일방조치~28.12.31까지)',
  visa_status: 'exempt',
  visa_listed: true,
  alarm_listed: true,
  alarms: [{ lvl: 2, region_ty: '전체', remark: '여행자제 안내' }],
  synced_at: '2026-12-27T03:00:00.000Z',
};

function mockCountryEntryClient({ isoRow = null, nameRow = null, error = null } = {}) {
  return {
    from(table) {
      assert.equal(table, 'country_entry_info');
      const filters = {};
      const api = {
        select() {
          return api;
        },
        eq(column, value) {
          filters[column] = value;
          return api;
        },
        ilike(column, value) {
          filters[column] = value;
          return api;
        },
        limit() {
          return api;
        },
        async maybeSingle() {
          if (error) return { data: null, error: { message: error } };
          if (filters.country_iso2) {
            return {
              data: isoRow && isoRow.country_iso2 === filters.country_iso2 ? isoRow : null,
              error: null,
            };
          }
          if (filters.country_nm || filters.country_eng_nm) {
            return { data: nameRow, error: null };
          }
          return { data: null, error: null };
        },
      };
      return api;
    },
  };
}

test('resolveToolkitCountryEntryLookup maps China and skips hidden slug/domestic', () => {
  assert.deepEqual(
    resolveToolkitCountryEntryLookup({ slug: 'shanghai', country: '중국', locationName: '상하이' }),
    { iso2: 'CN', hideAlarm: false, fallbackNames: [], skip: false },
  );
  assert.equal(resolveToolkitCountryEntryLookup({ slug: 'hong-kong', country: '중국' }).iso2, 'HK');
  assert.equal(resolveToolkitCountryEntryLookup({ slug: 'saipan', country: '북마리아나 제도' }).skip, true);
  assert.equal(resolveToolkitCountryEntryLookup({ slug: 'seoul', country: '한국' }).skip, true);
  assert.deepEqual(
    resolveToolkitCountryEntryLookup({ slug: 'honolulu', country: '미국' }),
    { iso2: 'US', hideAlarm: true, fallbackNames: [], skip: false },
  );
});

test('resolveToolkitCountryEntryLookup falls back to country/location names', () => {
  const lookup = resolveToolkitCountryEntryLookup({
    slug: 'unknown-place',
    country: '테스트공화국',
    locationName: '테스트시티',
  });
  assert.equal(lookup.iso2, null);
  assert.equal(lookup.skip, false);
  assert.deepEqual(lookup.fallbackNames, ['테스트공화국', '테스트시티']);
});

test('formatToolkitOfficialEntryFacts includes China 30-day window', () => {
  const ko = formatToolkitOfficialEntryFacts({ row: CN_ROW, hideAlarm: false }, 'ko');
  assert.match(ko, /사증: 사증면제 · 30일\(한시적 일방조치~28\.12\.31까지\)/);
  assert.match(ko, /여행경보: 2단계\(여행자제\)/);
  const hidden = formatToolkitOfficialEntryFacts({ row: CN_ROW, hideAlarm: true }, 'ko');
  assert.match(hidden, /30일/);
  assert.doesNotMatch(hidden, /여행경보/);
  assert.equal(formatToolkitOfficialEntryFacts(null, 'ko'), '');
});

test('KO/EN prompts include official China facts, contradiction hint, and italic ban', () => {
  const countryEntry = { row: CN_ROW, hideAlarm: false };
  const ko = buildToolkitPrompts('ko', '상하이', '', 'shanghai', ASOF, countryEntry);
  const en = buildToolkitPrompts('en', 'Shanghai', '', 'shanghai', ASOF, countryEntry);

  assert.match(ko.systemPrompt, /\*\*\[외교부 공식 입국·경보 참고 사실\]\*\*/);
  assert.match(ko.systemPrompt, /30일\(한시적 일방조치~28\.12\.31까지\)/);
  assert.match(ko.systemPrompt, /과거 15일 무비자/);
  assert.match(ko.systemPrompt, /2025년 11월/);
  assert.match(ko.systemPrompt, /단일 별표 기울임/);
  assert.match(ko.systemPrompt, /\*\*텍스트\*\*/);

  assert.match(en.systemPrompt, /\*\*\[Official foreign-ministry entry and advisory facts\]\*\*/);
  assert.match(en.systemPrompt, /30일\(한시적 일방조치~28\.12\.31까지\)/);
  assert.match(en.systemPrompt, /past 15-day visa-free stay/);
  assert.match(en.systemPrompt, /November 2025 cutoff/);
  assert.match(en.systemPrompt, /single-asterisk italics/);
  assert.match(en.systemPrompt, /\*\*text\*\*/);
});

test('null country_entry_info still builds the existing prompt safely', () => {
  for (const locale of ['ko', 'en']) {
    const locationName = locale === 'ko' ? '하얼빈' : 'Harbin';
    const prompts = buildToolkitPrompts(locale, locationName, '', 'harbin', ASOF, null);
    assert.equal(typeof prompts.systemPrompt, 'string');
    assert.equal(typeof prompts.userPrompt, 'string');
    assert.match(prompts.systemPrompt, new RegExp(ASOF));
    assert.match(prompts.userPrompt, /"visa":/);
    assert.doesNotMatch(prompts.systemPrompt, /외교부 공식 입국·경보 참고 사실/);
    assert.doesNotMatch(prompts.systemPrompt, /Official foreign-ministry entry and advisory facts/);
    assert.doesNotMatch(prompts.systemPrompt, /과거 15일 무비자|past 15-day visa-free stay/);
  }

  const omitted = buildToolkitPrompts('ko', '하얼빈', '', 'harbin', ASOF);
  assert.match(omitted.systemPrompt, /오늘은 2026-12-27 \(Asia\/Seoul\)입니다/);
  assert.match(omitted.userPrompt, /"safety":/);
});

test('fetchToolkitCountryEntryInfo reads iso row and fails open', async () => {
  const hit = await fetchToolkitCountryEntryInfo(mockCountryEntryClient({ isoRow: CN_ROW }), {
    slug: 'shanghai',
    country: '중국',
    locationName: '상하이',
  });
  assert.equal(hit?.row?.country_iso2, 'CN');
  assert.equal(hit?.hideAlarm, false);

  const hawaii = await fetchToolkitCountryEntryInfo(
    mockCountryEntryClient({
      isoRow: { ...CN_ROW, country_iso2: 'US', country_nm: '미국', gnrl_pspt_visa_cn: '90일' },
    }),
    { slug: 'honolulu', country: '미국', locationName: '호놀룰루' },
  );
  assert.equal(hawaii?.hideAlarm, true);

  const missed = await fetchToolkitCountryEntryInfo(mockCountryEntryClient({ isoRow: null }), {
    slug: 'shanghai',
    country: '중국',
    locationName: '상하이',
  });
  assert.equal(missed, null);

  const failed = await fetchToolkitCountryEntryInfo(
    mockCountryEntryClient({ error: 'relation does not exist' }),
    { slug: 'shanghai', country: '중국', locationName: '상하이' },
  );
  assert.equal(failed, null);

  const named = await fetchToolkitCountryEntryInfo(
    mockCountryEntryClient({ nameRow: { ...CN_ROW, country_nm: '테스트공화국' } }),
    { slug: 'unknown-place', country: '테스트공화국', locationName: '테스트시티' },
  );
  assert.equal(named?.row?.country_nm, '테스트공화국');
});

test('edge wires fail-open country_entry_info lookup into prompts', () => {
  const src = readFileSync(new URL('../../supabase/functions/update-place-toolkit/index.ts', import.meta.url), 'utf8');
  assert.match(src, /fetchToolkitCountryEntryInfo/);
  assert.match(src, /country_entry_info lookup skipped/);
  assert.match(src, /countryEntry,/);
});
