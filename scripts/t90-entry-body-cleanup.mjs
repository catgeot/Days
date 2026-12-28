#!/usr/bin/env node
/**
 * T-90 1단계-B 입국·비자 본문 정리.
 * 기본은 dry-run(SELECT만). --apply 는 T90_ENTRY_BODY_ALLOW_APPLY=YES 없이 거부.
 *
 *   node scripts/t90-entry-body-cleanup.mjs
 *   node scripts/t90-entry-body-cleanup.mjs --dry-run --write-report
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { fetchAllPlaceToolkits } from './lib/fetch-place-toolkit.mjs';
import { createSupabaseScriptClient } from './lib/supabase-script-env.mjs';
import {
  APPLY_ENV_FLAG,
  CHINA_ALREADY_CURRENT_SLUGS,
  CHINA_MAINLAND_PATCH_SLUGS,
  EMPTY_PLANNER_CREATE_SLUGS,
  EMPTY_PLANNER_CREATE_SPEC,
  ESTA_CURRENT_FEE,
  ESTA_FEE_CHECKED_AT,
  ESTA_FEE_SOURCE,
  ESTA_OLD_FEE,
  ETIAS_OUTDATED_SLUGS,
  EMPTY_PLANNER_ESSENTIAL_GUIDE_SKELETON,
  JUDGMENT_PENDING_SLUGS,
  JUDGMENT_RESOLVED_SLUGS,
  JUDGMENT_SLUGS,
  STAY_AUTO_SLUGS,
  UK_ETA_CURRENT_FEE,
  UK_ETA_OLD_FEE,
  UK_ETA_SLUGS,
  assertApplyAllowed,
  getPreTravel,
  getVisaAdvice,
  parseCliArgs,
  planRowPatch,
  unwrapGuide,
} from './lib/t90-entry-body-rules.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const REPORT_PATH = join(ROOT, 'docs/qa/t90-1b-entry-body-diff.md');

const COUNTRY_ISO_FOR_REPORT = [
  'CN', 'US', 'GB', 'AE', 'SC', 'WS', 'CR', 'TH', 'TO', 'HU', 'CV', 'RU', 'ZM',
  'CO', 'KZ', 'UZ', 'MA',
];

function usage() {
  console.log(`T-90 entry body cleanup
  default / --dry-run     SELECT only, print planned diffs
  --write-report          write docs/qa/t90-1b-entry-body-diff.md
  --apply                 blocked unless ${APPLY_ENV_FLAG}=YES
`);
}

async function fetchCountryEntry(supabase) {
  const { data, error } = await supabase
    .from('country_entry_info')
    .select('country_iso2,country_nm,gnrl_pspt_visa_cn,visa_status,visa_remark,synced_at')
    .in('country_iso2', COUNTRY_ISO_FOR_REPORT);
  if (error) throw error;
  return data ?? [];
}

function mdEscape(text) {
  return String(text || '').replace(/\|/g, '\\|');
}

function fence(text) {
  return ['```', String(text || '').trim() || '(빈 본문)', '```'].join('\n');
}

function summarizePre(guide) {
  return getPreTravel(guide)
    .map((item) => `${item.title || ''} | ${item.cost || ''} | ${item.url || ''}`)
    .join('\n');
}

function buildReport({ rows, countries, plans, missingCreate, queriedAt }) {
  const byIso = Object.fromEntries(countries.map((row) => [row.country_iso2, row]));
  const planned = plans.filter((p) => p.changes.length > 0);
  const judgment = plans.filter((p) => p.judgment);
  const judgmentResolvedPlans = planned.filter((p) =>
    JUDGMENT_RESOLVED_SLUGS.includes(p.slug),
  );
  const chinaPlans = planned.filter((p) => CHINA_MAINLAND_PATCH_SLUGS.includes(p.slug));
  const estaPlans = planned.filter((p) => p.changes.some((c) => String(c.before || '').includes(ESTA_OLD_FEE) || String(c.after || '').includes(ESTA_CURRENT_FEE)));
  const ukPlans = planned.filter((p) => UK_ETA_SLUGS.includes(p.slug));
  const etiasPlans = planned.filter((p) => ETIAS_OUTDATED_SLUGS.includes(p.slug));
  const stayPlans = planned.filter((p) => STAY_AUTO_SLUGS.includes(p.slug));
  const saharaPlan = planned.find((p) => p.slug === 'sahara-desert');

  const extraEtias = rows
    .filter((row) => !ETIAS_OUTDATED_SLUGS.includes(row.place_id))
    .map((row) => {
      const { guide } = unwrapGuide(row.essential_guide);
      const advice = getVisaAdvice(guide);
      const pre = JSON.stringify(getPreTravel(guide));
      const blob = `${advice}\n${pre}`;
      if (/ETIAS|etias/.test(blob) && /2025년|2026년|시행 예정|도입 예정|도입 시|향후 도입|추후/.test(blob)) {
        return row.place_id;
      }
      return null;
    })
    .filter(Boolean);

  const lines = [];
  lines.push('# T-90 1단계-B 입국·비자 본문 정리 — dry-run diff 초안');
  lines.push('');
  lines.push(`- 조회 시각: ${queriedAt}`);
  lines.push('- 운영 DB `public.place_toolkit` / `public.country_entry_info`: **SELECT만** 수행');
  lines.push('- 이 문서는 `[사전 확인]`용 변경 예정 초안이며, 운영 반영이 아닙니다.');
  lines.push(`- ESTA 현행 요금: **${ESTA_CURRENT_FEE}** (${ESTA_FEE_SOURCE}, ${ESTA_FEE_CHECKED_AT} 확인)`);
  lines.push(`- 영국 ETA 현행 요금: **${UK_ETA_CURRENT_FEE}** (https://www.gov.uk/eta)`);
  lines.push('- ETIAS: 공식 사이트 기준 현재 미시행');
  lines.push('- 중국 본토: 외교부 `30일(한시적 일방조치~28.12.31까지)`');
  lines.push('');
  lines.push('## 건수 요약');
  lines.push('');
  lines.push('| 구분 | 대상 | 변경 예정 | 비고 |');
  lines.push('|---|---:|---:|---|');
  lines.push(`| 빈 플래너 생성 대상 | 3 | 0 (생성 안 함) | bogota, almaty, tashkent — 행 없음 확인 |`);
  lines.push(`| 사하라 사막 비자 본문 | 1 | ${saharaPlan ? 1 : 0} | \`"0"\` 래핑 해제 초안 |`);
  lines.push(`| 중국 본토 6곳 | 5+베이징연결 | ${chinaPlans.length} | 베이징 toolkit 행 없음, 자금성 연결 |`);
  lines.push(`| 미국 ESTA ${ESTA_OLD_FEE}→${ESTA_CURRENT_FEE} | 55 | ${estaPlans.length} | pre_travel.cost |`);
  lines.push(`| 영국 ETA ${UK_ETA_OLD_FEE}→${UK_ETA_CURRENT_FEE} | 2 | ${ukPlans.length} | london, edinburgh |`);
  lines.push(`| ETIAS 지난 예정 문장 | 11 | ${etiasPlans.length} | 설계 목록 11곳 |`);
  lines.push(`| 체류일수 자동 초안 | 4 | ${stayPlans.length} | 두바이·코스타리카·카오락·꼬리뻬 |`);
  lines.push(
    `| 판단 필요 | ${JUDGMENT_SLUGS.length} | ${judgmentResolvedPlans.length} 확정 · ${JUDGMENT_PENDING_SLUGS.length} 유지 | 비서실장 확정 3곳 반영 |`,
  );
  lines.push(`| 전체 변경 예정 행 |  | ${planned.length} | dry-run only |`);
  lines.push('');

  lines.push('## 빈 플래너 4곳');
  lines.push('');
  lines.push('| slug | place_toolkit | 확인 결과 | 초안 |');
  lines.push('|---|---|---|---|');
  for (const slug of EMPTY_PLANNER_CREATE_SLUGS) {
    const spec = EMPTY_PLANNER_CREATE_SPEC[slug];
    const missing = missingCreate.includes(slug);
    const mofa = byIso[spec.iso2];
    lines.push(`| ${slug} | ${missing ? '행 없음' : '행 있음'} | ${spec.country} / 외교부 ${mofa?.gnrl_pspt_visa_cn || spec.mofaStay} | 생성 명세만. INSERT 없음 |`);
  }
  const saharaRow = rows.find((r) => r.place_id === 'sahara-desert');
  const saharaUnwrapped = unwrapGuide(saharaRow?.essential_guide);
  lines.push(`| sahara-desert | 행 있음 | 최상위 \`categories.visa\` 없음. 본문은 \`"0"\` 아래 모로코 90일 무비자 | 구조 펼침 + 기존 본문 유지 |`);
  lines.push('');
  lines.push('### 생성 대상 검증 항목 (bogota · almaty · tashkent)');
  lines.push('');
  lines.push('- `place_id`는 slug와 같아야 한다.');
  lines.push('- `essential_guide.categories.visa.advice`가 비어 있으면 안 된다.');
  lines.push('- 체류 일수는 외교부 `country_entry_info`와 같아야 한다.');
  lines.push('- 기존 플래너와 같이 `**소제목**` + `-` 글머리 구조를 지킨다.');
  lines.push('- 이번 스크립트는 행을 INSERT하지 않는다. 생성은 대표님 확인 뒤 별도 경로.');
  lines.push('- 저장 시 `essential_guide` 최소 JSON 틀(11개 categories + `journey_timeline` 등):');
  lines.push('');
  lines.push(fence(JSON.stringify(EMPTY_PLANNER_ESSENTIAL_GUIDE_SKELETON, null, 2)));
  lines.push('');
  lines.push('- 위 틀의 `categories.visa.advice`에 아래 비자 초안을 넣고, `primary_arrival_airports_iata`·`journey_timeline`은 도시별로 채운다.');
  lines.push('');
  for (const slug of EMPTY_PLANNER_CREATE_SLUGS) {
    const spec = EMPTY_PLANNER_CREATE_SPEC[slug];
    lines.push(`#### ${slug} 비자 본문 초안`);
    lines.push('');
    lines.push(fence(spec.visaAdviceDraft));
    lines.push('');
  }
  lines.push('#### sahara-desert 현재(화면 기준 빈 비자)와 보완 초안');
  lines.push('');
  lines.push('- 원인: `essential_guide`가 `{ "0": { categories... }, primary_arrival_airports_iata }` 형태라 PlannerTab이 `categories.visa`를 읽지 못함.');
  lines.push('-  nested 본문은 이미 모로코 90일 무비자이며 외교부 모로코 값과 같다.');
  lines.push('- 보완: `"0"`를 최상위 가이드로 펼치고 기존 visa.advice를 유지.');
  lines.push('- 관련 발견: `kings-canyon`도 같은 `"0"` 래핑이 있으나 이번 빈 플래너 4곳 범위 밖이라 자동 초안에서 제외.');
  lines.push('');
  lines.push('현재 nested visa.advice:');
  lines.push('');
  lines.push(fence(getVisaAdvice(saharaUnwrapped.guide)));
  lines.push('');

  lines.push('## 판단 확정 반영 (3곳)');
  lines.push('');
  if (judgmentResolvedPlans.length) {
    for (const plan of judgmentResolvedPlans) {
      lines.push(`### ${plan.slug}`);
      lines.push('');
      for (const change of plan.changes) {
        lines.push(`- 필드: \`${change.field}\` (비서실장 확정)`);
        lines.push('');
        lines.push('변경 전:');
        lines.push('');
        lines.push(
          fence(
            typeof change.before === 'string'
              ? change.before
              : JSON.stringify(change.before, null, 2),
          ),
        );
        lines.push('');
        lines.push('변경 후:');
        lines.push('');
        lines.push(
          fence(
            typeof change.after === 'string'
              ? change.after
              : JSON.stringify(change.after, null, 2),
          ),
        );
        lines.push('');
      }
    }
  } else {
    lines.push('- (dry-run에서 변경 없음)');
    lines.push('');
  }

  lines.push('## 판단 필요(외교부 값 vs 기존 기준)');
  lines.push('');
  lines.push('아래 항목은 자동 치환하지 않았습니다. 비서실장 검토용입니다.');
  lines.push('');
  lines.push('| 장소 | slug | 외교부 값 | 현재 본문 요지 | 기존 점검/현지 공식 | 왜 판단을 미뤘나 |');
  lines.push('|---|---|---|---|---|---|');
  const judgmentNotes = {
    samoa: ['WS', '30일', '본문 60일 무비자', '기존 점검 60일. 사모아 MFA 자료 60일, 이민국 페이지는 도착 90일 visitor permit', '외교부 30일 vs 점검 60일 vs 현지 안내가 갈림'],
    'falkland-islands': ['GB(여행지 국가=영국)', '영국 6개월', '본문 1개월 무비자', '포클랜드 공식 visitor permit 도착 시 최대 1개월. GOV.UK도 1개월', '본국 외교부 값과 속령 규정이 다름. 본문을 6개월로 바꾸면 현지 규정과 어긋남'],
    seychelles: ['SC', '30일', '본문 90일 + ETA', '세이셸 이민국 visitor permit 최초 3개월', '외교부 30일 vs 본문·현지 90일'],
    tonga: ['TO', '30일', '본문 31일', '통가 대사관·주뉴질랜드 한국대사관 안내 31일. 일부 통가 세관 페이지 30일', '30 vs 31 표기 기준 확인 필요'],
    budapest: ['HU', '180일(비고: 솅겐 우선 적용)', '본문 솅겐 90일', '솅겐 90일 + 헝가리 양자협정', '외교부 표기 180일과 입국 시 솅겐 90일이 다름'],
    'cape-verde': ['CV', '비면제(X)', '본문 30일 무비자 + EASE', '주세네갈 대사관: 일반여권 사증/EASE 도착비자, gov.cv 90일 표기는 오류라고 안내', '외교부 비면제 vs 본문 무비자'],
    'victoria-falls': ['ZM', '30일', '본문 KAZA Univisa $50 중심', '잠비아 이민국 관광 90일 무비자 안내와 MOFA 30일이 다름', '일수·KAZA 필요 여부 확인 필요'],
    moscow: ['RU', '180일 중 90일, 1회 연속 60일', '본문 60일 무비자', '한·러 협정 1회 60일', '공식 블록 문구와 본문 60일이 충돌로 분류됐으나 협정 본문은 60일'],
    vladivostok: ['RU', '180일 중 90일, 1회 연속 60일', '무비자 제한 가능, e-Visa 권장', '협정은 유효하나 도시 본문이 다름', '도시별 본문 불일치'],
    irkutsk: ['RU', '180일 중 90일, 1회 연속 60일', '본문 60일 무비자', '한·러 협정 1회 60일', '모스크바와 동일 계열'],
    kamchatka: ['RU', '180일 중 90일, 1회 연속 60일', '본문 16일 e-Visa', '협정 무비자와 불일치', '도시 본문이 협정과 다름'],
    'kamchatka-peninsula': ['RU', '180일 중 90일, 1회 연속 60일', '본문 60일 무비자', '한·러 협정 1회 60일', '캄차카 본문과 서로 다름'],
  };
  for (const slug of JUDGMENT_PENDING_SLUGS) {
    const note = judgmentNotes[slug];
    if (!note) continue;
    const plan = judgment.find((p) => p.slug === slug);
    const preview = String(plan?.beforeAdvice || '').split('\n').slice(0, 3).join(' / ');
    const names = {
      samoa: '사모아',
      'falkland-islands': '포클랜드 제도',
      seychelles: '세이셸',
      tonga: '통가',
      budapest: '헝가리(부다페스트)',
      'cape-verde': '카보베르데',
      'victoria-falls': '잠비아(빅토리아 폭포)',
      moscow: '러시아(모스크바)',
      vladivostok: '러시아(블라디보스토크)',
      irkutsk: '러시아(이르쿠츠크)',
      kamchatka: '러시아(캄차카)',
      'kamchatka-peninsula': '러시아(캄차카 반도)',
    };
    lines.push(`| ${mdEscape(names[slug] || slug)} | ${slug} | ${mdEscape(note[1])} | ${mdEscape(preview || note[2])} | ${mdEscape(note[3])} | ${mdEscape(note[4])} |`);
  }
  lines.push('');

  function pushPlanSection(title, items) {
    lines.push(`## ${title}`);
    lines.push('');
    if (!items.length) {
      lines.push('- 변경 예정 없음');
      lines.push('');
      return;
    }
    for (const plan of items) {
      lines.push(`### ${plan.slug}`);
      lines.push('');
      for (const change of plan.changes) {
        lines.push(`- 필드: \`${change.field}\`${change.title ? ` (${change.title})` : ''}`);
        lines.push('');
        lines.push('변경 전:');
        lines.push('');
        lines.push(fence(typeof change.before === 'string' ? change.before : JSON.stringify(change.before, null, 2)));
        lines.push('');
        lines.push('변경 후:');
        lines.push('');
        lines.push(fence(typeof change.after === 'string' ? change.after : JSON.stringify(change.after, null, 2)));
        lines.push('');
      }
    }
  }

  pushPlanSection('중국 본토 변경 예정', chinaPlans);
  lines.push('이미 «30일, 2028년 12월 31일까지»인 행(변경 없음): ' + CHINA_ALREADY_CURRENT_SLUGS.join(', '));
  lines.push('');
  pushPlanSection('미국 ESTA 요금 변경 예정', estaPlans);
  pushPlanSection('영국 ETA 요금 변경 예정', ukPlans);
  pushPlanSection('ETIAS 현행화 변경 예정', etiasPlans);
  if (extraEtias.length) {
    lines.push('### ETIAS 추가 발견(11곳 목록 밖, 자동 치환 안 함)');
    lines.push('');
    lines.push(extraEtias.map((id) => `- ${id}`).join('\n'));
    lines.push('');
  }
  pushPlanSection('체류일수 자동 초안', stayPlans);
  if (saharaPlan) pushPlanSection('사하라 사막 구조 보완', [saharaPlan]);

  lines.push('## 안전장치');
  lines.push('');
  lines.push('- 기본 실행은 dry-run이며 SELECT만 한다.');
  lines.push(`- \`--apply\`는 환경변수와 관계없이 이번 단계에서 즉시 종료한다(exit 2). \`${APPLY_ENV_FLAG}=YES\`만으로는 적용되지 않는다.`);
  lines.push('- 판단 필요 slug는 apply 대상에서 제외한다.');
  lines.push('- 라싸 패치는 티베트/TTP 허가 문구가 결과에 남아 있는지 검사한다.');
  lines.push('- ESTA `$21`은 ESTA 항목에서만, 영국 `£10`은 ETA 항목에서만 바꾼다.');
  lines.push('');
  return lines.join('\n');
}

async function main() {
  const args = parseCliArgs();
  if (args.help) {
    usage();
    return;
  }

  const gate = assertApplyAllowed({ apply: args.apply });
  if (!gate.ok) {
    console.error(gate.reason);
    process.exit(2);
  }
  if (args.apply) {
    console.error('이번 사전 확인 단계에서는 apply를 실행하지 않습니다.');
    process.exit(2);
  }

  const supabase = createSupabaseScriptClient();
  const rows = await fetchAllPlaceToolkits(supabase, {
    select: 'place_id,name_ko,name_en,essential_guide,essential_guide_en,toolkit_updated_at',
  });
  const countries = await fetchCountryEntry(supabase);
  const byId = new Map(rows.map((row) => [row.place_id, row]));
  const missingCreate = EMPTY_PLANNER_CREATE_SLUGS.filter((slug) => !byId.has(slug));

  const interesting = new Set([
    ...EMPTY_PLANNER_CREATE_SLUGS,
    'sahara-desert',
    ...CHINA_MAINLAND_PATCH_SLUGS,
    ...CHINA_ALREADY_CURRENT_SLUGS,
    ...UK_ETA_SLUGS,
    ...ETIAS_OUTDATED_SLUGS,
    ...STAY_AUTO_SLUGS,
    ...JUDGMENT_SLUGS,
  ]);

  const plans = [];
  for (const row of rows) {
    const plan = planRowPatch(row);
    if (plan.changes.length || plan.judgment || interesting.has(row.place_id)) {
      plans.push(plan);
    }
  }

  const planned = plans.filter((p) => p.changes.length > 0);
  console.log(`mode=dry-run rows=${rows.length} planned=${planned.length} judgment=${plans.filter((p) => p.judgment).length}`);
  console.log(`missing create slugs: ${missingCreate.join(', ') || '(none)'}`);
  for (const plan of planned) {
    console.log(`- ${plan.slug}: ${plan.changes.map((c) => c.field).join(', ')}`);
  }

  if (args.writeReport) {
    mkdirSync(dirname(REPORT_PATH), { recursive: true });
    const md = buildReport({
      rows,
      countries,
      plans,
      missingCreate,
      queriedAt: new Date().toISOString(),
    });
    writeFileSync(REPORT_PATH, md);
    console.log(`wrote ${REPORT_PATH}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
