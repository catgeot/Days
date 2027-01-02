import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  applyPlannerGroundingCheck,
  applyPlannerEntryFeeReference,
  clearUngroundedCostsAndDates,
  checkPlannerGuideLinks,
  normalizeComparableToken,
} from '../../supabase/functions/_shared/plannerGroundingCheck.js';
import { PLANNER_ENTRY_FEE_REFERENCE } from '../../supabase/functions/_shared/plannerEntryFeeReference.js';
import { buildPlannerResearchUserPrompt } from '../../supabase/functions/_shared/plannerToolkitGemini.js';

test('research prompts mention national entry rules and official sources (ko/en)', () => {
  const ko = buildPlannerResearchUserPrompt('화천', 'ko');
  const en = buildPlannerResearchUserPrompt('Hwacheon', 'en');
  assert.match(ko, /국가 단위 입국 요건/);
  assert.match(ko, /0404\.go\.kr/);
  assert.match(ko, /k-eta\.go\.kr/);
  assert.match(en, /national-level entry rules/i);
  assert.match(en, /0404\.go\.kr/);
  assert.match(en, /k-eta\.go\.kr/i);
});

test('normalizeComparableToken matches currency and date variants', () => {
  const usdA = new Set(normalizeComparableToken('$40.62'));
  const usdB = new Set(normalizeComparableToken('40.62달러'));
  assert.ok([...usdA].some((s) => usdB.has(s)), 'USD variants align');

  const krwA = new Set(normalizeComparableToken('10,000원'));
  const krwB = new Set(normalizeComparableToken('1만 원'));
  assert.ok([...krwA].some((s) => krwB.has(s)), 'KRW 만원 aligns with digits');

  const yenRange = new Set(normalizeComparableToken('270~310엔'));
  const yenRangeHyphen = new Set(normalizeComparableToken('270-310 엔'));
  assert.ok([...yenRange].some((s) => yenRangeHyphen.has(s)), 'yen range variants');

  const d1 = new Set(normalizeComparableToken('2027-12-31'));
  const d2 = new Set(normalizeComparableToken('2027년 12월 31일'));
  assert.ok([...d1].some((s) => d2.has(s)), 'ISO and Korean date');
});

test('clearUngroundedCostsAndDates keeps grounded values and strips only ungrounded tokens', () => {
  const guide = {
    categories: {
      money: { advice: 'K-ETA fee 10,000원 and taxi about 50,000원', url: null },
      season: { advice: '한시 면제 2027-12-31까지', url: null },
    },
    pre_travel: [{ title: 'K-ETA', url: 'https://www.k-eta.go.kr/', cost: '$99' }],
  };
  const corpus = {
    researchText: 'K-ETA 수수료 10000원. 한시 면제 2027-12-31.',
    sourceUrls: [],
    systemPrompt: '',
    userPrompt: '',
  };
  const { guide: next, ungroundedCleared } = clearUngroundedCostsAndDates(guide, corpus);
  assert.match(next.categories.money.advice, /10,000원/);
  assert.doesNotMatch(next.categories.money.advice, /50,000원/);
  assert.equal(next.categories.season.advice, '한시 면제 2027-12-31까지');
  assert.equal(next.pre_travel[0].cost, 'Check the official site for current fees.');
  assert.ok(ungroundedCleared.some((row) => row.path.includes('money')));
  assert.ok(ungroundedCleared.some((row) => row.path.includes('pre_travel[0].cost')));
});

test('clearUngroundedCostsAndDates treats corpus dollar spelling as grounded', () => {
  const guide = {
    categories: { money: { advice: 'ESTA fee $40.62 per person', url: null } },
  };
  const corpus = {
    researchText: 'ESTA 신청비는 40.62달러입니다.',
    sourceUrls: [],
    systemPrompt: '',
    userPrompt: '',
  };
  const { guide: next, ungroundedCleared } = clearUngroundedCostsAndDates(guide, corpus);
  assert.match(next.categories.money.advice, /\$40\.62/);
  assert.equal(ungroundedCleared.length, 0);
});

test('checkPlannerGuideLinks replaces 404 with domain root when root is ok', async () => {
  const guide = {
    categories: {
      map_poi: {
        advice: 'see https://www.ulleung.go.kr/tour/page.htm?mnu_uid=1758&',
        url: 'https://www.ulleung.go.kr/tour/page.htm?mnu_uid=1758&',
      },
    },
  };
  const fetchMock = async (url, init) => {
    if (url === 'https://www.ulleung.go.kr/tour/page.htm?mnu_uid=1758&') {
      return new Response('', { status: 404 });
    }
    if (url === 'https://www.ulleung.go.kr/') {
      return new Response('ok', { status: 200 });
    }
    throw new Error(`unexpected url ${url}`);
  };
  const { guide: next, linkCheck } = await checkPlannerGuideLinks(guide, fetchMock);
  assert.equal(next.categories.map_poi.url, 'https://www.ulleung.go.kr/');
  assert.match(next.categories.map_poi.advice, /https:\/\/www\.ulleung\.go\.kr\//);
  assert.equal(linkCheck[0].action, 'replaced_with_domain_root');
});

test('checkPlannerGuideLinks keeps url on 403 as unverified', async () => {
  const url = 'https://www.mofa.go.jp/j_info/visit/visa/short/novisa.html';
  const guide = { categories: { visa: { advice: 'Japan visa-free', url } } };
  const fetchMock = async () => new Response('', { status: 403 });
  const { guide: next, linkCheck } = await checkPlannerGuideLinks(guide, fetchMock);
  assert.equal(next.categories.visa.url, url);
  assert.equal(linkCheck[0].action, 'unverified');
  assert.equal(linkCheck[0].status, 403);
});

test('planner prompt dry-run runs grounding check only when search is on', () => {
  const src = readFileSync(new URL('../planner-prompt-dry-run.mjs', import.meta.url), 'utf8');
  assert.match(src, /applyPlannerGroundingCheck/);
  assert.match(src, /if \(googleSearch\)/);
  assert.match(src, /--repeat/);
});

test('clearUngroundedCostsAndDates preserves phone, route numbers, and durations', () => {
  const guide = {
    categories: {
      transport: {
        advice: '문의 02-3210-0404, 7번 버스 약 30분 소요, 112 신고',
        url: null,
      },
    },
  };
  const corpus = {
    researchText: '공항 리무진 안내.',
    sourceUrls: [],
    systemPrompt: '',
    userPrompt: '',
  };
  const { guide: next, ungroundedCleared } = clearUngroundedCostsAndDates(guide, corpus);
  assert.match(next.categories.transport.advice, /02-3210-0404/);
  assert.match(next.categories.transport.advice, /7번 버스/);
  assert.match(next.categories.transport.advice, /30분/);
  assert.equal(ungroundedCleared.length, 0);
});

test('clearUngroundedCostsAndDates removes full ungrounded ISO dates without orphan suffixes', () => {
  const guide = {
    categories: {
      season: { advice: '한시 면제 2099-12-31까지', url: null },
    },
  };
  const corpus = {
    researchText: '면제 안내 없음',
    sourceUrls: [],
    systemPrompt: '',
    userPrompt: '',
  };
  const { guide: next } = clearUngroundedCostsAndDates(guide, corpus);
  assert.doesNotMatch(next.categories.season.advice, /2099-12-31/);
  assert.doesNotMatch(next.categories.season.advice, /-31까지/);
});

test('applyPlannerEntryFeeReference replaces stale Guam ESTA $21 with official fee', () => {
  const guide = {
    pre_travel: [
      {
        title: '미국 ESTA 신청 (선택)',
        url: 'https://esta.cbp.dhs.gov/',
        cost: '$21',
      },
    ],
    categories: {
      visa: { advice: '사전 승인($21) 권장', url: 'https://esta.cbp.dhs.gov/' },
    },
  };
  const { guide: next, corrections } = applyPlannerEntryFeeReference(guide);
  assert.equal(next.pre_travel[0].cost, '$40.62');
  assert.match(next.categories.visa.advice, /\$40\.62/);
  assert.doesNotMatch(next.categories.visa.advice, /\$21/);
  assert.ok(corrections.some((c) => c.key === 'US_ESTA'));
});

test('reference-backed ESTA fee survives grounding clear without research corpus', () => {
  const guide = {
    pre_travel: [
      {
        title: 'ESTA',
        url: 'https://esta.cbp.dhs.gov/',
        cost: '$40.62',
      },
    ],
  };
  const { guide: next, ungroundedCleared } = clearUngroundedCostsAndDates(guide, {
    researchText: 'no fee text',
    sourceUrls: [],
    systemPrompt: '',
    userPrompt: '',
    referenceCorpusLines: ['$40.62', '40.62 USD'],
  });
  assert.equal(next.pre_travel[0].cost, '$40.62');
  assert.equal(ungroundedCleared.length, 0);
});

test('PLANNER_ENTRY_FEE_REFERENCE rows include official sourceUrl and checkedOn', () => {
  for (const row of PLANNER_ENTRY_FEE_REFERENCE) {
    assert.match(row.sourceUrl, /^https:\/\//);
    assert.match(row.checkedOn, /^\d{4}-\d{2}-\d{2}$/);
  }
});

test('applyPlannerGroundingCheck combines ungrounded and link passes', async () => {
  const guide = {
    categories: {
      visa: { advice: 'fee 99,000원', url: 'https://example.com/missing' },
    },
  };
  const fetchMock = async () => new Response('', { status: 404 });
  const { meta } = await applyPlannerGroundingCheck(guide, {
    researchText: 'no fees here',
    sourceUrls: [],
    systemPrompt: '',
    userPrompt: '',
    fetchImpl: fetchMock,
  });
  assert.ok(meta.ungroundedCleared.length);
  assert.ok(meta.linkCheck.length);
});