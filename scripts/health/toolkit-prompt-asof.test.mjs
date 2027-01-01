import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { toolkitPromptToday } from '../../supabase/functions/_shared/toolkitPromptDate.js';
import { buildToolkitPrompts } from '../../supabase/functions/_shared/toolkitPrompts.js';

const ASOF = '2026-12-27';
const FORCE_KO = /반드시|금지|절대/;
const FORCE_EN = /\b(?:MUST|NEVER|FORBIDDEN)\b/;

const KO_CORE = [
  '당신은 제미나이의 강력한 정보 검색 능력을 활용하는 베테랑 여행 플래너 및 로컬 예약 에이전트입니다.',
  '🚨 **절대 규칙**: 요청 지명("하얼빈")과 무관한 다른 여행지·국가·도착 공항 내용을 넣지 마세요.',
  '**[핵심 분석: 복잡도 평가]**',
  '⚠️ **중요: URL 생성 규칙**',
  '절대로 임의의 관광 웹사이트나 여행사 URL을 생성하지 마세요.',
  '생판 모르는 곳에 도착해 현지인과 대면하는 것은 낯설고 두려운 경험일 수 있습니다.',
  '🚨 **스마트 링크 필수 규칙**',
  '"visa" (object): 비자 규정 요약',
  '항공권 예약시 도착 공항 정보는 여행의 시작점이자 복귀를 위한 최후의 보루로서 여행의 정체성을 보여주는 필수 정보입니다.',
  '**파리 Navigo Semaine**',
  '"safety" (object): 치안 상황 및 여행자 대상 주요 범죄 패턴, 긴급 연락처',
  '그 장소에 가거나 섬·바다를 건너는 배편만 적습니다.',
  '시내 수상버스·유람선은 넣지 않고, 실제로 쓸 수 있는 대안이면 추천 업체와 예약 링크를 적습니다.',
  '필요 없는 곳에는 억지로 넣지 않고, 해당 없으면 null.',
  '⚠️ **입국 허가 비용** - ESTA·ETIAS·NZeTA 등 입국 허가 비용은 공식 출처로 확인된 금액만 적고, 확실하지 않으면 금액 없이 공식 링크만 적어 주세요.',
  '⚠️ **ETIAS** - [@ETIAS@]를 적을 때는 시행 예정(시작일 미정), 지금은 신청할 수 없음, 시행 뒤 비용 EUR 20임을 EU 공식 안내(https://travel-europe.europa.eu/etias_en)에 맞춰 적고 공식 링크를 넣어 주세요.',
  'URL이 있다면 반드시 해당 공식 사이트의 유효한 예약 링크나 정보 링크를 제공하세요.',
  '"하얼빈"에 대한 상세 툴킷 정보를 JSON 형식으로 제공해주세요.',
  '"safety": { "advice": "**치안 및 주의사항**\\n- 소매치기 주의...", "url": null }',
];

const EN_CORE = [
  'You are a veteran travel planner and local booking agent using strong web search.',
  '🚨 **Hard rule**: Do not include other destinations, countries, or arrival airports unrelated to "Harbin".',
  '**[Complexity]**',
  'Set "is_complex": true when there is no nonstop flight from Korea (ICN)',
  'Put airport codes in titles as (IATA), e.g. "Arrive Zurich (ZRH) or Geneva (GVA)".',
  'Official government URLs only; otherwise url null and explain in advice.',
  'only ferries used to reach this place or to cross open sea or to islands — not in-city water buses or sightseeing boats',
  'For travel authorisations (ESTA, ETIAS, NZeTA, etc.), put only fee amounts verified from official sources',
  'applications are not open now, the fee after launch is EUR 20 per EU official guidance',
  'https://travel-europe.europa.eu/etias_en',
  'otherwise null',
  'Wrap searchable names in `[@Name@]` for smart links',
  'Include visa, flight, accommodation, connectivity, transport, apps, map_poi, safety as in the schema.',
  'Write all user-facing strings in **English**.',
  'Provide a detailed toolkit JSON for "Harbin".',
  '"flight": { "advice": "**Booking tips**\\n- Nonstop: …", "url": null }',
];

function addedBlocks(locale, prompts) {
  const { systemPrompt, userPrompt } = prompts;
  if (locale === 'ko') {
    const dateBlock = systemPrompt.slice(
      systemPrompt.indexOf('**[기준 날짜]**'),
      systemPrompt.indexOf('**[핵심 분석: 복잡도 평가]**'),
    );
    const timelineAdd = '목적지에 머무는 동안의 **1·2·3일 코스**는 아래 categories.itinerary에 담아 주시면, 현지 정보 화면의 「1·2·3일 동선」칸에 잘 맞습니다.';
    const visaAdd = '사증면제·여행경보 **등재 문구**는 앱의 외교부 공식 블록에 맡겨 주시면 됩니다. 여기에는 오늘 기준 아직 유효한 **입국 편의·비자 절차·여권/서류·공식 신청 링크(URL)**에 힘을 실어 주시면 읽기 좋습니다.';
    const headingAdd = 'categories 항목 advice의 소제목은 `### 🗺️` 같은 마크다운·이모지 헤딩보다, 아래 예시처럼 `**소제목**` 스타일을 유지하면 화면이 깔끔하게 정리됩니다.';
    const cats = systemPrompt.slice(
      systemPrompt.indexOf('- "money" (object):'),
      systemPrompt.indexOf('URL이 있다면 반드시'),
    );
    const userDate = `오늘은 ${ASOF} (Asia/Seoul)입니다.`;
    const exampleAdds = userPrompt.slice(userPrompt.indexOf('"money":'));
    return [dateBlock, timelineAdd, visaAdd, headingAdd, cats, userDate, exampleAdds].join('\n');
  }

  const dateBlock = systemPrompt.slice(
    systemPrompt.indexOf('**[As-of date]**'),
    systemPrompt.indexOf('**[Complexity]**'),
  );
  const timelineAdd = 'A 1·2·3 day stay plan for time in the destination fits the local-info itinerary slot well when it lives in categories.itinerary below.';
  const visaAdd = 'Visa-waiver and travel-advisory listing text can stay with the app\'s official foreign-ministry block. Visa advice reads more clearly when it puts weight on still-valid entry convenience, visa procedures, passport and documents, and official application links (URLs).';
  const headingAdd = 'Subheads inside category advice stay cleaner on screen when they keep the example `**Heading**` style, rather than markdown or emoji headings such as `### 🗺️`.';
  const cats = systemPrompt.slice(systemPrompt.indexOf('Visa-waiver and travel-advisory'));
  const userDate = `Today is ${ASOF} (Asia/Seoul).`;
  const exampleAdds = userPrompt.slice(userPrompt.indexOf('"money":'));
  return [dateBlock, timelineAdd, visaAdd, headingAdd, cats, userDate, exampleAdds].join('\n');
}

test('toolkitPromptToday uses Asia/Seoul calendar date', () => {
  assert.equal(toolkitPromptToday(new Date('2026-12-26T14:59:59.000Z')), '2026-12-26');
  assert.equal(toolkitPromptToday(new Date('2026-12-26T15:00:00.000Z')), '2026-12-27');
  assert.match(toolkitPromptToday(), /^\d{4}-\d{2}-\d{2}$/);
});

test('KO/EN prompts inject asOf into system and user text', () => {
  for (const locale of ['ko', 'en']) {
    const locationName = locale === 'ko' ? '하얼빈' : 'Harbin';
    const { systemPrompt, userPrompt } = buildToolkitPrompts(locale, locationName, '', 'harbin', ASOF);
    assert.match(systemPrompt, new RegExp(ASOF));
    assert.match(userPrompt, new RegExp(ASOF));
    assert.match(systemPrompt, /Asia\/Seoul/);
    assert.match(userPrompt, /Asia\/Seoul/);
  }
});

test('buildToolkitPrompts defaults asOf to Asia/Seoul today', () => {
  const today = toolkitPromptToday();
  const ko = buildToolkitPrompts('ko', '서울', '', 'seoul');
  const en = buildToolkitPrompts('en', 'Seoul', '', 'seoul');
  assert.match(ko.systemPrompt, new RegExp(today));
  assert.match(ko.userPrompt, new RegExp(today));
  assert.match(en.systemPrompt, new RegExp(today));
  assert.match(en.userPrompt, new RegExp(today));
});

test('KO/EN prompts request money, season, itinerary and role split', () => {
  const ko = buildToolkitPrompts('ko', '하얼빈', '', 'harbin', ASOF);
  const en = buildToolkitPrompts('en', 'Harbin', '', 'harbin', ASOF);

  for (const key of ['money', 'season', 'itinerary']) {
    assert.match(ko.systemPrompt, new RegExp(`"${key}" \\(object\\)`));
    assert.match(ko.userPrompt, new RegExp(`"${key}":`));
    assert.match(en.systemPrompt, new RegExp(`"${key}" \\(object\\)`));
    assert.match(en.userPrompt, new RegExp(`"${key}":`));
  }

  assert.match(ko.systemPrompt, /외교부 공식 블록/);
  assert.match(ko.systemPrompt, /입국 편의·비자 절차·여권\/서류·공식 신청 링크\(URL\)/);
  assert.match(ko.systemPrompt, /categories\.itinerary/);
  assert.match(ko.systemPrompt, /journey_timeline\(인천→도착\)/);

  assert.match(en.systemPrompt, /official foreign-ministry block/);
  assert.match(en.systemPrompt, /still-valid entry convenience, visa procedures, passport and documents, and official application links \(URLs\)/);
  assert.match(en.systemPrompt, /categories\.itinerary/);
  assert.match(en.systemPrompt, /journey_timeline \(Korea to arrival\)/);
});

test('KO/EN prompts keep still-valid deadlines, official URLs, and **heading** style', () => {
  const ko = buildToolkitPrompts('ko', '하얼빈', '', 'harbin', ASOF);
  const en = buildToolkitPrompts('en', 'Harbin', '', 'harbin', ASOF);

  assert.match(ko.systemPrompt, /이미 지난 기한만/);
  assert.match(ko.systemPrompt, /아직 유효한 기한\(예: 2028-12-31 무비자\)/);
  assert.match(ko.systemPrompt, /공식 신청 루트\(URL\)/);
  assert.match(ko.systemPrompt, /「수시로 변동」 같은 표현에 밀려 빠지지 않아/);
  assert.match(ko.systemPrompt, /\*\*소제목\*\*/);
  assert.match(ko.systemPrompt, /### 🗺️/);

  assert.match(en.systemPrompt, /Leaving out only deadlines that have already passed/);
  assert.match(en.systemPrompt, /visa-free stay through 2028-12-31/);
  assert.match(en.systemPrompt, /official application routes \(URLs\)/);
  assert.match(en.systemPrompt, /rules change often/);
  assert.match(en.systemPrompt, /\*\*Heading\*\*/);
  assert.match(en.systemPrompt, /### 🗺️/);
});

test('existing KO/EN core prompt sentences stay intact', () => {
  const ko = buildToolkitPrompts('ko', '하얼빈', '', 'harbin', ASOF);
  const en = buildToolkitPrompts('en', 'Harbin', '', 'harbin', ASOF);
  const koText = `${ko.systemPrompt}\n${ko.userPrompt}`;
  const enText = `${en.systemPrompt}\n${en.userPrompt}`;
  for (const phrase of KO_CORE) {
    assert.equal(koText.includes(phrase), true, phrase);
  }
  for (const phrase of EN_CORE) {
    assert.equal(enText.includes(phrase), true, phrase);
  }
  assert.equal(ko.userPrompt.startsWith('"하얼빈"에 대한 상세 툴킷 정보를 JSON 형식으로 제공해주세요.'), true);
  assert.equal(en.userPrompt.startsWith('Provide a detailed toolkit JSON for "Harbin".'), true);
});

test('newly added prompt lines avoid force-command wording', () => {
  const ko = buildToolkitPrompts('ko', '하얼빈', '', 'harbin', ASOF);
  const en = buildToolkitPrompts('en', 'Harbin', '', 'harbin', ASOF);
  assert.equal(FORCE_KO.test(addedBlocks('ko', ko)), false, addedBlocks('ko', ko));
  assert.equal(FORCE_EN.test(addedBlocks('en', en)), false, addedBlocks('en', en));
});

test('edge wires Seoul asOf into buildToolkitPrompts', () => {
  const src = readFileSync(new URL('../../supabase/functions/update-place-toolkit/index.ts', import.meta.url), 'utf8');
  assert.match(src, /toolkitPromptToday/);
  assert.match(src, /from "\.\.\/_shared\/toolkitPrompts\.js"/);
  assert.match(src, /const asOf = toolkitPromptToday\(\)/);
  assert.match(src, /slugNorm \|\| slug \|\| null,\s*asOf,/);
  assert.doesNotMatch(src, /function buildToolkitPrompts/);
});
