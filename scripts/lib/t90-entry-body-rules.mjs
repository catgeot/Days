/**
 * T-90 1단계-B 입국·비자 본문 정리 규칙.
 * 운영 DB 쓰기는 하지 않는다. 변환·검증만 담당한다.
 */

import {
  ESTA_OLD_FEE,
  ESTA_CURRENT_FEE,
  UK_ETA_OLD_FEE,
  UK_ETA_CURRENT_FEE,
} from '../../src/data/countryEntryExtra.js';

export const APPLY_ENV_FLAG = 'T90_ENTRY_BODY_ALLOW_APPLY';
export const APPLY_ENV_VALUE = 'YES';

export {
  ESTA_OLD_FEE,
  ESTA_CURRENT_FEE,
  ESTA_FEE_SOURCE,
  ESTA_FEE_CHECKED_AT,
  UK_ETA_OLD_FEE,
  UK_ETA_CURRENT_FEE,
  UK_ETA_FEE_SOURCE,
} from '../../src/data/countryEntryExtra.js';

export const ETIAS_STATUS_LINE =
  '- ETIAS(유럽 전자여행허가)는 아직 시행 전이며 현재 신청을 받지 않습니다. 시작일은 EU가 시행 몇 달 전에 공지합니다. (EU 공식 사이트 travel-europe.europa.eu, 2026-12-28 확인)';

export const CHINA_VISA_FREE_LINE =
  '- 대한민국 일반여권 소지자는 한시적 일방조치로 2028년 12월 31일까지 최대 30일간 무사증(무비자) 입국이 가능합니다.';

export const CHINA_MAINLAND_PATCH_SLUGS = [
  'forbidden-city',
  'dunhuang',
  'zhangjiajie',
  'terracotta-army',
  'lhasa',
];

export const CHINA_ALREADY_CURRENT_SLUGS = [
  'shanghai',
  'harbin',
  'great-wall',
  'qingdao',
];

export const ETIAS_OUTDATED_SLUGS = [
  'brussels',
  'corsica',
  'dolomites',
  'hamburg',
  'la-spezia',
  'lucerne',
  'malta',
  'mont-blanc',
  'plitvice-lakes',
  'santiago-de-compostela',
  'seville',
];

export const UK_ETA_SLUGS = ['london', 'edinburgh'];

export const STAY_AUTO_SLUGS = ['dubai', 'costa-rica', 'khao-lak', 'koh-lipe'];

export const JUDGMENT_SLUGS = [
  'samoa',
  'falkland-islands',
  'seychelles',
  'tonga',
  'budapest',
  'cape-verde',
  'victoria-falls',
  'moscow',
  'vladivostok',
  'irkutsk',
  'kamchatka',
  'kamchatka-peninsula',
];

/** 비서실장 확정 — dry-run diff·자동 패치 대상 (나머지 JUDGMENT_SLUGS는 현행 유지) */
export const JUDGMENT_RESOLVED_SLUGS = ['cape-verde', 'vladivostok', 'kamchatka'];

export const JUDGMENT_PENDING_SLUGS = JUDGMENT_SLUGS.filter(
  (slug) => !JUDGMENT_RESOLVED_SLUGS.includes(slug),
);

export const CAPE_VERDE_VISA_ADVICE = `**비자 및 입국 준비**
- 출발 전 [@EASE 카보베르데@] 공식 사이트에서 사전 여행자 등록(EASE)과 공항보안세(TSA) 납부 요건을 확인하세요.
- 유효기간이 6개월 이상 남은 여권을 지참하세요.
- 최신 사증·입국 요건은 외교부 해외안전여행 및 주세네갈 한국대사관 공지를 출발 전 반드시 확인하세요.`;

export const LHASA_TTP_BODY_LINE =
  '무사증 입국과 별도로, 출발 최소 20일 전에는 공인된 티벳 현지 여행사를 통해 TTP 발급 절차를 시작해야 합니다. 개인이 신청할 수 없으며, 투어 예약 시 여행사가 대행합니다.';

export const RUSSIA_VISA_FREE_ADVICE = `**한·러 사증면제협정 (관광 목적)**
- 1회 입국당 최대 60일까지 무비자 체류가 가능합니다.
- 180일 기간 중 누적 체류는 90일을 초과할 수 없습니다.
- 출발 전 외교부 여행경보·최신 입국 공지를 반드시 확인하세요.`;

export const LHASA_ADVICE_HEADER = '**라싸 입경을 위한 필수 서류**';

export const EMPTY_PLANNER_ESSENTIAL_GUIDE_SKELETON = {
  is_complex: false,
  complexity_score: 0,
  primary_arrival_airports_iata: [],
  journey_timeline: [],
  categories: {
    pre_travel: [],
    visa: { url: 'https://www.0404.go.kr/', advice: '' },
    flight: { advice: '', url: null },
    accommodation: { advice: '', url: null },
    connectivity: { advice: '', url: null },
    transport: { advice: '', url: null },
    apps: { advice: '', url: null },
    map_poi: { advice: '', url: null },
    safety: { advice: '', url: 'https://www.0404.go.kr/' },
    airport_transfer: { advice: '', url: null },
    ferry_booking: null,
  },
};

export const EMPTY_PLANNER_CREATE_SLUGS = ['bogota', 'almaty', 'tashkent'];

const ETIAS_OUTDATED_RE =
  /ETIAS|etias|유럽\s*(전자)?여행허가|사전전자여행허가|사전여행허가/;
const ETIAS_STALE_CLAIM_RE =
  /2025년|2026년|시행\s*예정|도입\s*예정|의무화될?\s*예정|중순|중반|도입\s*시/;

const LHASA_PERMIT_RE = /티벳|티베트|TTP|입경\s*허가|허가증|허가서/;

/** 읽기 전용: ETIAS 시행 예정 등 지나간 일정 문구 */
export function findEtiasStaleScheduleClaims(guide) {
  const hits = [];
  const advice = getVisaAdvice(guide);
  if (advice) {
    for (const line of advice.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      if (ETIAS_OUTDATED_RE.test(trimmed) && ETIAS_STALE_CLAIM_RE.test(trimmed)) {
        hits.push({ field: 'visa.advice', snippet: trimmed });
      }
    }
  }
  for (const item of getPreTravel(guide)) {
    const blob = `${item?.title || ''} ${item?.cost || ''}`.trim();
    if (!blob) continue;
    if (ETIAS_OUTDATED_RE.test(blob) && ETIAS_STALE_CLAIM_RE.test(blob)) {
      hits.push({ field: 'pre_travel', title: String(item?.title || ''), snippet: blob });
    }
  }
  return hits;
}

export function parseCliArgs(argv = process.argv.slice(2)) {
  const apply = argv.includes('--apply');
  const dryRunFlag = argv.includes('--dry-run');
  const writeReport = argv.includes('--write-report');
  return {
    apply,
    dryRun: !apply || dryRunFlag,
    writeReport,
    help: argv.includes('--help') || argv.includes('-h'),
  };
}

export function assertApplyAllowed({ apply, env = process.env } = {}) {
  if (!apply) return { ok: true, mode: 'dry-run' };
  const flag = String(env[APPLY_ENV_FLAG] || '').trim();
  if (flag !== APPLY_ENV_VALUE) {
    return {
      ok: false,
      mode: 'apply-blocked',
      reason: `--apply 는 ${APPLY_ENV_FLAG}=${APPLY_ENV_VALUE} 없이 거부됩니다. 기본은 SELECT dry-run 입니다.`,
    };
  }
  return { ok: true, mode: 'apply' };
}

export function parseGuide(raw) {
  if (raw == null || raw === '') return null;
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch {
      return null;
    }
  }
  return typeof raw === 'object' ? raw : null;
}

export function unwrapGuide(raw) {
  const guide = parseGuide(raw);
  if (!guide) return { guide: null, wrapped: false };
  if (guide.categories) return { guide, wrapped: false };
  const nested = guide['0'];
  if (nested && typeof nested === 'object' && nested.categories) {
    return {
      wrapped: true,
      guide: {
        ...nested,
        primary_arrival_airports_iata:
          guide.primary_arrival_airports_iata ?? nested.primary_arrival_airports_iata,
      },
    };
  }
  return { guide, wrapped: false };
}

export function getVisaAdvice(guide) {
  const visa = guide?.categories?.visa || guide?.visa || null;
  return typeof visa?.advice === 'string' ? visa.advice : '';
}

export function getPreTravel(guide) {
  return Array.isArray(guide?.categories?.pre_travel) ? guide.categories.pre_travel : [];
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

export function isEstaItem(item) {
  const blob = `${item?.title || ''} ${item?.url || ''} ${item?.cost || ''}`;
  return /\besta\b/i.test(blob) || /esta\.cbp\.dhs\.gov/i.test(blob);
}

function isChinaLVisaPreTravelItem(item) {
  const blob = `${item?.title || ''} ${item?.cost || ''}`;
  if (/중국\s*관광|관광\s*비자|관광비자|L\s*비자|L비자/.test(blob)) return true;
  if (/55[,，]000/.test(blob) && /비자|L/i.test(blob)) return true;
  return false;
}

function isRussiaEVisaPreTravelItem(item) {
  const blob = `${item?.title || ''} ${item?.url || ''} ${item?.cost || ''}`;
  if (/evisa\.kdmid\.ru/i.test(blob)) return true;
  return /러시아/.test(blob) && /E-Visa|e-Visa|E-비자|전자비자/i.test(blob);
}

export function removeRussiaEVisaPreTravel(guide) {
  const next = clone(guide);
  const pre = getPreTravel(next);
  if (!pre.length) return { guide: next, changes: [] };
  const kept = [];
  const removed = [];
  for (const item of pre) {
    if (isRussiaEVisaPreTravelItem(item)) removed.push(item);
    else kept.push(item);
  }
  if (!removed.length) return { guide: next, changes: [] };
  next.categories.pre_travel = kept;
  return {
    guide: next,
    changes: removed.map((item) => ({
      field: 'pre_travel',
      title: item.title,
      before: item,
      after: '(제거 — 한·러 무비자 안내와 모순)',
    })),
  };
}

export function removeChinaLVisaPreTravel(guide) {
  const next = clone(guide);
  const pre = getPreTravel(next);
  if (!pre.length) return { guide: next, changes: [] };
  const kept = [];
  const removed = [];
  for (const item of pre) {
    if (isChinaLVisaPreTravelItem(item)) removed.push(item);
    else kept.push(item);
  }
  if (!removed.length) return { guide: next, changes: [] };
  next.categories.pre_travel = kept;
  return {
    guide: next,
    changes: removed.map((item) => ({
      field: 'pre_travel',
      title: item.title,
      before: item,
      after: '(제거 — 30일 무사증 안내와 모순)',
    })),
  };
}

function normalizeLhasaPermitLines(lines) {
  return lines.map((line) => {
    let out = line.replace(
      /비자\s*발급\s*후,?\s*최소\s*출발\s*20일\s*전/,
      '무사증 입국과 별도로, 출발 최소 20일 전',
    );
    out = out.replace(
      /출발\s*최소\s*20일\s*전부터\s*지정에는/,
      '출발 최소 20일 전에는',
    );
    return out;
  });
}

function isLhasaAdviceCanonical(advice) {
  const text = String(advice || '');
  if (!text.includes(LHASA_ADVICE_HEADER)) return false;
  if (!/30일/.test(text) || !/2028년\s*12월\s*31일/.test(text)) return false;
  if (/1단계:\s*중국\s*관광\s*비자|중국\s*L비자가\s*반드시/.test(text)) return false;
  const ttpHeaders = text.match(/\*\*티벳\s*입경\s*허가서\s*\(TTP\)\*\*/g) || [];
  return ttpHeaders.length === 1;
}

function isUkEtaItem(item) {
  const blob = `${item?.title || ''} ${item?.url || ''} ${item?.cost || ''}`;
  return /ETA/i.test(blob) && (/gov\.uk/i.test(blob) || /영국|UK/i.test(blob));
}

export function replaceEstaFee(guide) {
  const next = clone(guide);
  const changes = [];
  const pre = getPreTravel(next);
  for (const item of pre) {
    if (!isEstaItem(item)) continue;
    const cost = String(item.cost || '');
    if (cost.includes(ESTA_OLD_FEE) && !cost.includes(ESTA_CURRENT_FEE)) {
      const before = cost;
      item.cost = cost.split(ESTA_OLD_FEE).join(ESTA_CURRENT_FEE);
      changes.push({ field: 'pre_travel.cost', title: item.title, before, after: item.cost });
    }
  }
  const visa = next?.categories?.visa;
  if (visa && typeof visa.advice === 'string' && /ESTA/i.test(visa.advice) && visa.advice.includes(ESTA_OLD_FEE)) {
    const before = visa.advice;
    visa.advice = visa.advice.split(ESTA_OLD_FEE).join(ESTA_CURRENT_FEE);
    changes.push({ field: 'visa.advice', before, after: visa.advice });
  }
  return { guide: next, changes };
}

export function replaceUkEtaFee(guide) {
  const next = clone(guide);
  const changes = [];
  const pre = getPreTravel(next);
  for (const item of pre) {
    if (!isUkEtaItem(item)) continue;
    const cost = String(item.cost || '');
    if (cost.includes(UK_ETA_OLD_FEE) && !cost.includes(UK_ETA_CURRENT_FEE)) {
      const before = cost;
      item.cost = cost.split(UK_ETA_OLD_FEE).join(UK_ETA_CURRENT_FEE);
      changes.push({ field: 'pre_travel.cost', title: item.title, before, after: item.cost });
    }
  }
  return { guide: next, changes };
}

export function replaceOutdatedEtias(guide) {
  const next = clone(guide);
  const changes = [];
  const visa = next?.categories?.visa;
  if (visa && typeof visa.advice === 'string' && ETIAS_OUTDATED_RE.test(visa.advice)) {
    const lines = visa.advice.split('\n');
    let replaced = false;
    const out = [];
    for (const line of lines) {
      if (ETIAS_OUTDATED_RE.test(line) && ETIAS_STALE_CLAIM_RE.test(line)) {
        if (!replaced) {
          out.push(ETIAS_STATUS_LINE);
          replaced = true;
        }
        continue;
      }
      out.push(line);
    }
    if (replaced) {
      const before = visa.advice;
      visa.advice = out.join('\n');
      changes.push({ field: 'visa.advice', before, after: visa.advice });
    }
  }
  const pre = getPreTravel(next);
  for (const item of pre) {
    const blob = `${item?.title || ''} ${item?.cost || ''}`;
    if (ETIAS_OUTDATED_RE.test(blob) && ETIAS_STALE_CLAIM_RE.test(blob)) {
      const before = { title: item.title, cost: item.cost };
      item.title = '유럽 ETIAS 공식 안내 (현재 미시행)';
      item.cost = '현재 미시행';
      if (!item.url) item.url = 'https://travel-europe.europa.eu/etias_en';
      changes.push({ field: 'pre_travel', before, after: { title: item.title, cost: item.cost } });
    }
  }
  return { guide: next, changes };
}

function chinaAdviceNeedsPatch(advice) {
  const text = String(advice || '');
  const has30 = /30일/.test(text);
  const has2028 = /2028년\s*12월\s*31일|2028-12-31/.test(text);
  return !(has30 && has2028);
}

function isVisaProcessLine(line) {
  return /비자\s*신청|관광비자|L비자|L 비자|비자신청서비스센터|여행사[를을]?\s*통한 대행|여행사 대행|도착비자 불가|여권용 사진|비자용 사진|비자 신청서|지문 등록/.test(line);
}

function keepUsefulChinaLines(advice) {
  return String(advice || '')
    .split('\n')
    .filter((line) => {
      if (!line.trim()) return false;
      if (/^\*\*[^*]+\*\*$/.test(line.trim())) return false;
      if (isVisaProcessLine(line)) return false;
      if (/무비자|무사증|사증면제/.test(line) && /30일|2025년|2028/.test(line)) return false;
      if (/무비자 체류 혜택/.test(line)) return false;
      return true;
    });
}

export function rewriteChinaMainlandAdvice(slug, advice) {
  const original = String(advice || '');
  if (!chinaAdviceNeedsPatch(original) && slug !== 'lhasa') {
    return { advice: original, changed: false };
  }
  if (slug === 'lhasa') {
    if (isLhasaAdviceCanonical(original)) {
      const normalized = normalizeLhasaPermitLines(original.split('\n')).join('\n');
      return { advice: normalized, changed: normalized !== original };
    }
    if (!LHASA_PERMIT_RE.test(original)) {
      throw new Error('lhasa visa advice is missing Tibet permit guidance');
    }
    const permitBody = normalizeLhasaPermitLines(
      original
        .split('\n')
        .filter((line) => {
          if (/1단계|중국 관광 비자|L비자|2단계 필수/.test(line)) return false;
          if (/^\*\*티벳 입경 허가서 \(TTP\)\*\*$/.test(line.trim())) return false;
          return LHASA_PERMIT_RE.test(line) || /개인이 신청할 수 없|허가서 원본/.test(line);
        }),
    );
    const next = [
      LHASA_ADVICE_HEADER,
      CHINA_VISA_FREE_LINE,
      '- 30일을 넘기거나 무비자 조건에 해당하지 않으면 출발 전 중국 비자가 필요합니다.',
      '- **티벳 입경 허가서 (TTP)**',
      ...permitBody.filter((line) => !/2단계:/.test(line)),
    ].join('\n');
    if (!LHASA_PERMIT_RE.test(next)) {
      throw new Error('lhasa rewrite dropped Tibet permit guidance');
    }
    return { advice: next, changed: next !== original };
  }

  if (!chinaAdviceNeedsPatch(original)) {
    return { advice: original, changed: false };
  }

  if (/30일/.test(original) && /무비자|무사증/.test(original) && !/2028/.test(original)) {
    const next = original
      .replace(/2025년 말 무비자 기한 연장 발표에 따라 현재 유효하게 적용 중/, '2028년 12월 31일까지')
      .replace(/(최대 30일까지 무비자 입국이 가능합니다)\((2028년 12월 31일까지)\)/, '$1($2)');
    if (/2028년 12월 31일/.test(next)) {
      return { advice: next, changed: next !== original };
    }
  }

  const kept = keepUsefulChinaLines(original);
  const passportLine = kept.find((line) => /여권/.test(line) && /유효|6개월|잔여/.test(line))
    || '- 여권 유효기간은 입국일 기준 6개월 이상 남아 있어야 합니다.';
  const extra = kept.filter((line) => line !== passportLine && !/2028/.test(line));
  const next = [
    '**중국 무사증(무비자) 입국 안내**',
    CHINA_VISA_FREE_LINE,
    passportLine.startsWith('-') ? passportLine : `- ${passportLine}`,
    ...extra,
    '- 규정은 바뀔 수 있으므로 출발 전 외교부 해외안전여행 및 주한 중국대사관 공지를 확인하세요.',
  ].join('\n');
  return { advice: next, changed: next !== original };
}

export function patchChinaMainland(slug, guide) {
  if (!CHINA_MAINLAND_PATCH_SLUGS.includes(slug)) {
    return { guide, changes: [] };
  }
  let next = clone(guide);
  const changes = [];
  if (!next.categories) next.categories = {};
  if (!next.categories.visa) next.categories.visa = { url: null, advice: '' };

  const prePatched = removeChinaLVisaPreTravel(next);
  next = prePatched.guide;
  changes.push(...prePatched.changes);

  const before = String(next.categories.visa.advice || '');
  const rewritten = rewriteChinaMainlandAdvice(slug, before);
  if (rewritten.changed) {
    next.categories.visa.advice = rewritten.advice;
    changes.push({ field: 'visa.advice', before, after: rewritten.advice });
  }
  if (slug === 'lhasa' && !LHASA_PERMIT_RE.test(next.categories.visa.advice)) {
    throw new Error('lhasa patch lost Tibet permit guidance');
  }
  return { guide: next, changes };
}

export function patchJudgmentResolved(slug, guide) {
  if (!JUDGMENT_RESOLVED_SLUGS.includes(slug)) {
    return { guide, changes: [] };
  }
  let next = clone(guide);
  if (!next.categories) next.categories = {};
  if (!next.categories.visa) next.categories.visa = { url: null, advice: '' };
  const target =
    slug === 'cape-verde' ? CAPE_VERDE_VISA_ADVICE : RUSSIA_VISA_FREE_ADVICE;
  const before = String(next.categories.visa.advice || '');
  const changes = [];
  if (before.trim() !== target.trim()) {
    next.categories.visa.advice = target;
    changes.push({ field: 'visa.advice', before, after: target, judgmentResolved: true });
  }
  if (slug === 'vladivostok' || slug === 'kamchatka') {
    const prePatched = removeRussiaEVisaPreTravel(next);
    next = prePatched.guide;
    changes.push(...prePatched.changes);
  }
  if (!changes.length) return { guide: next, changes: [] };
  return { guide: next, changes };
}

const STAY_PATCHERS = {
  dubai(advice) {
    return advice.replace(
      /대한민국 여권 소지자:\s*\*\*30일 무료 도착 비자\*\*\s*\(사전 발급 불필요\)/,
      '대한민국 여권 소지자: **90일 무비자 체류** (사전 비자 발급 불필요)',
    );
  },
  'costa-rica'(advice) {
    return advice.replace(
      /최대 90일까지 무비자로 관광 체류가 가능합니다/,
      '최대 180일까지 무비자로 관광 체류가 가능합니다',
    );
  },
  'khao-lak'(advice) {
    return advice.replace(
      /최대 60일\(2024년 7월부터 연장 시행\)간 무비자 입국이 가능합니다/,
      '최대 90일(한·태 비자면제협정)간 무비자 입국이 가능합니다',
    );
  },
  'koh-lipe'(advice) {
    return advice.replace(
      /최대 60일\(2024년 개정 정책\) 무비자 체류 가능/,
      '최대 90일(한·태 비자면제협정) 무비자 체류 가능',
    );
  },
};

export function patchStayDays(slug, guide) {
  const patcher = STAY_PATCHERS[slug];
  if (!patcher) return { guide, changes: [] };
  const next = clone(guide);
  const visa = next?.categories?.visa;
  if (!visa || typeof visa.advice !== 'string') return { guide: next, changes: [] };
  const before = visa.advice;
  const after = patcher(before);
  if (after === before) return { guide: next, changes: [] };
  visa.advice = after;
  return { guide: next, changes: [{ field: 'visa.advice', before, after }] };
}

export function unwrapSaharaGuide(guide, wrapped) {
  if (!wrapped) return { guide, changes: [] };
  return {
    guide,
    changes: [{
      field: 'essential_guide',
      before: 'categories nested under key "0" (화면에서 visa.advice를 읽지 못함)',
      after: 'top-level categories 구조로 펼침. 기존 모로코 90일 무비자 본문 유지',
    }],
  };
}

export function planRowPatch(row) {
  const slug = String(row?.place_id || '').trim();
  const { guide: unwrapped, wrapped } = unwrapGuide(row?.essential_guide);
  if (!unwrapped) {
    return { slug, skipped: true, reason: 'essential_guide 없음', changes: [], nextGuide: null, judgment: false };
  }

  if (JUDGMENT_PENDING_SLUGS.includes(slug)) {
    return {
      slug,
      skipped: true,
      judgment: true,
      reason: '판단 필요(외교부 값 vs 기존 기준)',
      changes: [],
      nextGuide: unwrapped,
      beforeAdvice: getVisaAdvice(unwrapped),
    };
  }

  let next = unwrapped;
  const changes = [];

  if (slug === 'sahara-desert') {
    const unwrapPatch = unwrapSaharaGuide(next, wrapped);
    next = unwrapPatch.guide;
    changes.push(...unwrapPatch.changes);
  }

  if (CHINA_MAINLAND_PATCH_SLUGS.includes(slug)) {
    const patched = patchChinaMainland(slug, next);
    next = patched.guide;
    changes.push(...patched.changes);
  }

  if (ESTA_FEE_CANDIDATE(next)) {
    const patched = replaceEstaFee(next);
    next = patched.guide;
    changes.push(...patched.changes);
  }

  if (UK_ETA_SLUGS.includes(slug)) {
    const patched = replaceUkEtaFee(next);
    next = patched.guide;
    changes.push(...patched.changes);
  }

  if (ETIAS_OUTDATED_SLUGS.includes(slug)) {
    const patched = replaceOutdatedEtias(next);
    next = patched.guide;
    changes.push(...patched.changes);
  }

  if (STAY_AUTO_SLUGS.includes(slug)) {
    const patched = patchStayDays(slug, next);
    next = patched.guide;
    changes.push(...patched.changes);
  }

  if (JUDGMENT_RESOLVED_SLUGS.includes(slug)) {
    const patched = patchJudgmentResolved(slug, next);
    next = patched.guide;
    changes.push(...patched.changes);
  }

  return {
    slug,
    skipped: changes.length === 0,
    judgment: false,
    wrapped,
    changes,
    nextGuide: next,
    beforeAdvice: getVisaAdvice(unwrapped),
    afterAdvice: getVisaAdvice(next),
  };
}

function ESTA_FEE_CANDIDATE(guide) {
  const pre = getPreTravel(guide);
  if (pre.some((item) => isEstaItem(item) && String(item.cost || '').includes(ESTA_OLD_FEE))) return true;
  const advice = getVisaAdvice(guide);
  return /ESTA/i.test(advice) && advice.includes(ESTA_OLD_FEE);
}

export function assertIdempotent(row) {
  const first = planRowPatch(row);
  if (!first.nextGuide) return true;
  const second = planRowPatch({ ...row, essential_guide: first.nextGuide });
  return second.changes.length === 0;
}

export function lhasaPermitPreserved(advice) {
  return LHASA_PERMIT_RE.test(String(advice || ''));
}

export const EMPTY_PLANNER_CREATE_SPEC = {
  bogota: {
    name_ko: '보고타',
    name_en: 'Bogota',
    country: '콜롬비아',
    iso2: 'CO',
    mofaStay: '90일',
    visaAdviceDraft:
      '**필수 준비물**\n- 대한민국 일반여권 소지자 콜롬비아 90일 무비자 체류 가능\n- 여권 잔여 유효기간 6개월 이상 권장\n- 왕복 항공권 및 숙소 예약 확인서를 입국 심사 시 요청받을 수 있음',
  },
  almaty: {
    name_ko: '알마티',
    name_en: 'Almaty',
    country: '카자흐스탄',
    iso2: 'KZ',
    mofaStay: '30일',
    visaAdviceDraft:
      '**카자흐스탄 비자 규정**\n- 대한민국 여권 소지자: 최대 30일 무비자 입국 가능\n- 여권 잔여 유효기간 6개월 이상 필수\n- 별도 사전 비자 없이 입국 가능. 출발 전 외교부 해외안전여행 공지 확인',
  },
  tashkent: {
    name_ko: '타슈켄트',
    name_en: 'Tashkent',
    country: '우즈베키스탄',
    iso2: 'UZ',
    mofaStay: '30일',
    visaAdviceDraft:
      '**우즈베키스탄 비자 규정**\n- 대한민국 일반여권 소지자: 최대 30일 무비자 체류 가능\n- 여권 잔여 유효기간 6개월 이상 필수\n- 출발 전 외교부 해외안전여행 공지 확인',
  },
};
