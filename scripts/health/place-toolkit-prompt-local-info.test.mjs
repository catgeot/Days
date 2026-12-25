import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { toolkitPromptToday } from '../../supabase/functions/_shared/toolkitPromptDate.js';
import { buildToolkitPrompts } from '../../supabase/functions/_shared/toolkitPrompts.js';
import {
  mapEssentialGuideToLocalInfoCard,
} from '../../src/data/placeVerifiedFacts/plannerLocalInfo.js';
import { verifiedFactSlots } from '../../src/data/placeVerifiedFacts/localInfoLayout.js';
import {
  ETIAS_STATUS_TEXT_EN,
  ETIAS_STATUS_TEXT_KO,
} from '../../src/components/PlaceCard/tabs/planner/etiasNotice.js';

function slotValue(card, id) {
  return card.slots.find((slot) => slot.id === id)?.value || '';
}

test('toolkitPromptToday uses the Asia/Seoul calendar date', () => {
  assert.equal(toolkitPromptToday(new Date('2026-12-24T14:59:59.000Z')), '2026-12-24');
  assert.equal(toolkitPromptToday(new Date('2026-12-24T15:00:00.000Z')), '2026-12-25');
  assert.match(toolkitPromptToday(), /^\d{4}-\d{2}-\d{2}$/);
});

test('Korean and English toolkit prompts inject the as-of date and deadline rules', () => {
  const today = '2026-12-25';
  const ko = buildToolkitPrompts('ko', '하얼빈', ' (위도 45.8, 경도 126.5, 중국)', 'harbin', today);
  const en = buildToolkitPrompts('en', 'Harbin', ' (lat 45.8, lng 126.5, China)', 'harbin', today);

  for (const prompt of [ko.systemPrompt, ko.userPrompt, en.systemPrompt, en.userPrompt]) {
    assert.match(prompt, /2026-12-25/);
    assert.match(prompt, /Asia\/Seoul/);
  }

  assert.match(ko.systemPrompt, /이 날짜 기준/);
  assert.match(ko.systemPrompt, /출발 전 공식 출처\(대사관·외교부\) 확인 권장/);
  assert.match(ko.systemPrompt, /확실하지 않은 기한·일수는 쓰지 마세요/);
  assert.match(ko.systemPrompt, /이미 지난 날짜를 «~까지»로 쓰지 마세요/);
  assert.match(ko.systemPrompt, /"money"/);
  assert.match(ko.systemPrompt, /"season"/);
  assert.match(ko.systemPrompt, /"itinerary"/);
  assert.match(ko.userPrompt, /"money"/);
  assert.match(ko.userPrompt, /"season"/);
  assert.match(ko.userPrompt, /"itinerary"/);

  assert.match(en.systemPrompt, /as of this date/);
  assert.match(en.systemPrompt, /Confirm with official sources \(embassy or foreign ministry\) before departure/);
  assert.match(en.systemPrompt, /Do not invent uncertain deadlines or stay lengths/);
  assert.match(en.systemPrompt, /Do not write a date that is already past as "until …"/);
  assert.match(en.systemPrompt, /"money"/);
  assert.match(en.systemPrompt, /"season"/);
  assert.match(en.systemPrompt, /"itinerary"/);

  const edge = readFileSync(new URL('../../supabase/functions/update-place-toolkit/index.ts', import.meta.url), 'utf8');
  assert.match(edge, /toolkitPromptToday\(\)/);
  assert.match(edge, /buildToolkitPrompts\(/);
  assert.doesNotMatch(edge, /function buildToolkitPrompts/);
});

test('money, season, and day-plan keys fill the matching local-info slots', () => {
  const aliases = [
    [{ money: { advice: '루피아 현금' } }, 'money-safety', /루피아 현금/],
    [{ money_safety: { advice: '카드보다 현금' } }, 'money-safety', /카드보다 현금/],
    [{ currency: { advice: 'CNY 사용' } }, 'money-safety', /CNY 사용/],
    [{ budget: { advice: '하루 15만 원' } }, 'money-safety', /하루 15만 원/],
    [{ season: { advice: '겨울 빙등제' } }, 'season', /겨울 빙등제/],
    [{ weather: { advice: '영하 20도' } }, 'season', /영하 20도/],
    [{ best_time: { advice: '12~2월' } }, 'season', /12~2월/],
    [{ best_season: { advice: '빙설제 시즌' } }, 'season', /빙설제 시즌/],
    [{ itinerary: { advice: '1일 중앙대가' } }, 'itinerary', /1일 중앙대가/],
    [{ day_plan: { advice: '2일 태양도' } }, 'itinerary', /2일 태양도/],
    [{ days: { advice: '3일 빙설대세계' } }, 'itinerary', /3일 빙설대세계/],
  ];

  for (const [categories, slotId, pattern] of aliases) {
    const card = mapEssentialGuideToLocalInfoCard(
      { slug: 'harbin', name: '하얼빈' },
      {
        journey_timeline: [{ step: 1, title: '하얼빈 공항 도착', duration: '1시간' }],
        categories: {
          visa: { advice: '입국 안내' },
          ...categories,
        },
      },
    );
    assert.match(slotValue(card, slotId), pattern);
  }
});

test('missing day-plan keys leave itinerary empty instead of copying journey_timeline', () => {
  const card = mapEssentialGuideToLocalInfoCard(
    { slug: 'harbin', name: '하얼빈' },
    {
      journey_timeline: [
        { step: 1, title: '인천국제공항(ICN) 출발 ✈️', duration: '약 2시간 30분~3시간' },
        { step: 2, title: '하얼빈 타이핑 국제공항 (HRB) 도착 및 입국 심사 🛬', duration: '약 1시간' },
      ],
      categories: {
        visa: { advice: '중국 입국 비자 요약' },
        airport_transfer: { advice: '공항버스' },
        accommodation: { advice: '중앙대가' },
        safety: { advice: '치안' },
      },
    },
  );
  assert.equal(slotValue(card, 'itinerary'), '');
  assert.equal(verifiedFactSlots(card).some((slot) => slot.id === 'itinerary'), false);
  assert.doesNotMatch(
    verifiedFactSlots(card).map((slot) => slot.value).join('\n'),
    /인천국제공항\(ICN\) 출발|타이핑 국제공항/,
  );
  assert.match(slotValue(card, 'entry'), /중국 입국 비자 요약/);
});

test('local-info entry rewrites stale ETIAS claims with the planner notice', () => {
  const stale = '비자 요약\n- ETIAS는 2025년 중반 도입 예정입니다.\n- 여권 6개월';
  const ko = mapEssentialGuideToLocalInfoCard(
    { slug: 'paris', name: '파리' },
    { categories: { visa: { advice: stale } } },
    { locale: 'ko' },
  );
  const en = mapEssentialGuideToLocalInfoCard(
    { slug: 'paris', name: 'Paris' },
    { categories: { visa: { advice: stale } } },
    { locale: 'en' },
  );
  assert.match(slotValue(ko, 'entry'), new RegExp(ETIAS_STATUS_TEXT_KO.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.doesNotMatch(slotValue(ko, 'entry'), /2025년 중반/);
  assert.match(slotValue(ko, 'entry'), /여권 6개월/);
  assert.match(slotValue(en, 'entry'), new RegExp(ETIAS_STATUS_TEXT_EN.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.doesNotMatch(slotValue(en, 'entry'), /2025년 중반/);
});

test('planner cards still read named category keys and ignore extra money season itinerary keys', () => {
  const planner = readFileSync(new URL('../../src/components/PlaceCard/tabs/PlannerTab.jsx', import.meta.url), 'utf8');
  const card = readFileSync(new URL('../../src/components/PlaceCard/tabs/planner/components/ToolkitCard.jsx', import.meta.url), 'utf8');
  assert.match(planner, /guideData\?\.categories\?\.visa/);
  assert.match(planner, /guideData\?\.categories\?\.flight/);
  assert.match(planner, /guideData\?\.categories\?\.safety/);
  assert.doesNotMatch(planner, /Object\.(keys|entries|values)\(guideData\?\.categories/);
  assert.match(card, /replaceEtiasClaims/);
  assert.match(card, /type === 'visa'/);
});
