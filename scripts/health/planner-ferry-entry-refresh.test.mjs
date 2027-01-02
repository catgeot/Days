import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  findOfficialEntryConflicts,
  listJejuOfficialExclusionCountryNames,
  validatePlannerRefreshGuide,
} from '../../supabase/functions/_shared/plannerRefreshValidate.js';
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

const GU_ENTRY_45 = { visa_listed: true, visa_status: 'exempt', gnrl_pspt_visa_cn: '45일' };

test('guam allows ESTA 90-day line with 사전 승인 conditional wording', () => {
  const guamNewStyle =
    '괌-CNMI 무비자 45일. [@ESTA@]: 필수는 아니지만 사전 승인($21)을 받아두면 전용 입국 심사 라인을 통해 최대 90일까지 체류 가능하며 수속 시간을 크게 단축할 수 있음.';
  const guide = completeGuide('guam');
  guide.categories.visa.advice = guamNewStyle;
  assert.equal(findOfficialEntryConflicts(guide, GU_ENTRY_45, 'guam').length, 0);
  assert.equal(
    validatePlannerRefreshGuide({
      nextGuide: guide,
      previousGuide: completeGuide(),
      todayIso: '2027-01-01',
      countryEntry: GU_ENTRY_45,
      placeSlug: 'guam',
    }).ok,
    true,
  );
});

const JEJU_EXCLUDED_COUNTRIES =
  '(아프가니스탄, 방글라데시, 카메룬, 쿠바, 이집트, 감비아, 가나, 이란, 이라크, 코소보, 키르기즈, 미얀마, 나이지리아, 네팔, 파키스탄, 팔레스타인, 세네갈, 소말리아, 스리랑카, 수단, 시리아, 우즈베키스탄, 예멘)';

test('jeju refresh rejects thinned excluded-country list', () => {
  const previous = completeGuide('jeju-list-old');
  previous.categories.visa.advice = `제주 무사증. 무사증 제외 국가: 법무부장관이 지정한 23개국${JEJU_EXCLUDED_COUNTRIES} 국민은 비자가 필요해요. K-ETA 대상국은 직항에도 신청.`;
  previous.categories.ferry_booking = { advice: '페리 유지', url: 'https://www.seaferry.co.kr/' };

  const thinned = completeGuide('jeju-list-new');
  thinned.categories.ferry_booking = previous.categories.ferry_booking;
  thinned.categories.visa.advice =
    '제주 무사증. 무사증 제외국(법무부 고시 특정 국가 출신)은 입국 전 사증 필요. K-ETA는 직항 면제.';

  const fail = validatePlannerRefreshGuide({
    nextGuide: thinned,
    previousGuide: previous,
    todayIso: '2027-01-01',
    placeSlug: 'jeju',
  });
  assert.equal(fail.ok, false);
  assert.match(fail.errors.join(' '), /excluded-country list thinned/);
});

test('hwacheon refresh rejects cleared primary_arrival_airports_iata', () => {
  const previous = completeGuide('hwacheon-iata-old');
  previous.primary_arrival_airports_iata = ['ICN'];
  previous.categories.ferry_booking = null;
  const next = completeGuide('hwacheon-iata-new');
  next.primary_arrival_airports_iata = [];
  next.categories.ferry_booking = null;

  const fail = validatePlannerRefreshGuide({
    nextGuide: next,
    previousGuide: previous,
    todayIso: '2027-01-01',
    placeSlug: 'hwacheon',
  });
  assert.equal(fail.ok, false);
  assert.match(fail.errors.join(' '), /primary_arrival_airports_iata missing/);
});

test('ferry_booking preservation runs only when previous had ferry content', () => {
  const previous = completeGuide('bangkok-no-ferry');
  previous.categories.ferry_booking = null;
  previous.categories.visa.advice = '태국 무비자 90일.';
  const next = completeGuide('bangkok-water-bus');
  next.categories.ferry_booking = { advice: '짜오프라야 수상버스', url: 'https://example.com/' };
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

test('santorini refresh rejects wrong ETIAS fee amount', () => {
  const guide = completeGuide('santorini');
  guide.categories.pre_travel = [
    {
      title: '유럽 ETIAS 사전 여행 허가 (도입 시 필수 확인)',
      url: 'https://travel-europe.europa.eu/etias_en',
      cost: '€7 (18세 미만 및 70세 이상 무료)',
    },
  ];
  const fail = validatePlannerRefreshGuide({
    nextGuide: guide,
    previousGuide: completeGuide(),
    todayIso: '2027-01-01',
    placeSlug: 'santorini',
  });
  assert.equal(fail.ok, false);
  assert.match(fail.errors.join(' '), /ETIAS fee €7 != official €20/);
});

test('santorini refresh rejects ETIAS apply-now wording and accepts official-status copy', () => {
  const requiredNow = completeGuide('santorini-bad');
  requiredNow.categories.visa.advice =
    '솅겐 입국 전 [@ETIAS@] 신청이 필수이며 출발 전 온라인 승인을 받아야 합니다.';
  const requiredFail = validatePlannerRefreshGuide({
    nextGuide: requiredNow,
    previousGuide: completeGuide(),
    todayIso: '2027-01-01',
    placeSlug: 'santorini',
  });
  assert.equal(requiredFail.ok, false);
  assert.match(requiredFail.errors.join(' '), /ETIAS described as required or apply-now/);

  const okGuide = completeGuide('santorini-ok');
  okGuide.categories.visa.advice =
    '[@ETIAS@]는 시행 예정(시작일 미정)이며 지금은 신청할 수 없습니다. 시행 후 비용은 EUR 20이며 EU 공식 안내(https://travel-europe.europa.eu/etias_en)를 확인하세요.';
  okGuide.categories.pre_travel = [
    {
      title: '유럽 ETIAS (도입 시 필수 확인)',
      url: 'https://travel-europe.europa.eu/etias_en',
      cost: '현재 미시행 · 시행 후 EUR 20',
    },
  ];
  assert.equal(
    validatePlannerRefreshGuide({
      nextGuide: okGuide,
      previousGuide: completeGuide(),
      todayIso: '2027-01-01',
      placeSlug: 'santorini',
    }).ok,
    true,
  );
});

const JEJU_OFFICIAL_EXCLUSION_LIST =
  '이란, 수단, 시리아, 쿠바, 코소보, 팔레스타인, 아프가니스탄, 이라크, 가나, 나이지리아, 예멘, 이집트, 감비아, 세네갈, 방글라데시, 키르키즈, 파키스탄, 소말리아, 우즈베키스탄, 네팔, 카메룬, 스리랑카, 미얀마';

const JEJU_ROUND2_WRONG_EXCLUSION_LIST =
  '이란, 수단, 시리아, 쿠바, 코소보, 팔레스타인, 아프가니스탄, 이라크, 가나, 나이지리아, 예멘, 이집트, 감비아, 세네갈, 방글라데시, 키르기스스탄, 파키스탄, 소말리아, 우즈베키스탄, 카메룬, 미얀마, 마케도니아, 중앙아프리카공화국';

test('santorini refresh rejects wrong ETIAS fee in the sentence after ETIAS', () => {
  const guide = completeGuide('santorini-next-sentence');
  guide.categories.visa.advice =
    '[@ETIAS@]는 시행 예정이며 지금은 신청할 수 없습니다. 향후 제도 도입 시 수수료는 €7입니다.';
  const fail = validatePlannerRefreshGuide({
    nextGuide: guide,
    previousGuide: completeGuide(),
    todayIso: '2027-01-01',
    placeSlug: 'santorini',
  });
  assert.equal(fail.ok, false);
  assert.match(fail.errors.join(' '), /ETIAS fee €7 != official €20/);
});

test('santorini refresh accepts official ETIAS fee beside unrelated euro bus fares', () => {
  const guide = completeGuide('santorini-round2');
  guide.categories.transport.advice = '로컬 버스 요금 약 €2.00~€2.50.';
  guide.categories.visa.advice =
    '[@ETIAS@]는 도입 예정이며 현재(2027년 1월 기준)는 사전 신청을 받지 않습니다. 시행 후 공식 수수료는 EUR 20입니다.';
  guide.categories.pre_travel = [
    {
      title: '유럽 ETIAS (도입 시 필수 확인)',
      url: 'https://travel-europe.europa.eu/etias_en',
      cost: 'EUR 20 (시행 전 현재는 신청 불가/비용 없음)',
    },
  ];
  assert.equal(
    validatePlannerRefreshGuide({
      nextGuide: guide,
      previousGuide: completeGuide(),
      todayIso: '2027-01-01',
      placeSlug: 'santorini',
    }).ok,
    true,
  );
});

test('jeju refresh rejects excluded-country set that drops or adds official names', () => {
  const previous = completeGuide('jeju-official-old');
  previous.categories.ferry_booking = { advice: '페리 유지', url: 'https://www.seaferry.co.kr/' };
  previous.categories.visa.advice = `제주 무사증. 무사증 제외 국가: 법무부장관이 지정한 23개국(${JEJU_OFFICIAL_EXCLUSION_LIST}) 국민은 비자가 필요해요. K-ETA 대상국은 제주 직항에도 K-ETA가 필요해요.`;

  const swapped = completeGuide('jeju-official-new');
  swapped.categories.ferry_booking = previous.categories.ferry_booking;
  swapped.categories.visa.advice = `제주 무사증. 무사증 제외 대상 국가(23개국): ${JEJU_ROUND2_WRONG_EXCLUSION_LIST}. K-ETA 대상국은 제주 직항에도 K-ETA가 필요해요.`;
  const swappedFail = validatePlannerRefreshGuide({
    nextGuide: swapped,
    previousGuide: previous,
    todayIso: '2027-01-01',
    placeSlug: 'jeju',
  });
  assert.equal(swappedFail.ok, false);
  assert.match(swappedFail.errors.join(' '), /excluded-country list != official 23-country set/);

  const official = completeGuide('jeju-official-kept');
  official.categories.ferry_booking = previous.categories.ferry_booking;
  official.categories.visa.advice = previous.categories.visa.advice;
  assert.equal(
    validatePlannerRefreshGuide({
      nextGuide: official,
      previousGuide: previous,
      todayIso: '2027-01-01',
      placeSlug: 'jeju',
    }).ok,
    true,
  );
});

test('jeju refresh rejects blanket K-ETA exemption and transit-only K-ETA claims', () => {
  const previous = completeGuide('jeju-keta-old');
  previous.categories.ferry_booking = { advice: '페리 유지', url: 'https://www.seaferry.co.kr/' };
  previous.categories.visa.advice =
    '제주 무사증. 무사증 제외국은 별도 확인. K-ETA 대상국은 제주 직항에도 K-ETA가 필요해요.';

  const blanket = completeGuide('jeju-keta-blanket');
  blanket.categories.ferry_booking = previous.categories.ferry_booking;
  blanket.categories.visa.advice =
    '제주 무사증. 무사증 제외국은 별도 확인. 제주 직항 입국 시 일반 무사증 외국인은 K-ETA가 면제.';
  const blanketFail = validatePlannerRefreshGuide({
    nextGuide: blanket,
    previousGuide: previous,
    todayIso: '2027-01-01',
    placeSlug: 'jeju',
  });
  assert.equal(blanketFail.ok, false);
  assert.match(blanketFail.errors.join(' '), /K-ETA wording contradicts official Jeju direct-arrival rule/);

  const transitOnly = completeGuide('jeju-keta-transit');
  transitOnly.categories.ferry_booking = previous.categories.ferry_booking;
  transitOnly.categories.visa.advice =
    '제주 무사증. 무사증 제외국은 별도 확인. 인천/김포 등 타 공항을 경유해 입국하는 경우 일반 사증 또는 K-ETA 사전 허가가 필요.';
  const transitFail = validatePlannerRefreshGuide({
    nextGuide: transitOnly,
    previousGuide: previous,
    todayIso: '2027-01-01',
    placeSlug: 'jeju',
  });
  assert.equal(transitFail.ok, false);
  assert.match(transitFail.errors.join(' '), /K-ETA wording contradicts official Jeju direct-arrival rule/);

  const accurate = completeGuide('jeju-keta-ok');
  accurate.categories.ferry_booking = previous.categories.ferry_booking;
  accurate.categories.visa.advice =
    '제주 무사증. 무사증 제외국은 별도 확인. K-ETA 대상국은 제주 직항에도 K-ETA가 필요하고, 한시 면제 대상이면 비자·K-ETA 없이 들어올 수 있어요.';
  assert.equal(
    validatePlannerRefreshGuide({
      nextGuide: accurate,
      previousGuide: previous,
      todayIso: '2027-01-01',
      placeSlug: 'jeju',
    }).ok,
    true,
  );
});

test('jeju refresh rejects K-ETA target nationals claimed exempt on Jeju direct arrival', () => {
  const previous = completeGuide('jeju-keta-target-old');
  previous.categories.ferry_booking = { advice: '페리 유지', url: 'https://www.seaferry.co.kr/' };
  previous.categories.visa.advice =
    '제주 무사증. 무사증 제외국은 별도 확인. K-ETA 대상국은 제주 직항에도 K-ETA가 필요해요.';

  const missed = completeGuide('jeju-keta-target-miss');
  missed.categories.ferry_booking = previous.categories.ferry_booking;
  missed.categories.visa.advice =
    '제주 무사증. 무사증 제외국은 별도 확인. K-ETA 대상 국가 국민이 제주 직항으로 입국하는 경우 K-ETA 적용이 면제되나, 인천/김포 경유 환승 입국 시에는 K-ETA 사전 승인 필수.';
  const fail = validatePlannerRefreshGuide({
    nextGuide: missed,
    previousGuide: previous,
    todayIso: '2027-01-01',
    placeSlug: 'jeju',
  });
  assert.equal(fail.ok, false);
  assert.match(fail.errors.join(' '), /K-ETA wording contradicts official Jeju direct-arrival rule/);
});

test('ferry_booking refresh rejects host changes such as haewoon to haewon typo', () => {
  const previous = completeGuide('ulleung-old');
  previous.categories.ferry_booking = {
    advice: '공식 통합 예매 사이트 가보고싶은섬',
    url: 'https://island.haewoon.co.kr/',
  };
  const next = completeGuide('ulleung-new');
  next.categories.ferry_booking = {
    advice: '공식 통합 예매 사이트 가보고싶은섬',
    url: 'https://island.haewon.co.kr/',
  };
  const fail = validatePlannerRefreshGuide({
    nextGuide: next,
    previousGuide: previous,
    todayIso: '2027-01-01',
    placeSlug: 'ulleung',
  });
  assert.equal(fail.ok, false);
  assert.match(fail.errors.join(' '), /ferry_booking url host changed/);

  const kept = completeGuide('ulleung-kept');
  kept.categories.ferry_booking = previous.categories.ferry_booking;
  assert.equal(
    validatePlannerRefreshGuide({
      nextGuide: kept,
      previousGuide: previous,
      todayIso: '2027-01-01',
      placeSlug: 'ulleung',
    }).ok,
    true,
  );
});

test('toolkit prompts clarify jeju visa, ferry scope, and travel-authorisation fees', () => {
  const domesticKo = buildToolkitPrompts('ko', '제주', '', 'jeju', '2027-01-01', null, {
    officialKo: '제주국제공항',
    iata: 'CJU',
  });
  const domesticEn = buildToolkitPrompts('en', 'Jeju', '', 'jeju', '2027-01-01', null, {
    officialKo: '제주국제공항',
    iata: 'CJU',
  });
  const overseasKo = buildToolkitPrompts('ko', '방콕', '', 'bangkok', '2027-01-01');
  const overseasEn = buildToolkitPrompts('en', 'Bangkok', '', 'bangkok', '2027-01-01');

  assert.match(domesticKo.systemPrompt, /제외국은 국가 이름을 모두 적고/);
  assert.match(domesticKo.systemPrompt, /다른 공항 경유 시 적용되지 않음/);
  assert.match(
    domesticKo.systemPrompt,
    /K-ETA 설명 첫 문장은 아래 순서로 적어 주시면 좋아요: 「K-ETA 대상국 국민은 제주 직항이어도 K-ETA가 필요해요\(2027-12-31까지 한시 면제 국가 제외\)\. 제주 무사증만 해당하는 국가 국민은 K-ETA가 필요 없어요\.」/,
  );
  assert.match(domesticKo.systemPrompt, /기존 도착 공항\(예: ICN\)은 primary_arrival_airports_iata에서 비우지 않고 그대로 두시면 정확해요/);
  const jejuKoNames = listJejuOfficialExclusionCountryNames('ko');
  const jejuEnNames = listJejuOfficialExclusionCountryNames('en');
  assert.equal(jejuKoNames.length, 23);
  assert.equal(jejuEnNames.length, 23);
  assert.match(domesticKo.systemPrompt, /이 23개국 이름을 그대로 모두 적으시면 정확해요/);
  assert.match(
    domesticEn.systemPrompt,
    /Using these names for all 23 Jeju visa-waiver excluded countries keeps the list accurate/,
  );
  for (const name of jejuKoNames) {
    assert.equal(domesticKo.systemPrompt.includes(name), true, name);
  }
  for (const name of jejuEnNames) {
    assert.equal(domesticEn.systemPrompt.includes(name), true, name);
  }
  assert.match(domesticEn.systemPrompt, /List every excluded country by name/);
  assert.match(domesticEn.systemPrompt, /not via other domestic airports/);
  assert.match(
    domesticEn.systemPrompt,
    /It helps to write the first K-ETA sentences in this order: "K-ETA-eligible nationals still need K-ETA even on nonstop Jeju arrival \(except nationalities temporarily exempt through 2027-12-31\)\. Nationals who only use the Jeju visa waiver do not need K-ETA\."/,
  );
  assert.match(
    domesticEn.systemPrompt,
    /Keeping existing arrival airports \(for example ICN\) in primary_arrival_airports_iata without emptying that array reads more accurately/,
  );

  assert.match(overseasKo.systemPrompt, /시내 수상버스·유람선은 빼 두시고/);
  assert.match(overseasEn.systemPrompt, /not in-city water buses or sightseeing boats/);

  assert.match(overseasKo.systemPrompt, /ESTA·ETIAS·NZeTA 등 입국 허가 비용은 공식 출처로 확인된 금액만/);
  assert.match(overseasKo.systemPrompt, /ESTA는 비자가 아니라 전자여행허가/);
  assert.match(overseasEn.systemPrompt, /verified official fee amounts read best/);
  assert.match(overseasEn.systemPrompt, /ESTA is an electronic travel authorization, not a visa/);
  assert.match(overseasKo.systemPrompt, /시행 예정\(시작일 미정\), 지금은 신청할 수 없음, 시행 뒤 비용 EUR 20/);
  assert.match(overseasKo.systemPrompt, /travel-europe\.europa\.eu\/etias_en/);
  assert.match(
    overseasEn.systemPrompt,
    /applications are not open now, the fee after launch is EUR 20 per EU official guidance/,
  );
});

test('guam refresh rejects ESTA called a visa and accepts electronic-authorisation wording', () => {
  const calledVisa = completeGuide('guam-esta-visa');
  calledVisa.categories.visa.advice = '괌-CNMI 무비자 45일. 미국 ESTA 전자여행허가.';
  calledVisa.categories.pre_travel = [
    { title: '미국 ESTA 비자 신청', url: 'https://esta.cbp.dhs.gov/', cost: '$21' },
  ];
  const fail = validatePlannerRefreshGuide({
    nextGuide: calledVisa,
    previousGuide: completeGuide(),
    todayIso: '2027-01-01',
    countryEntry: GU_ENTRY_45,
    placeSlug: 'guam',
  });
  assert.equal(fail.ok, false);
  assert.match(fail.errors.join(' '), /ESTA described as a visa/);

  const englishVisa = completeGuide('guam-esta-visa-en');
  englishVisa.categories.visa.advice = 'Guam-CNMI visa-free 45 days. Apply for an ESTA visa before travel.';
  const englishFail = validatePlannerRefreshGuide({
    nextGuide: englishVisa,
    previousGuide: completeGuide(),
    todayIso: '2027-01-01',
    countryEntry: GU_ENTRY_45,
    placeSlug: 'guam',
  });
  assert.equal(englishFail.ok, false);
  assert.match(englishFail.errors.join(' '), /ESTA described as a visa/);

  const okGuide = completeGuide('guam-esta-ok');
  okGuide.categories.visa.advice =
    '괌-CNMI 무비자 45일. [@ESTA@]: 필수는 아니지만 사전 승인($21)을 받아두면 전용 입국 심사 라인을 통해 최대 90일까지 체류 가능.';
  okGuide.categories.pre_travel = [
    { title: '미국 전자여행허가제(ESTA) 신청 (선택 권장)', url: 'https://esta.cbp.dhs.gov/', cost: '$21' },
  ];
  assert.equal(
    validatePlannerRefreshGuide({
      nextGuide: okGuide,
      previousGuide: completeGuide(),
      todayIso: '2027-01-01',
      countryEntry: GU_ENTRY_45,
      placeSlug: 'guam',
    }).ok,
    true,
  );
});

test('phu quoc prompts keep Korean 45-day and island 30-day visa-free guidance', () => {
  const ko = buildToolkitPrompts('ko', '푸꾸옥', '', 'phu-quoc', '2027-01-01');
  const en = buildToolkitPrompts('en', 'Phu Quoc', '', 'phu-quoc', '2027-01-01');
  const bangkok = buildToolkitPrompts('ko', '방콕', '', 'bangkok', '2027-01-01');
  assert.match(ko.systemPrompt, /한국인 45일 무비자와 함께 푸꾸옥 섬 직항 입국 30일 무비자\(전 국적\)도 적어 주시면 읽기 좋습니다/);
  assert.match(
    en.systemPrompt,
    /It helps to include both the Korean 45-day visa-free stay and the Phu Quoc island 30-day visa-free entry on nonstop arrival \(all nationalities\)/,
  );
  assert.doesNotMatch(bangkok.systemPrompt, /푸꾸옥 섬 직항 입국 30일 무비자/);
});

const JEJU_PROD_KETA_FIXTURE = JSON.parse(
  readFileSync(new URL('./fixtures/jeju-prod-keta-paragraph.json', import.meta.url), 'utf8'),
);

test('jeju refresh accepts current production K-ETA paragraph with next-sentence temporary exemption', () => {
  const previous = completeGuide('jeju-prod-old');
  previous.categories.ferry_booking = JEJU_PROD_KETA_FIXTURE.ferry_booking;
  previous.categories.visa.advice = JEJU_PROD_KETA_FIXTURE.visa_advice;
  const next = completeGuide('jeju-prod-new');
  next.categories.ferry_booking = JEJU_PROD_KETA_FIXTURE.ferry_booking;
  next.categories.visa.advice = JEJU_PROD_KETA_FIXTURE.visa_advice;
  assert.equal(
    validatePlannerRefreshGuide({
      nextGuide: next,
      previousGuide: previous,
      todayIso: '2027-01-01',
      placeSlug: 'jeju',
    }).ok,
    true,
  );
  assert.equal(
    validatePlannerRefreshGuide({
      nextGuide: JEJU_PROD_KETA_FIXTURE.essential_guide,
      previousGuide: JEJU_PROD_KETA_FIXTURE.essential_guide,
      todayIso: '2027-01-01',
      placeSlug: 'jeju',
    }).ok,
    true,
  );
});

test('jeju refresh rejects vague direct visa-waiver K-ETA not-a-target wording', () => {
  const previous = completeGuide('jeju-keta-vague-old');
  previous.categories.ferry_booking = { advice: '페리 유지', url: 'https://www.seaferry.co.kr/' };
  previous.categories.visa.advice =
    '제주 무사증. 무사증 제외국은 별도 확인. K-ETA 대상국은 제주 직항에도 K-ETA가 필요해요.';

  const vague = completeGuide('jeju-keta-vague');
  vague.categories.ferry_booking = previous.categories.ferry_booking;
  vague.categories.visa.advice =
    '제주 무사증. 무사증 제외국은 별도 확인. 제주 직항 무사증 입국자는 원칙적으로 K-ETA 대상이 아님. 다만 기존 무비자 협정국 대상 K-ETA 적용 대상국 국민은 정책에 따르며 공식 안내를 확인하세요.';
  const fail = validatePlannerRefreshGuide({
    nextGuide: vague,
    previousGuide: previous,
    todayIso: '2027-01-01',
    placeSlug: 'jeju',
  });
  assert.equal(fail.ok, false);
  assert.match(fail.errors.join(' '), /K-ETA wording contradicts official Jeju direct-arrival rule/);
});

test('ulleung refresh rejects dokdo landing report described as required via Ulleung transit', () => {
  const previous = completeGuide('ulleung-dokdo-old');
  previous.categories.ferry_booking = {
    advice: '포항·강릉·묵호·후포 배편',
    url: 'https://island.haewoon.co.kr/',
  };
  const bad = completeGuide('ulleung-dokdo-bad');
  bad.categories.ferry_booking = previous.categories.ferry_booking;
  bad.categories.pre_travel = [
    { title: '독도 방문 입도신고 (울릉도 경유 시 필수)', url: null, cost: '무료' },
  ];
  const fail = validatePlannerRefreshGuide({
    nextGuide: bad,
    previousGuide: previous,
    todayIso: '2027-01-01',
    placeSlug: 'ulleung',
  });
  assert.equal(fail.ok, false);
  assert.match(fail.errors.join(' '), /dokdo landing report described as required when transiting Ulleung/);

  const okGuide = completeGuide('ulleung-dokdo-ok');
  okGuide.categories.ferry_booking = previous.categories.ferry_booking;
  okGuide.categories.pre_travel = [
    { title: '독도 입도 신고 (독도 접안·상륙 때만 해당)', url: null, cost: '무료' },
  ];
  assert.equal(
    validatePlannerRefreshGuide({
      nextGuide: okGuide,
      previousGuide: previous,
      todayIso: '2027-01-01',
      placeSlug: 'ulleung',
    }).ok,
    true,
  );
});

test('ulleung prompts keep departure-port ferries, foreign visitors, and Dokdo landing scope', () => {
  const ko = buildToolkitPrompts('ko', '울릉', '', 'ulleung', '2027-01-01');
  const en = buildToolkitPrompts('en', 'Ulleung', '', 'ulleung', '2027-01-01');
  const bangkok = buildToolkitPrompts('ko', '방콕', '', 'bangkok', '2027-01-01');
  assert.match(ko.systemPrompt, /출발 항구별 배편\(포항·강릉·묵호·후포 등 운항 중인 항구\)과 외국인 방문객 안내를 적어 주시면 읽기 좋습니다/);
  assert.match(ko.systemPrompt, /독도 입도 신고는 독도 접안·상륙 때만 해당한다고 구분해 적어 주시면 좋아요/);
  assert.match(
    en.systemPrompt,
    /It reads well when ferry routes are listed by operating departure port \(Pohang, Gangneung, Mukho, Hupo, and other ports still running\) and guidance for foreign visitors is included/,
  );
  assert.match(en.systemPrompt, /Dokdo landing reports read more clearly when scoped to docking or landing on Dokdo only/);
  assert.doesNotMatch(bangkok.systemPrompt, /출발 항구별 배편/);
  assert.doesNotMatch(bangkok.systemPrompt, /독도 입도 신고는 독도 접안·상륙 때만 해당/);
});

test('ulleung prompts require the official island.haewoon.co.kr booking link', () => {
  const ko = buildToolkitPrompts('ko', '울릉', '', 'ulleung', '2027-01-01');
  const en = buildToolkitPrompts('en', 'Ulleung', '', 'ulleung', '2027-01-01');
  const busan = buildToolkitPrompts('ko', '부산', '', 'busan', '2027-01-01', null, {
    officialKo: '김해국제공항',
    iata: 'PUS',
  });
  assert.match(ko.systemPrompt, /예매 링크는 https:\/\/island\.haewoon\.co\.kr\/ 주소를 그대로 쓰시면 정확해요/);
  assert.match(en.systemPrompt, /Using https:\/\/island\.haewoon\.co\.kr\/ as the ferry booking link keeps the URL accurate/);
  assert.doesNotMatch(busan.systemPrompt, /island\.haewoon\.co\.kr/);
});

test('domestic new-row ferry_booking rejects haewon typo and accepts haewoon host', () => {
  const typo = completeGuide('ulleung-new-typo');
  typo.categories.ferry_booking = {
    advice: '공식 통합 예매 사이트 가보고싶은섬',
    url: 'https://island.haewon.co.kr/',
  };
  const typoFail = validatePlannerRefreshGuide({
    nextGuide: typo,
    previousGuide: null,
    todayIso: '2027-01-01',
    placeSlug: 'ulleung',
    countryIso2: 'KR',
  });
  assert.equal(typoFail.ok, false);
  assert.match(typoFail.errors.join(' '), /ferry_booking url host not in official booking allowlist/);

  const official = completeGuide('ulleung-new-official');
  official.categories.ferry_booking = {
    advice: '공식 통합 예매 사이트 가보고싶은섬',
    url: 'https://island.haewoon.co.kr/',
  };
  assert.equal(
    validatePlannerRefreshGuide({
      nextGuide: official,
      previousGuide: null,
      todayIso: '2027-01-01',
      placeSlug: 'ulleung',
      countryIso2: 'KR',
    }).ok,
    true,
  );
});

test('jeju prompts keep K-ETA order sentences and busan prompts leave them out', () => {
  const jejuKo = buildToolkitPrompts('ko', '제주', '', 'jeju', '2027-01-01', null, {
    officialKo: '제주국제공항',
    iata: 'CJU',
  });
  const jejuEn = buildToolkitPrompts('en', 'Jeju', '', 'jeju', '2027-01-01', null, {
    officialKo: '제주국제공항',
    iata: 'CJU',
  });
  const busanKo = buildToolkitPrompts('ko', '부산', '', 'busan', '2027-01-01', null, {
    officialKo: '김해국제공항',
    iata: 'PUS',
  });
  const busanEn = buildToolkitPrompts('en', 'Busan', '', 'busan', '2027-01-01', null, {
    officialKo: '김해국제공항',
    iata: 'PUS',
  });
  assert.match(
    jejuKo.systemPrompt,
    /K-ETA 설명 첫 문장은 아래 순서로 적어 주시면 좋아요: 「K-ETA 대상국 국민은 제주 직항이어도 K-ETA가 필요해요\(2027-12-31까지 한시 면제 국가 제외\)\. 제주 무사증만 해당하는 국가 국민은 K-ETA가 필요 없어요\.」/,
  );
  assert.match(
    jejuEn.systemPrompt,
    /It helps to write the first K-ETA sentences in this order: "K-ETA-eligible nationals still need K-ETA even on nonstop Jeju arrival \(except nationalities temporarily exempt through 2027-12-31\)\. Nationals who only use the Jeju visa waiver do not need K-ETA\."/,
  );
  assert.doesNotMatch(busanKo.systemPrompt, /제주 직항/);
  assert.doesNotMatch(busanKo.systemPrompt, /제주 무사증/);
  assert.doesNotMatch(busanEn.systemPrompt, /nonstop Jeju arrival/);
  assert.doesNotMatch(busanEn.systemPrompt, /Jeju visa waiver/);
});

test('non-jeju domestic refresh rejects Jeju direct-arrival or visa-waiver wording', () => {
  const leaked = completeGuide('busan-jeju-leak');
  leaked.primary_arrival_airports_iata = ['PUS'];
  leaked.categories.visa.advice =
    '부산 입국 안내. K-ETA 대상국 국민은 제주 직항이어도 K-ETA가 필요해요. 제주 무사증만 해당하는 국가 국민은 K-ETA가 필요 없어요.';
  const fail = validatePlannerRefreshGuide({
    nextGuide: leaked,
    previousGuide: completeGuide('busan-old'),
    todayIso: '2027-01-01',
    placeSlug: 'busan',
    countryIso2: 'KR',
  });
  assert.equal(fail.ok, false);
  assert.match(fail.errors.join(' '), /Jeju direct-arrival or visa-waiver wording/);

  const okGuide = completeGuide('busan-ok');
  okGuide.primary_arrival_airports_iata = ['PUS'];
  okGuide.categories.visa.advice = '부산은 국내 이동이 중심입니다. 외국인 방문 시 일반 입국 절차.';
  assert.equal(
    validatePlannerRefreshGuide({
      nextGuide: okGuide,
      previousGuide: completeGuide('busan-old'),
      todayIso: '2027-01-01',
      placeSlug: 'busan',
      countryIso2: 'KR',
    }).ok,
    true,
  );
});

test('ferry_booking prompts keep scheduled reservation ferries and exclude gaetbae', () => {
  const ko = buildToolkitPrompts('ko', '속초', '', 'sokcho', '2027-01-01', null, {
    officialKo: '양양국제공항',
    iata: 'YNY',
  });
  const en = buildToolkitPrompts('en', 'Sokcho', '', 'sokcho', '2027-01-01', null, {
    officialKo: '양양국제공항',
    iata: 'YNY',
  });
  assert.match(ko.systemPrompt, /예약이 필요한 정기 여객선·카페리만 담으시면 읽기 좋습니다/);
  assert.match(ko.systemPrompt, /예약 없이 타는 도선·갯배·유람선은 넣지 않으셔도 됩니다/);
  assert.match(en.systemPrompt, /scheduled passenger ferries and car ferries that require a reservation fit this slot well/);
  assert.match(en.systemPrompt, /Leaving out cable ferries, 갯배, and other boats boarded without a reservation helps/);
});

test('sokcho gaetbae ferry_booking is rejected', () => {
  const gaetbae = completeGuide('sokcho-gaetbae');
  gaetbae.primary_arrival_airports_iata = ['YNY'];
  gaetbae.categories.ferry_booking = {
    advice: '속초 아바이마을 갯배는 예약 없이 탈 수 있습니다.',
    url: null,
  };
  const fail = validatePlannerRefreshGuide({
    nextGuide: gaetbae,
    previousGuide: completeGuide('sokcho-old'),
    todayIso: '2027-01-01',
    placeSlug: 'sokcho',
    countryIso2: 'KR',
  });
  assert.equal(fail.ok, false);
  assert.match(fail.errors.join(' '), /ferry_booking describes 갯배 or boarding without reservation/);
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
  assert.match(src, /generatePlannerToolkitGemini/);
  assert.match(src, /--search/);
  assert.match(src, /--repeat/);
  assert.match(src, /applyPlannerGroundingCheck/);
  assert.match(src, /groundingCheck/);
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
