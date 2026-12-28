import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import {
  APPLY_ENV_FLAG,
  APPLY_ENV_VALUE,
  CAPE_VERDE_VISA_ADVICE,
  ESTA_CURRENT_FEE,
  ETIAS_STATUS_LINE,
  LHASA_TTP_BODY_LINE,
  RUSSIA_VISA_FREE_ADVICE,
  UK_ETA_CURRENT_FEE,
  assertApplyAllowed,
  assertIdempotent,
  isEstaItem,
  lhasaPermitPreserved,
  parseCliArgs,
  planRowPatch,
  removeChinaLVisaPreTravel,
  removeRussiaEVisaPreTravel,
  replaceEstaFee,
  replaceOutdatedEtias,
  replaceUkEtaFee,
  rewriteChinaMainlandAdvice,
  unwrapGuide,
} from '../lib/t90-entry-body-rules.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');

const LHASA_ADVICE = `**라싸 입경을 위한 2단계 필수 서류**
- **1단계: 중국 관광 비자**
중국 본토를 경유하므로 일반적인 중국 L비자가 반드시 선행되어야 합니다.
- **2단계: 티벳 입경 허가서 (TTP)**
비자 발급 후, 최소 출발 20일 전에는 공인된 티벳 현지 여행사를 통해 TTP 발급 절차를 시작해야 합니다. 개인이 신청할 수 없으며, 투어 예약 시 여행사가 대행합니다.
- 🚨 **주의:** 허가서 원본 없이는 라싸행 비행기나 기차 탑승이 불가하므로, 보통 여행사에서 중국 본토 환승 도시의 호텔로 원본을 우편 발송해 줍니다.`;

function guideWithVisa(advice, pre = []) {
  return {
    categories: {
      visa: { url: null, advice },
      pre_travel: pre,
    },
  };
}

test('default CLI is dry-run and --apply is blocked without env flag', () => {
  assert.equal(parseCliArgs([]).dryRun, true);
  assert.equal(parseCliArgs(['--dry-run']).apply, false);
  const blocked = assertApplyAllowed({ apply: true, env: {} });
  assert.equal(blocked.ok, false);
  const allowed = assertApplyAllowed({
    apply: true,
    env: { [APPLY_ENV_FLAG]: 'YES' },
  });
  assert.equal(allowed.ok, true);
});

test('cleanup script refuses --apply without env flag', () => {
  const result = spawnSync(process.execPath, ['scripts/t90-entry-body-cleanup.mjs', '--apply'], {
    cwd: ROOT,
    encoding: 'utf8',
    env: { ...process.env, [APPLY_ENV_FLAG]: '' },
  });
  assert.equal(result.status, 2);
  assert.match(result.stderr, /거부/);
});

test('cleanup script refuses --apply even with env flag (pre-check hard block)', () => {
  const result = spawnSync(process.execPath, ['scripts/t90-entry-body-cleanup.mjs', '--apply'], {
    cwd: ROOT,
    encoding: 'utf8',
    env: { ...process.env, [APPLY_ENV_FLAG]: APPLY_ENV_VALUE },
  });
  assert.equal(result.status, 2);
});

test('ESTA $21 replacement only touches ESTA items', () => {
  const guide = guideWithVisa('미국 경유 시 ESTA 필요', [
    { title: '미국 ESTA', url: 'https://esta.cbp.dhs.gov/', cost: '$21' },
    { title: '기타 수수료', url: 'https://example.com/', cost: '$21' },
  ]);
  const { guide: next, changes } = replaceEstaFee(guide);
  assert.equal(next.categories.pre_travel[0].cost, ESTA_CURRENT_FEE);
  assert.equal(next.categories.pre_travel[1].cost, '$21');
  assert.equal(changes.length, 1);
});

test('isEstaItem uses word boundary — Homestay is not ESTA', () => {
  assert.equal(isEstaItem({ title: 'Homestay booking', cost: '$21' }), false);
  assert.equal(isEstaItem({ title: '미국 ESTA 신청', cost: '$21' }), true);
});

test('UK ETA £10 replacement only touches ETA items', () => {
  const guide = guideWithVisa('영국 입국', [
    { title: 'UK ETA', url: 'https://www.gov.uk/eta', cost: '£10' },
    { title: ' other', url: 'https://example.com/', cost: '£10' },
  ]);
  const { guide: next } = replaceUkEtaFee(guide);
  assert.equal(next.categories.pre_travel[0].cost, UK_ETA_CURRENT_FEE);
  assert.equal(next.categories.pre_travel[1].cost, '£10');
});

test('ETIAS outdated sentence is replaced and current status stays', () => {
  const stale = guideWithVisa(
    '**비자**\n- 90일 무비자\n- 2025년 중순 도입 예정인 유럽 여행허가제([@ETIAS@]) 시행 여부는 출국 전 반드시 확인',
  );
  const { guide: next, changes } = replaceOutdatedEtias(stale);
  assert.equal(changes.length, 1);
  assert.match(next.categories.visa.advice, /아직 시행 전/);
  assert.doesNotMatch(next.categories.visa.advice, /2025년 중순/);
  const again = replaceOutdatedEtias(next);
  assert.equal(again.changes.length, 0);
  assert.equal(again.guide.categories.visa.advice.includes(ETIAS_STATUS_LINE), true);
});

test('China mainland rewrite adds 30 days and 2028-12-31', () => {
  const old = `**필수 준비물 (관광비자)**
- 최소 6개월 이상 남은 여권 및 여권 사본
- [@중국비자신청서비스센터@] 방문 또는 여행사 대행 필수 (도착비자 불가)`;
  const { advice, changed } = rewriteChinaMainlandAdvice('terracotta-army', old);
  assert.equal(changed, true);
  assert.match(advice, /30일/);
  assert.match(advice, /2028년 12월 31일/);
  assert.doesNotMatch(advice, /관광비자/);
});

test('Lhasa rewrite keeps Tibet permit guidance', () => {
  const { advice, changed } = rewriteChinaMainlandAdvice('lhasa', LHASA_ADVICE);
  assert.equal(changed, true);
  assert.equal(lhasaPermitPreserved(advice), true);
  assert.match(advice, /TTP/);
  assert.match(advice, /30일/);
  assert.match(advice, /2028년 12월 31일/);
  assert.doesNotMatch(advice, /중국 L비자/);
  assert.match(advice, /무사증 입국과 별도로/);
  assert.doesNotMatch(advice, /비자 발급 후/);
  assert.doesNotMatch(advice, /전부터 지정에는/);
  assert.equal((advice.match(/\*\*티벳 입경 허가서 \(TTP\)\*\*/g) || []).length, 1);
  const ttpLine = advice.split('\n').find((line) => line.includes('TTP 발급 절차'));
  assert.equal(ttpLine.trim(), LHASA_TTP_BODY_LINE);
});

test('Lhasa rewrite is idempotent (no duplicate TTP headers)', () => {
  const first = rewriteChinaMainlandAdvice('lhasa', LHASA_ADVICE);
  const second = rewriteChinaMainlandAdvice('lhasa', first.advice);
  assert.equal(second.changed, false);
  const third = rewriteChinaMainlandAdvice('lhasa', second.advice);
  assert.equal(third.changed, false);
  const row = {
    place_id: 'lhasa',
    essential_guide: guideWithVisa(LHASA_ADVICE),
  };
  assert.equal(assertIdempotent(row), true);
});

test('Lhasa rewrite fixes legacy TTP wording on re-apply', () => {
  const legacy =
    '**라싸 입경을 위한 필수 서류**\n' +
    '- 대한민국 일반여권 소지자는 한시적 일방조치로 2028년 12월 31일까지 최대 30일간 무사증(무비자) 입국이 가능합니다.\n' +
    '- **티벳 입경 허가서 (TTP)**\n' +
    '무사증 입국과 별도로, 출발 최소 20일 전부터 지정에는 공인된 티벳 현지 여행사를 통해 TTP 발급 절차를 시작해야 합니다. 개인이 신청할 수 없으며, 투어 예약 시 여행사가 대행합니다.';
  const fixed = rewriteChinaMainlandAdvice('lhasa', legacy);
  assert.equal(fixed.changed, true);
  const ttpLine = fixed.advice.split('\n').find((line) => line.includes('TTP 발급 절차'));
  assert.equal(ttpLine.trim(), LHASA_TTP_BODY_LINE);
  const again = rewriteChinaMainlandAdvice('lhasa', fixed.advice);
  assert.equal(again.changed, false);
});

test('China pre_travel drops contradictory L-visa checklist items', () => {
  const guide = guideWithVisa('visa body', [
    { title: '중국 관광 비자 (L비자) 사전 발급', cost: '약 55,000원' },
    { title: '여행자 보험', cost: '별도' },
  ]);
  const { guide: next, changes } = removeChinaLVisaPreTravel(guide);
  assert.equal(changes.length, 1);
  assert.equal(next.categories.pre_travel.length, 1);
  assert.match(next.categories.pre_travel[0].title, /보험/);
  const plan = planRowPatch({
    place_id: 'zhangjiajie',
    essential_guide: guideWithVisa('old', [
      { title: '중국 관광비자(L) 발급', cost: '약 55,000원' },
    ]),
  });
  assert.ok(plan.changes.some((c) => c.field === 'pre_travel'));
});

test('Hong Kong 90-day text is not rewritten as China mainland', () => {
  const row = {
    place_id: 'hong-kong',
    essential_guide: guideWithVisa('한국 국적 여권 소지 시 90일 무비자 체류 가능'),
  };
  const plan = planRowPatch(row);
  assert.equal(plan.changes.length, 0);
});

test('pending judgment slugs are not auto-patched', () => {
  for (const slug of ['samoa', 'falkland-islands', 'seychelles', 'tonga', 'budapest', 'moscow']) {
    const plan = planRowPatch({
      place_id: slug,
      essential_guide: guideWithVisa('기존 본문 60일 또는 1개월'),
    });
    assert.equal(plan.judgment, true);
    assert.equal(plan.changes.length, 0);
  }
});

test('resolved judgment slugs get visa.advice replacement', () => {
  const cape = planRowPatch({
    place_id: 'cape-verde',
    essential_guide: guideWithVisa('한국 여권 소지 시 30일 무비자 입국 가능'),
  });
  assert.equal(cape.judgment, false);
  assert.equal(cape.afterAdvice.trim(), CAPE_VERDE_VISA_ADVICE.trim());
  assert.match(cape.afterAdvice, /6개월 이상 남은 여권/);
  assert.match(cape.afterAdvice, /EASE/);
  assert.match(cape.afterAdvice, /TSA/);

  for (const slug of ['vladivostok', 'kamchatka']) {
    const pre =
      slug === 'kamchatka'
        ? [
            { title: '러시아 E-Visa 발급', cost: '약 $52', url: 'https://evisa.kdmid.ru/' },
            {
              title: '현지 헬기/오프로드 투어 사전 예약',
              cost: '투어별 상이',
              url: 'https://kamchatkaland.com/',
            },
          ]
        : [{ title: '러시아 E-Visa 신청', cost: '약 $52', url: 'https://evisa.kdmid.ru/' }];
    const plan = planRowPatch({
      place_id: slug,
      essential_guide: guideWithVisa('e-Visa 16일 또는 무비자 제한 안내', pre),
    });
    assert.equal(plan.judgment, false);
    assert.equal(plan.afterAdvice.trim(), RUSSIA_VISA_FREE_ADVICE.trim());
    assert.ok(plan.changes.some((c) => c.field === 'pre_travel' && /E-Visa/.test(c.title || '')));
    const afterPre = plan.nextGuide.categories.pre_travel;
    assert.equal(afterPre.some((item) => /E-Visa|evisa\.kdmid/i.test(`${item.title} ${item.url}`)), false);
    if (slug === 'kamchatka') {
      assert.equal(afterPre.length, 1);
      assert.match(afterPre[0].title, /헬기/);
    }
    assert.equal(assertIdempotent({ place_id: slug, essential_guide: plan.nextGuide }), true);
  }
});

test('removeRussiaEVisaPreTravel drops only Russia e-Visa rows', () => {
  const guide = guideWithVisa(RUSSIA_VISA_FREE_ADVICE, [
    { title: '러시아 E-Visa 신청', cost: '약 $52', url: 'https://evisa.kdmid.ru/' },
    { title: '여행자 보험', cost: '별도' },
  ]);
  const { guide: next, changes } = removeRussiaEVisaPreTravel(guide);
  assert.equal(changes.length, 1);
  assert.equal(next.categories.pre_travel.length, 1);
  assert.match(next.categories.pre_travel[0].title, /보험/);
});

test('Sahara wrapped guide unwraps and keeps Morocco 90-day advice', () => {
  const wrapped = {
    0: guideWithVisa('**필수 준비물**\n- 대한민국 여권 소지자 모로코 90일 무비자 체류 가능'),
    primary_arrival_airports_iata: ['RAK'],
  };
  const unwrapped = unwrapGuide(wrapped);
  assert.equal(unwrapped.wrapped, true);
  const plan = planRowPatch({ place_id: 'sahara-desert', essential_guide: wrapped });
  assert.equal(plan.changes.length, 1);
  assert.match(plan.afterAdvice, /모로코 90일 무비자/);
  assert.equal(plan.nextGuide.categories.visa.advice.includes('모로코 90일'), true);
});

test('stay-day auto patches are idempotent', () => {
  const rows = [
    {
      place_id: 'dubai',
      essential_guide: guideWithVisa('**비자 및 입국 요건**\n- 대한민국 여권 소지자: **30일 무료 도착 비자** (사전 발급 불필요)'),
    },
    {
      place_id: 'costa-rica',
      essential_guide: guideWithVisa('- **무비자 체류**: 한국 여권 소지자는 코스타리카에 최대 90일까지 무비자로 관광 체류가 가능합니다.'),
    },
    {
      place_id: 'khao-lak',
      essential_guide: guideWithVisa('- 대한민국 여권 소지자는 관광 목적으로 최대 60일(2024년 7월부터 연장 시행)간 무비자 입국이 가능합니다.'),
    },
    {
      place_id: 'koh-lipe',
      essential_guide: guideWithVisa('- 대한민국 여권 소지자는 관광 목적 시 최대 60일(2024년 개정 정책) 무비자 체류 가능'),
    },
  ];
  for (const row of rows) {
    const first = planRowPatch(row);
    assert.ok(first.changes.length > 0, row.place_id);
    assert.equal(assertIdempotent(row), true, row.place_id);
  }
});

test('forbidden-city keeps local tips and only adds 2028 deadline', () => {
  const before = `**중국 입국 규정 및 꿀팁 (2026년 12월 기준 유효)**
- **무비자 입국**: 한국 일반여권 소지자는 비즈니스, 관광, 친지 방문 목적으로 최대 30일까지 무비자 입국이 가능합니다(2025년 말 무비자 기한 연장 발표에 따라 현재 유효하게 적용 중).
- **여권 준비**: 유효기간이 6개월 이상 남아 있어야 하며, 훼손되지 않은 여권 필수.
- **입국신고서**: 기내 또는 공항 입국심사대 앞에서 중국 입국신고서(외국인용)를 작성해야 합니다.`;
  const { advice } = rewriteChinaMainlandAdvice('forbidden-city', before);
  assert.match(advice, /2028년 12월 31일/);
  assert.match(advice, /입국신고서/);
  assert.doesNotMatch(advice, /2025년 말/);
  assert.equal((advice.match(/30일/g) || []).length, 1);
});

test('zhangjiajie rewrite drops leftover visa-agency lines', () => {
  const before = `**필수 준비물 및 꿀팁**
- 6개월 이상 남은 여권 및 최근 6개월 이내 촬영한 여권용 사진 1매
- 중국비자신청서비스센터(서울, 부산, 광주 등)를 통해 신청
- 여행사를 통한 대행이 편리하지만, 지문 등록이 필요한 경우 본인이 1회 직접 센터에 방문해야 함 (면제 조건 사전 확인 필수)`;
  const { advice } = rewriteChinaMainlandAdvice('zhangjiajie', before);
  assert.match(advice, /2028년 12월 31일/);
  assert.doesNotMatch(advice, /비자신청서비스센터|지문 등록|여행사를 통한 대행/);
});

test('already-current China rows stay unchanged', () => {
  const plan = planRowPatch({
    place_id: 'shanghai',
    essential_guide: guideWithVisa('대한민국 일반여권 소지자는 한시적 일방조치로 30일간 무사증(무비자) 입국 가능 (2028년 12월 31일까지 유효)'),
  });
  assert.equal(plan.changes.length, 0);
});
