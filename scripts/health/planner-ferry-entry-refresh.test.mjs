import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { validatePlannerRefreshGuide } from '../../supabase/functions/_shared/plannerRefreshValidate.js';
import { buildToolkitPrompts } from '../../supabase/functions/_shared/toolkitPrompts.js';
import { PLANNER_PROMPT_DRY_RUN_DEFAULT_SLUGS } from '../planner-prompt-dry-run.mjs';

function completeGuide(label = 'ok') {
  return {
    is_complex: false,
    complexity_score: 10,
    primary_arrival_airports_iata: ['CJU'],
    journey_timeline: [{ step: 1, title: '도착', duration: '1h' }],
    categories: {
      visa: { advice: `${label} 입국 안내`, url: null },
      flight: { advice: `${label} 항공`, url: null },
      accommodation: { advice: `${label} 숙소`, url: null },
      connectivity: { advice: `${label} 통신`, url: null },
      transport: { advice: `${label} 교통`, url: null },
      apps: { advice: `${label} 앱`, url: null },
      map_poi: { advice: `${label} 명소`, url: null },
      safety: { advice: `${label} 안전`, url: null },
      airport_transfer: { advice: `${label} 공항 이동`, url: null },
    },
  };
}

test('jeju refresh rejects dropped ferry_booking and K-ETA details', () => {
  const previous = completeGuide('jeju-old');
  previous.categories.ferry_booking = {
    advice: '완도·목포에서 차량 페리로 제주행. [@SeaWorld Ferry@]',
    url: 'https://www.seaferry.co.kr/',
  };
  previous.categories.visa.advice =
    '제주 무사증. 무사증 제외국은 별도 확인. 제주 무사증이면 K-ETA가 필요 없는 경우가 있습니다. 공식 출처: 제주출입국·외국인청';

  const droppedFerry = completeGuide('jeju-new');
  droppedFerry.categories.visa.advice = previous.categories.visa.advice;
  droppedFerry.categories.ferry_booking = null;
  const ferryFail = validatePlannerRefreshGuide({
    nextGuide: droppedFerry,
    previousGuide: previous,
    todayIso: '2027-01-01',
    placeSlug: 'jeju',
  });
  assert.equal(ferryFail.ok, false);
  assert.match(ferryFail.errors.join(' '), /ferry_booking missing/);

  const droppedKeta = completeGuide('jeju-new');
  droppedKeta.categories.ferry_booking = previous.categories.ferry_booking;
  droppedKeta.categories.visa.advice = '제주 무사증. 무사증 제외국은 별도 확인. 공식 출처: 제주출입국·외국인청';
  const ketaFail = validatePlannerRefreshGuide({
    nextGuide: droppedKeta,
    previousGuide: previous,
    todayIso: '2027-01-01',
    placeSlug: 'jeju',
  });
  assert.equal(ketaFail.ok, false);
  assert.match(ketaFail.errors.join(' '), /K-ETA details missing/);

  const kept = completeGuide('jeju-kept');
  kept.categories.ferry_booking = previous.categories.ferry_booking;
  kept.categories.visa.advice = previous.categories.visa.advice;
  assert.equal(
    validatePlannerRefreshGuide({
      nextGuide: kept,
      previousGuide: previous,
      todayIso: '2027-01-01',
      placeSlug: 'jeju',
    }).ok,
    true,
  );
});

test('places that never had ferry or jeju entry details still pass', () => {
  const previous = completeGuide('bangkok-old');
  previous.categories.visa.advice = '태국 무비자 90일. TDAC 작성.';
  const next = completeGuide('bangkok-new');
  next.categories.visa.advice = '태국 무비자 90일. TDAC는 입국 전 작성.';
  next.categories.ferry_booking = null;
  assert.equal(
    validatePlannerRefreshGuide({
      nextGuide: next,
      previousGuide: previous,
      todayIso: '2027-01-01',
      placeSlug: 'bangkok',
    }).ok,
    true,
  );
});

test('inland domestic place without ferry still passes', () => {
  const previous = completeGuide('hwacheon-old');
  previous.primary_arrival_airports_iata = ['ICN'];
  previous.categories.visa.advice = '국내 장소. 외국인 방문 시 일반 입국 절차.';
  previous.categories.ferry_booking = null;
  const next = completeGuide('hwacheon-new');
  next.primary_arrival_airports_iata = ['ICN'];
  next.categories.visa.advice = '화천은 국내 이동이 중심입니다.';
  assert.equal(
    validatePlannerRefreshGuide({
      nextGuide: next,
      previousGuide: previous,
      todayIso: '2027-01-01',
      placeSlug: 'hwacheon',
    }).ok,
    true,
  );
});

test('overseas prompts keep domestic jeju visa sentence out', () => {
  const overseasKo = buildToolkitPrompts('ko', '방콕', '', 'bangkok', '2027-01-01');
  const overseasEn = buildToolkitPrompts('en', 'Bangkok', '', 'bangkok', '2027-01-01');
  assert.doesNotMatch(overseasKo.systemPrompt, /무사증 제외국/);
  assert.doesNotMatch(overseasKo.systemPrompt, /별도 무사증 제도/);
  assert.doesNotMatch(overseasEn.systemPrompt, /separate visa-waiver scheme/);
  assert.doesNotMatch(overseasEn.systemPrompt, /excluded nationalities/);
});

test('planner prompt dry-run script stays file-only and reuses production assembly', () => {
  const src = readFileSync(new URL('../planner-prompt-dry-run.mjs', import.meta.url), 'utf8');
  assert.match(src, /buildToolkitPrompts/);
  assert.match(src, /GEMINI_WRITE_TRY_ORDER/);
  assert.match(src, /buildCatalogToolkitInvokeBody/);
  assert.match(src, /resolveToolkitDomesticArrivalAirport/);
  assert.match(src, /fetchToolkitCountryEntryInfo/);
  assert.match(src, /thinkingConfigForBodyText/);
  assert.match(src, /dbWrite: false/);
  assert.doesNotMatch(src, /\.insert\(/);
  assert.doesNotMatch(src, /\.upsert\(/);
  assert.doesNotMatch(src, /\.update\(/);
  assert.doesNotMatch(src, /\.delete\(/);
  assert.doesNotMatch(src, /place_toolkit/);
  assert.deepEqual(PLANNER_PROMPT_DRY_RUN_DEFAULT_SLUGS, [
    'jeju',
    'ulleung',
    'hwacheon',
    'busan',
    'sokcho',
    'fukuoka',
    'guam',
    'phu-quoc',
    'santorini',
    'bangkok',
  ]);
});
