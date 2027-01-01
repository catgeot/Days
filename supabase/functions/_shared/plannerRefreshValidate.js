import { isToolkitDomesticKoreaPlace } from './toolkitDomesticArrivalAirport.js';

const REQUIRED_CATEGORY_KEYS = [
  'visa',
  'flight',
  'accommodation',
  'connectivity',
  'transport',
  'apps',
  'map_poi',
  'safety',
  'airport_transfer',
];

const LENGTH_DROP_RATIO = 0.6;
const LENGTH_DROP_MIN_PREV = 800;

function asObject(value) {
  if (!value) return null;
  if (typeof value === 'string') {
    try {
      return asObject(JSON.parse(value));
    } catch {
      return null;
    }
  }
  if (Array.isArray(value)) {
    if (value.length === 1 && value[0] && typeof value[0] === 'object') return value[0];
    return null;
  }
  if (typeof value === 'object') {
    if (value['0'] && typeof value['0'] === 'object' && !value.categories) {
      return {
        ...value['0'],
        primary_arrival_airports_iata:
          value.primary_arrival_airports_iata ?? value['0'].primary_arrival_airports_iata,
      };
    }
    return value;
  }
  return null;
}

function categoryHasAdvice(value) {
  if (value == null) return false;
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === 'string') return value.trim().length > 0;
  if (typeof value === 'object') {
    if (typeof value.advice === 'string' && value.advice.trim()) return true;
    if (typeof value.summary === 'string' && value.summary.trim()) return true;
    return false;
  }
  return false;
}

export function plannerGuideTextLength(guide) {
  const obj = asObject(guide);
  if (!obj) return 0;
  return JSON.stringify(obj).length;
}

export function collectPlannerGuideText(guide) {
  const obj = asObject(guide);
  if (!obj) return '';
  const chunks = [];
  const walk = (node) => {
    if (node == null) return;
    if (typeof node === 'string') {
      chunks.push(node);
      return;
    }
    if (Array.isArray(node)) {
      for (const item of node) walk(item);
      return;
    }
    if (typeof node === 'object') {
      for (const value of Object.values(node)) walk(value);
    }
  };
  walk(obj);
  return chunks.join('\n');
}

function parseIsoDate(year, month, day) {
  const y = Number(year);
  const m = Number(month);
  const d = Number(day);
  if (!y || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const iso = `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const ms = Date.parse(`${iso}T00:00:00+09:00`);
  return Number.isFinite(ms) ? iso : null;
}

const DEADLINE_HINT =
  /(까지|까지는|until|through|deadline|expires?|만료|예정|부터\s*유효|valid until|by\s+\d)/i;

export function findPastDeadlineSentences(text, todayIso) {
  const today = String(todayIso || '').slice(0, 10);
  if (!today) return [];
  const hits = [];
  const source = String(text || '');
  const patterns = [
    /(\d{4})-(\d{2})-(\d{2})/g,
    /(\d{4})년\s*(\d{1,2})월\s*(\d{1,2})일/g,
    /(\d{4})\.\s*(\d{1,2})\.\s*(\d{1,2})/g,
  ];
  for (const re of patterns) {
    for (const match of source.matchAll(re)) {
      const iso = parseIsoDate(match[1], match[2], match[3]);
      if (!iso || iso >= today) continue;
      const start = Math.max(0, match.index - 24);
      const end = Math.min(source.length, match.index + match[0].length + 24);
      const window = source.slice(start, end);
      if (DEADLINE_HINT.test(window)) {
        hits.push({ date: iso, snippet: window.replace(/\s+/g, ' ').trim() });
      }
    }
  }

  const monthOnly = /(\d{4})년\s*(\d{1,2})월(?!\s*\d{1,2}\s*일)/g;
  const todayYm = today.slice(0, 7);
  for (const match of source.matchAll(monthOnly)) {
    const y = Number(match[1]);
    const m = Number(match[2]);
    if (!y || m < 1 || m > 12) continue;
    const ym = `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}`;
    if (ym >= todayYm) continue;
    const start = Math.max(0, match.index - 24);
    const end = Math.min(source.length, match.index + match[0].length + 24);
    const window = source.slice(start, end);
    if (DEADLINE_HINT.test(window)) {
      hits.push({ date: `${ym}-01`, snippet: window.replace(/\s+/g, ' ').trim() });
    }
  }

  return hits;
}

const TRAVEL_PLANNED_EXEMPT =
  /(출국|출발|도착|여행|방문|귀국)\s*예정|planned\s+trip|scheduled\s+flight/i;

const KO_ROLLOUT_PLANNED =
  /(도입|시행|적용|개시|운영|시작)\s*예정|예정\s*확인|(ETIAS|ETA|ESTA|K-ETA|TDAC)[^\n]{0,24}예정/i;

const EN_ROLLOUT_YEAR_PATTERNS = [
  /expected\s+in\s+(20\d{2})/i,
  /planned\s+for\s+(20\d{2})/i,
  /scheduled\s+for\s+(20\d{2})/i,
  /due\s+in\s+(20\d{2})/i,
  /to\s+be\s+introduced\s+in\s+(20\d{2})/i,
  /to\s+be\s+implemented\s+in\s+(20\d{2})/i,
  /launching\s+in\s+(20\d{2})/i,
];

const KO_YEAR_TOKEN = /(20\d{2})\s*년/g;
const EN_YEAR_CONTEXT = /\b(?:in|for)\s+(20\d{2})\b/gi;

export function findStalePlannedYearLines(text, todayIso) {
  const today = String(todayIso || '').slice(0, 10);
  if (!today) return [];
  const currentYear = Number(today.slice(0, 4));
  if (!Number.isFinite(currentYear)) return [];
  const hits = [];
  const source = String(text || '');

  const inspectLine = (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    if (/(부터\s*시행|시행됐|시행되었|has applied since|applied since)/i.test(trimmed) && !KO_ROLLOUT_PLANNED.test(trimmed)) {
      return;
    }
    for (const enRe of EN_ROLLOUT_YEAR_PATTERNS) {
      const enMatch = trimmed.match(enRe);
      if (!enMatch) continue;
      const yearFromEn = Number(enMatch[1]);
      if (yearFromEn < currentYear) {
        hits.push({ year: yearFromEn, snippet: trimmed });
      }
      return;
    }
    let hasPastYear = false;
    let pastYear = null;
    for (const match of trimmed.matchAll(KO_YEAR_TOKEN)) {
      const y = Number(match[1]);
      if (y < currentYear) {
        hasPastYear = true;
        pastYear = y;
        break;
      }
    }
    if (!hasPastYear) {
      for (const match of trimmed.matchAll(EN_YEAR_CONTEXT)) {
        const y = Number(match[1]);
        if (y < currentYear) {
          hasPastYear = true;
          pastYear = y;
          break;
        }
      }
    }
    if (!hasPastYear || pastYear == null) return;
    if (TRAVEL_PLANNED_EXEMPT.test(trimmed)) return;
    if (!KO_ROLLOUT_PLANNED.test(trimmed)) return;
    hits.push({ year: pastYear, snippet: trimmed });
  };

  for (const line of source.split('\n')) inspectLine(line);
  return hits;
}

const TH_ENTRY_TARGETS = [
  /TDAC/gi,
  /디지털\s*입국\s*카드/gi,
  /디지털입국카드/gi,
  /입국\s*신고서/gi,
  /온라인\s*입국\s*신고/gi,
  /digital\s+arrival\s+card/gi,
  /arrival\s+(?:card|form)/gi,
  /online\s+arrival\s+form/gi,
  /Thailand\s+Digital\s+Arrival\s+Card/gi,
];

const TH_EXEMPT_NEGATIVE =
  /면제가\s*아니|면제가\s*아님|면제되지\s*않|면제\s*대상이\s*아니|not\s+exempt|is\s+not\s+exempt|no\s+exemption|not\s+waived/i;

const TH_EXEMPT_POSITIVE =
  /면제됨|면제입니다|면제예요|면제(?!가)|필요\s*없|작성하지\s*않아도|제출하지\s*않아도|안\s*해도\s*됨|waived|waiver|not\s+required|not\s+needed|need\s+not\s+submit|exempt(?:ion)?/i;

const TH_TARGET_WINDOW = 40;

export function findThailandTdacExemptionClaims(text) {
  const hits = [];
  for (const line of String(text || '').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    let rejected = false;
    for (const targetRe of TH_ENTRY_TARGETS) {
      if (rejected) break;
      const targetMatcher = new RegExp(targetRe.source, targetRe.flags);
      for (const match of trimmed.matchAll(targetMatcher)) {
        const start = Math.max(0, match.index - TH_TARGET_WINDOW);
        const end = Math.min(trimmed.length, match.index + match[0].length + TH_TARGET_WINDOW);
        const window = trimmed.slice(start, end);
        if (TH_EXEMPT_NEGATIVE.test(window) || TH_EXEMPT_NEGATIVE.test(trimmed)) continue;
        const positiveInWindow = TH_EXEMPT_POSITIVE.test(window);
        const positiveLooksLikeNegation =
          positiveInWindow &&
          /\bnot\s+required\b/i.test(window) &&
          /required|의무|필수|must|submit/i.test(window);
        if (positiveInWindow && !positiveLooksLikeNegation) {
          hits.push({ snippet: trimmed });
          rejected = true;
          break;
        }
      }
    }
  }
  return hits;
}

function resolvePlannerRefreshCountryIso2(countryEntry, countryIso2) {
  const explicit = String(countryIso2 || '').trim();
  if (explicit) return explicit.toUpperCase();
  const row =
    countryEntry?.row && typeof countryEntry.row === 'object' ? countryEntry.row : countryEntry;
  const fromRow = row?.country_iso2;
  if (fromRow) return String(fromRow).trim().toUpperCase();
  return null;
}

function pickRollingWindowStayDay(firstDay, secondDay) {
  if (firstDay > secondDay) return secondDay;
  if (secondDay > firstDay) return firstDay;
  return firstDay;
}

function parseOfficialStayDays(term) {
  const text = String(term || '').trim();
  if (!text) return null;

  const enWithin = text.match(/(\d+)\s*-?\s*days?\s+within\s+(\d+)\s*-?\s*days?/i);
  if (enWithin) return Number(enWithin[1]);

  const enAny = text.match(
    /(?:up\s+to\s+)?(\d+)\s*-?\s*days?\s+in\s+any\s+(\d+)\s*-?\s*days?/i,
  );
  if (enAny) return Number(enAny[1]);

  const dayMatches = [...text.matchAll(/(\d+)\s*일(?:간)?/g)];
  if (dayMatches.length >= 2) {
    const spanEnd = dayMatches[1].index + dayMatches[1][0].length;
    const span = text.slice(dayMatches[0].index, spanEnd);
    if (isRollingWindowSpan(span)) {
      return pickRollingWindowStayDay(Number(dayMatches[0][1]), Number(dayMatches[1][1]));
    }
  }

  const monthDay = text.match(/(\d+)\s*개월[\s\S]{0,40}?(\d+)\s*일(?:간)?/);
  if (monthDay && isRollingWindowSpan(monthDay[0])) return Number(monthDay[2]);

  const stay = text.match(/(\d+)\s*일간/) || text.match(/(\d+)\s*days?\b/i);
  if (stay) return Number(stay[1]);
  const match = text.match(/(\d+)\s*(일|days?)/i);
  return match ? Number(match[1]) : null;
}

const VISA_STAY_CONTEXT = /무사증|무비자|비자|체류|visa[-\s]?free|사증면제/i;

function collectVisaCategoryAdvice(guide) {
  const obj = asObject(guide);
  const visa = obj?.categories?.visa;
  if (!visa) return '';
  if (typeof visa === 'string') return visa.trim();
  if (typeof visa === 'object' && typeof visa.advice === 'string') return visa.advice.trim();
  return '';
}

export function buildVisaStayScanText(guide) {
  const parts = [];
  const seen = new Set();
  const pushLine = (line) => {
    const trimmed = String(line || '').trim();
    if (!trimmed || seen.has(trimmed)) return;
    seen.add(trimmed);
    parts.push(trimmed);
  };
  const visaAdvice = collectVisaCategoryAdvice(guide);
  if (visaAdvice) pushLine(visaAdvice);
  const full = collectPlannerGuideText(guide);
  for (const line of full.split('\n')) {
    const trimmed = line.trim();
    if (trimmed && VISA_STAY_CONTEXT.test(trimmed)) pushLine(trimmed);
  }
  return parts.join('\n');
}

function isRollingWindowSpan(span) {
  return /(?:중|이내|(?<!이)내|기간\s*내|동안|까지|최근|within|in\s+any)/i.test(span);
}

function pickVisaFreeDayAfterKeywordMatch(trimmed, match) {
  const firstDay = Number(match[1]);
  const local = match[0];
  const dayTok = local.match(/(\d+)\s*(?:일(?:간)?|days?)/i);
  if (!dayTok) return firstDay;
  const afterFirstIdx = match.index + local.indexOf(dayTok[0]) + dayTok[0].length;
  const tail = trimmed.slice(afterFirstIdx);
  const rest = tail.match(/(\d+)\s*(?:일(?:간)?|days?)/i);
  if (!rest) return firstDay;
  const secondDay = Number(rest[1]);
  const throughSecond = tail.slice(0, rest.index + rest[0].length);
  const rolling =
    isRollingWindowSpan(throughSecond) || /\.\.\.|…/.test(throughSecond);
  if (!rolling) return firstDay;
  if (firstDay > secondDay) return secondDay;
  if (secondDay > firstDay) return firstDay;
  return firstDay;
}

function isElectronicVisaStayDay(line, match) {
  const idx = match.index ?? 0;
  const slice = line.slice(idx, Math.min(line.length, idx + 80));
  const evIdx = slice.search(/(?:전자비자|e-?\s*visa)/i);
  if (evIdx < 0) return false;
  const beforeEv = slice.slice(0, evIdx);
  return !/(?:무비자|무사증|visa[-\s]?free|사증면제)/i.test(beforeEv);
}

function addVisaFreeDay(line, days, match, dayNum) {
  if (isElectronicVisaStayDay(line, match)) return;
  days.add(dayNum);
}

function addVisaFreeDaysFromLine(line, days) {
  const trimmed = String(line || '').trim();
  if (!trimmed) return;

  for (const match of trimmed.matchAll(/(\d+)\s*days?\s+within\s+(\d+)\s*-?\s*days?/gi)) {
    addVisaFreeDay(trimmed, days, match, Number(match[1]));
  }
  for (const match of trimmed.matchAll(/(\d+)\s*days?\s+in\s+any\s+(\d+)\s*-?\s*day/gi)) {
    addVisaFreeDay(trimmed, days, match, Number(match[1]));
  }
  for (const match of trimmed.matchAll(/(\d+)\s*-?\s*days?\s+visa[-\s]?free/gi)) {
    addVisaFreeDay(trimmed, days, match, Number(match[1]));
  }

  const afterKeyword = [
    /무비자[^\d\n]{0,12}(\d+)\s*일(?:간)?/g,
    /무사증[^\d\n]{0,12}(\d+)\s*일(?:간)?/g,
    /visa[-\s]?free[^\d\n]{0,16}(\d+)\s*days?/gi,
    /사증면제[^\d\n]{0,12}(\d+)\s*일(?:간)?/g,
  ];
  for (const re of afterKeyword) {
    for (const match of trimmed.matchAll(re)) {
      addVisaFreeDay(trimmed, days, match, pickVisaFreeDayAfterKeywordMatch(trimmed, match));
    }
  }

  const beforeKeywords = [/무비자/i, /무사증/i, /visa[-\s]?free/i];
  for (const kw of beforeKeywords) {
    const hit = kw.exec(trimmed);
    if (!hit) continue;
    const before = trimmed.slice(0, hit.index);
    const dayHits = [...before.matchAll(/(\d+)\s*일(?:간)?/g)];
    if (!dayHits.length) continue;
    const span = before.slice(dayHits[0].index);
    const lastHit = dayHits[dayHits.length - 1];
    const synthetic = { index: lastHit.index };
    if (dayHits.length >= 2 && isRollingWindowSpan(span)) {
      addVisaFreeDay(trimmed, days, synthetic, Number(lastHit[1]));
    } else {
      addVisaFreeDay(trimmed, days, synthetic, Number(lastHit[1]));
    }
  }

  if (VISA_STAY_CONTEXT.test(trimmed)) {
    for (const match of trimmed.matchAll(/최대\s*(\d+)\s*일/g)) {
      addVisaFreeDay(trimmed, days, match, Number(match[1]));
    }
  }
}

function collectVisaFreeDays(guide) {
  const days = new Set();
  const source = buildVisaStayScanText(guide);
  if (!source) return [];
  for (const line of source.split('\n')) addVisaFreeDaysFromLine(line, days);
  return [...days].filter((n) => Number.isFinite(n) && n > 0);
}

function collectVisaFreeDaysByLine(guide) {
  const source = buildVisaStayScanText(guide);
  if (!source) return [];
  const entries = [];
  for (const line of source.split('\n')) {
    const days = new Set();
    addVisaFreeDaysFromLine(line, days);
    const list = [...days].filter((n) => Number.isFinite(n) && n > 0);
    if (list.length) entries.push({ line, days: list });
  }
  return entries;
}

function normalizePlaceSlug(slug) {
  return String(slug || '')
    .trim()
    .toLowerCase();
}

function isGuamCnmiPlaceSlug(slug) {
  const s = normalizePlaceSlug(slug);
  if (!s) return false;
  if (s === 'guam' || s.startsWith('guam-') || /^guam[a-z0-9]/.test(s)) return true;
  if (s === 'saipan' || s.startsWith('saipan-') || /^saipan[a-z0-9]/.test(s)) return true;
  return false;
}

function isPhuQuocPlaceSlug(slug) {
  return normalizePlaceSlug(slug) === 'phu-quoc';
}

function lineHasEstaConditionalVisaFree90(line) {
  const text = String(line || '');
  if (!/(?:ESTA|@ESTA@|전자여행허가)/i.test(text)) return false;
  if (!/(?:90\s*일|90\s*days?|최대\s*90)/i.test(text)) return false;
  return /(?:발급|소지|신청|권장|with|if|시:|경우|through|G-CNMI|VWP|승인|받아|허가|사전|approval|approved|authorization)/i.test(
    text,
  );
}

function lineHasPhuQuocIslandVisaFree30(line) {
  const text = String(line || '');
  if (!/(?:30\s*일|30\s*days?|최대\s*30)/i.test(text)) return false;
  if (!/(?:푸꾸옥|phu\s*quoc)/i.test(text)) return false;
  return /(?:직항|섬\s*내|섬내|섬\s*안|섬에만|within\s+the\s+island|on\s+the\s+island)/i.test(text);
}

function isAllowedVisaFreeDay(day, line, officialDays, placeSlug) {
  if (officialDays != null && day === officialDays) return true;
  if (isGuamCnmiPlaceSlug(placeSlug) && day === 90 && lineHasEstaConditionalVisaFree90(line)) {
    return true;
  }
  if (isPhuQuocPlaceSlug(placeSlug) && day === 30 && lineHasPhuQuocIslandVisaFree30(line)) {
    return true;
  }
  return false;
}

export function findOfficialEntryConflicts(guide, countryEntry, placeSlug = null) {
  const row = countryEntry?.row && typeof countryEntry.row === 'object' ? countryEntry.row : countryEntry;
  if (!row || typeof row !== 'object') return [];
  if (row.visa_listed !== true || !row.visa_status || row.visa_status === 'unknown') return [];

  const text = collectPlannerGuideText(guide);
  const conflicts = [];
  const officialDays = parseOfficialStayDays(row.gnrl_pspt_visa_cn);
  const byLine = collectVisaFreeDaysByLine(guide);

  if (row.visa_status === 'exempt' && officialDays && byLine.length) {
    for (const { line, days: lineDays } of byLine) {
      for (const days of lineDays) {
        if (!isAllowedVisaFreeDay(days, line, officialDays, placeSlug)) {
          conflicts.push(`visa-free days ${days} != official ${officialDays}`);
        }
      }
    }
  }

  const bodyDays = collectVisaFreeDays(guide);
  if (row.visa_status === 'not_exempt' && bodyDays.length) {
    conflicts.push('body claims visa-free stay but official status is not_exempt');
  }

  if (row.visa_status === 'exempt') {
    const claimsRequired =
      /(비자\s*(필수|필요)|visa required|must obtain a visa)/i.test(text) &&
      !/(사증면제|무비자|visa[-\s]?free|visa exemption)/i.test(text);
    if (claimsRequired) conflicts.push('body says visa required but official status is exempt');
  }

  return conflicts;
}

/**
 * @param {Record<string, unknown> | { row?: Record<string, unknown> } | null} [args.countryEntry]
 * @param {string | null} [args.countryIso2]
 * @param {boolean} [args.countryEntryLookupFailed]
 */
export function validatePlannerRefreshGuide({
  nextGuide,
  previousGuide = null,
  todayIso,
  countryEntry = null,
  countryIso2 = null,
  countryEntryLookupFailed = false,
  placeSlug = null,
} = {}) {
  const errors = [];
  if (countryEntryLookupFailed) {
    errors.push('official entry lookup failed (fail-closed)');
  }
  const raw = nextGuide;
  if (Array.isArray(raw) || (raw && typeof raw === 'object' && raw['0'] && !raw.categories)) {
    errors.push('guide shape is wrapped array or {"0": ...}');
  }
  const guide = asObject(raw);
  if (!guide) {
    return { ok: false, errors: ['guide missing or unreadable'], checks: {} };
  }

  if (!Array.isArray(guide.journey_timeline) || guide.journey_timeline.length === 0) {
    errors.push('journey_timeline missing');
  }
  const cats = guide.categories;
  if (!cats || typeof cats !== 'object' || Array.isArray(cats)) {
    errors.push('categories missing');
  } else {
    for (const key of REQUIRED_CATEGORY_KEYS) {
      if (!categoryHasAdvice(cats[key])) errors.push(`required field missing: ${key}`);
    }
  }

  const prevLen = plannerGuideTextLength(previousGuide);
  const nextLen = plannerGuideTextLength(guide);
  if (prevLen >= LENGTH_DROP_MIN_PREV && nextLen < Math.floor(prevLen * LENGTH_DROP_RATIO)) {
    errors.push(`body length dropped sharply: ${prevLen} -> ${nextLen}`);
  }

  const guideText = collectPlannerGuideText(guide);
  const past = findPastDeadlineSentences(guideText, todayIso);
  if (past.length) {
    errors.push(`past deadline sentence: ${past[0].date}`);
  }

  const stalePlanned = findStalePlannedYearLines(guideText, todayIso);
  if (stalePlanned.length) {
    errors.push(`stale planned year: ${stalePlanned[0].year}`);
  }

  const iso2 = resolvePlannerRefreshCountryIso2(countryEntry, countryIso2);
  if (iso2 === 'TH') {
    const tdacClaims = findThailandTdacExemptionClaims(guideText);
    if (tdacClaims.length) errors.push('thailand tdac exemption claim');
  }

  const conflicts = findOfficialEntryConflicts(guide, countryEntry, placeSlug);
  if (conflicts.length) errors.push(`official entry conflict: ${conflicts[0]}`);

  const etiasProblems = findEtiasRefreshProblems(guide);
  if (etiasProblems.length) errors.push(etiasProblems[0]);

  const estaVisaProblems = findEstaCalledVisaProblems(guide);
  if (estaVisaProblems.length) errors.push(estaVisaProblems[0]);

  const jejuProblems = findJejuRefreshProblems(guide, placeSlug);
  if (jejuProblems.length) errors.push(jejuProblems[0]);

  const dokdoProblems = findUlleungDokdoRefreshProblems(guide, placeSlug);
  if (dokdoProblems.length) errors.push(dokdoProblems[0]);

  const ferryHostProblems = findDomesticNewRowFerryHostProblems(
    previousGuide,
    guide,
    placeSlug,
    iso2,
  );
  if (ferryHostProblems.length) errors.push(ferryHostProblems[0]);

  const nonJejuJejuCopyProblems = findNonJejuDomesticJejuCopyProblems(guide, placeSlug, iso2);
  if (nonJejuJejuCopyProblems.length) errors.push(nonJejuJejuCopyProblems[0]);

  const ferryScopeProblems = findFerryBookingScopeProblems(guide);
  if (ferryScopeProblems.length) errors.push(ferryScopeProblems[0]);

  const lostDetails = findLostPlannerRefreshDetails(previousGuide, guide, placeSlug);
  if (lostDetails.length) errors.push(lostDetails[0]);

  return {
    ok: errors.length === 0,
    errors,
    checks: {
      requiredFields: REQUIRED_CATEGORY_KEYS,
      previousLength: prevLen,
      nextLength: nextLen,
      pastDeadlines: past,
      stalePlannedYears: stalePlanned,
      thailandTdacClaims: iso2 === 'TH' ? findThailandTdacExemptionClaims(guideText) : [],
      entryConflicts: conflicts,
      etiasProblems,
      estaVisaProblems,
      jejuProblems,
      dokdoProblems,
      ferryHostProblems,
      nonJejuJejuCopyProblems,
      ferryScopeProblems,
      lostDetails,
    },
  };
}

function ferryBookingHasUsableContent(guide) {
  const ferry = asObject(guide)?.categories?.ferry_booking;
  if (categoryHasAdvice(ferry)) return true;
  if (ferry && typeof ferry === 'object' && typeof ferry.url === 'string' && ferry.url.trim()) {
    return true;
  }
  return false;
}

function ferryBookingUrl(guide) {
  const ferry = asObject(guide)?.categories?.ferry_booking;
  if (ferry && typeof ferry === 'object' && typeof ferry.url === 'string') {
    return ferry.url.trim();
  }
  return '';
}

function urlHost(url) {
  const raw = String(url || '').trim();
  if (!raw) return '';
  try {
    return new URL(raw).host.toLowerCase();
  } catch {
    return '';
  }
}

// Official domestic island ferry booking hosts. Jeju prod row uses www.seaferry.co.kr.
export const DOMESTIC_ISLAND_FERRY_BOOKING_HOSTS = Object.freeze([
  'island.haewoon.co.kr',
  'www.seaferry.co.kr',
]);

function isDomesticPlannerRefreshPlace(placeSlug, countryIso2) {
  const iso2 = String(countryIso2 || '')
    .trim()
    .toUpperCase();
  if (iso2 && iso2 !== 'KR') return false;
  if (iso2 === 'KR') return true;
  return isToolkitDomesticKoreaPlace('', null, placeSlug);
}

function findDomesticNewRowFerryHostProblems(previousGuide, nextGuide, placeSlug, countryIso2) {
  if (previousGuide) return [];
  if (!isDomesticPlannerRefreshPlace(placeSlug, countryIso2)) return [];
  const nextUrl = ferryBookingUrl(nextGuide);
  if (!nextUrl) return [];
  const host = urlHost(nextUrl);
  if (host && DOMESTIC_ISLAND_FERRY_BOOKING_HOSTS.includes(host)) return [];
  return ['domestic ferry_booking url host not in official booking allowlist'];
}

const NON_JEJU_JEJU_COPY =
  /제주\s*직항|제주\s*무사증|nonstop\s+Jeju|Jeju\s+visa[-\s]?waiver|Jeju\s+direct(?:\s+arrival|\s+flight)?/i;

function findNonJejuDomesticJejuCopyProblems(guide, placeSlug, countryIso2) {
  const text = collectPlannerGuideText(guide);
  if (isJejuPlannerPlace(placeSlug, text)) return [];
  if (!isDomesticPlannerRefreshPlace(placeSlug, countryIso2)) return [];
  if (NON_JEJU_JEJU_COPY.test(text)) {
    return ['non-jeju domestic body contains Jeju direct-arrival or visa-waiver wording'];
  }
  return [];
}

const FERRY_BOOKING_OUT_OF_SCOPE = /갯배|예약\s*없이/;

function findFerryBookingScopeProblems(guide) {
  const ferry = asObject(guide)?.categories?.ferry_booking;
  const blob = `${categoryAdviceText(ferry)}\n${ferryBookingUrl(guide)}`;
  if (FERRY_BOOKING_OUT_OF_SCOPE.test(blob)) {
    return ['ferry_booking describes 갯배 or boarding without reservation'];
  }
  return [];
}

const JEJU_VISA_WAIVER_EXCLUSION =
  /무사증.{0,48}제외|제외.{0,24}(국가|국적)|visa[-\s]?waiver.{0,48}exclu|exclu(?:ded|sion).{0,40}(?:countr|national)/i;

const KETA_MENTION = /K-ETA|KETA/i;

const JEJU_EXCLUSION_LIST_NOISE =
  /^(?:\d+\s*개국|법무부|장관|지정|국민|등|및|the|and|or|for|example|countries?)$/i;

const JEJU_EXCLUSION_NAME_MIN = 5;
const JEJU_EXCLUSION_RETAIN_RATIO = 0.6;

function primaryArrivalIataCodes(guide) {
  const raw = asObject(guide)?.primary_arrival_airports_iata;
  if (!Array.isArray(raw)) return [];
  return raw
    .map((code) => String(code || '').trim().toUpperCase())
    .filter((code) => /^[A-Z]{3}$/.test(code));
}

function extractJejuExclusionCountryNames(text) {
  const source = String(text || '');
  if (!JEJU_VISA_WAIVER_EXCLUSION.test(source)) return [];
  const names = new Set();
  for (const match of source.matchAll(/\(([^)]{30,})\)/g)) {
    const inner = match[1];
    if (!/[,，、]/.test(inner)) continue;
    const parts = inner.split(/[,，、]/);
    if (parts.length < JEJU_EXCLUSION_NAME_MIN) continue;
    for (const part of parts) {
      const token = part.trim().replace(/^[\d.]+\s*/, '');
      if (token.length < 2 || JEJU_EXCLUSION_LIST_NOISE.test(token)) continue;
      if (/^\d+$/.test(token)) continue;
      names.add(token);
    }
  }
  return [...names];
}

function countRetainedListedNames(names, text) {
  const hay = String(text || '');
  let kept = 0;
  for (const name of names) {
    if (hay.includes(name)) kept += 1;
  }
  return kept;
}

const ETIAS_NOT_YET_OPERATIONAL =
  /시행\s*전|미시행|아직\s*시행|신청(?:을)?\s*받지|신청할\s*수\s*없|not\s+yet\s+in\s+operation|not\s+being\s+collected|no\s+applications/i;

const ETIAS_FUTURE_OR_CHECK_ONLY =
  /시행\s*예정|도입\s*예정|시행\s*여부|도입\s*시\s*필수\s*확인|공식\s*(?:확인|안내|사이트)|check\s+(?:whether|before|official)|when\s+it\s+(?:is\s+)?(?:introduced|launched|operational)|several\s+months\s+prior|expected\s+(?:to|in)|planned\s+for/i;

function lineClaimsEtiasAlreadyRequired(line) {
  const text = String(line || '');
  if (!/ETIAS/i.test(text)) return false;
  if (ETIAS_NOT_YET_OPERATIONAL.test(text)) return false;
  if (/필수\s*확인|신청\s*여부|check\s+before|verify\s+before|whether\s+.+\s+required/i.test(text)) return false;
  if (ETIAS_FUTURE_OR_CHECK_ONLY.test(text) && !/(?:필수|필요|의무|mandatory|required\s+for|must\s+apply)/i.test(text)) {
    return false;
  }
  if (/ETIAS[^\n]{0,120}(?:필수|필요|의무|mandatory|required)/i.test(text)) return true;
  if (/(?:지금|현재|right\s+now)\s+[^\n]{0,40}ETIAS|ETIAS[^\n]{0,60}(?:지금|now)\s+(?:apply|신청)/i.test(text)) {
    return true;
  }
  if (/ETIAS[^\n]{0,100}(?:신청|apply).{0,40}(?:필수|필요|required|must)/i.test(text)) return true;
  if (/(?:신청|apply)\s+(?:필수|필요|required|now)[^\n]{0,50}ETIAS/i.test(text)) return true;
  return false;
}

function splitPlannerSentences(text) {
  return String(text || '')
    .split(/(?<=[\n.!?。])\s+/)
    .map((part) => part.trim())
    .filter(Boolean);
}

function firstWrongEtiasEuroAmount(text) {
  for (const match of String(text || '').matchAll(/(?:€|EUR\s*)(\d+)/gi)) {
    const amount = Number(match[1]);
    if (Number.isFinite(amount) && amount !== 20) return amount;
  }
  return null;
}

function scanEtiasFeesAfterMentionInParagraphs(text, problems) {
  for (const paragraph of String(text || '').split(/\n\s*\n/)) {
    const sentences = splitPlannerSentences(paragraph);
    let seenEtias = false;
    for (const sentence of sentences) {
      if (/ETIAS/i.test(sentence)) seenEtias = true;
      if (!seenEtias) continue;
      const amount = firstWrongEtiasEuroAmount(sentence);
      if (amount != null) {
        problems.push(`ETIAS fee €${amount} != official €20`);
        return;
      }
    }
  }
}

function categoryAdviceText(value) {
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object' && typeof value.advice === 'string') return value.advice;
  return '';
}

function findEtiasRefreshProblems(guide) {
  const problems = [];
  const scanSameSentenceFees = (chunk) => {
    if (!chunk || !/ETIAS/i.test(chunk)) return;
    for (const piece of splitPlannerSentences(chunk)) {
      if (!/ETIAS/i.test(piece)) continue;
      const amount = firstWrongEtiasEuroAmount(piece);
      if (amount != null) {
        problems.push(`ETIAS fee €${amount} != official €20`);
        return;
      }
    }
  };
  const scanOperationChunk = (chunk) => {
    if (!chunk || !/ETIAS/i.test(chunk)) return;
    for (const line of String(chunk).split('\n')) {
      if (lineClaimsEtiasAlreadyRequired(line)) {
        problems.push('ETIAS described as required or apply-now while not in operation');
        return;
      }
    }
  };
  const guideObject = asObject(guide);
  const guideText = collectPlannerGuideText(guideObject);
  scanSameSentenceFees(guideText);
  if (!problems.length) scanOperationChunk(guideText);
  const cats = guideObject?.categories;
  if (cats && typeof cats === 'object' && !Array.isArray(cats)) {
    const preTravel = cats.pre_travel;
    if (Array.isArray(preTravel)) {
      for (const item of preTravel) {
        if (!item || typeof item !== 'object') continue;
        const blob = `${item.title || ''}\n${item.cost || ''}\n${item.body || ''}`;
        if (!/ETIAS/i.test(blob)) continue;
        if (!problems.length) {
          const amount = firstWrongEtiasEuroAmount(blob);
          if (amount != null) problems.push(`ETIAS fee €${amount} != official €20`);
        }
        if (!problems.length) scanOperationChunk(blob);
      }
    }
    if (!problems.length) {
      for (const [key, value] of Object.entries(cats)) {
        if (key === 'transport' || key === 'pre_travel') continue;
        scanEtiasFeesAfterMentionInParagraphs(categoryAdviceText(value), problems);
        if (problems.length) break;
      }
    }
  }
  return problems;
}

const ESTA_CALLED_VISA = /ESTA\s*비자|ESTA\s+visa/i;

function findEstaCalledVisaProblems(guide) {
  const text = collectPlannerGuideText(guide);
  if (ESTA_CALLED_VISA.test(text)) return ['ESTA described as a visa'];
  return [];
}

// Official Jeju visa-waiver exclusion list (23). Confirmed 2027-01-01.
// 법무부고시 제2022-189호: https://www.moj.go.kr/bbs/moj/184/559746/artclView.do
// 출입국 보도자료 붙임2: https://www.immigration.go.kr/bbs/immigration/214/444519/download.do
export const JEJU_OFFICIAL_EXCLUSION_COUNTRIES = [
  { id: 'iran', aliases: ['이란', 'Iran'] },
  { id: 'sudan', aliases: ['수단', 'Sudan'] },
  { id: 'syria', aliases: ['시리아', 'Syria'] },
  { id: 'cuba', aliases: ['쿠바', 'Cuba'] },
  { id: 'kosovo', aliases: ['코소보', '코소모', 'Kosovo'] },
  { id: 'palestine', aliases: ['팔레스타인', 'Palestine'] },
  { id: 'afghanistan', aliases: ['아프가니스탄', 'Afghanistan'] },
  { id: 'iraq', aliases: ['이라크', 'Iraq'] },
  { id: 'ghana', aliases: ['가나', 'Ghana'] },
  { id: 'nigeria', aliases: ['나이지리아', 'Nigeria'] },
  { id: 'yemen', aliases: ['예멘', '예맨', 'Yemen'] },
  { id: 'egypt', aliases: ['이집트', 'Egypt'] },
  { id: 'gambia', aliases: ['감비아', 'Gambia'] },
  { id: 'senegal', aliases: ['세네갈', 'Senegal'] },
  { id: 'bangladesh', aliases: ['방글라데시', 'Bangladesh'] },
  { id: 'kyrgyz', aliases: ['키르키즈', '키르기즈', '키르기스스탄', 'Kyrgyzstan', 'Kyrgyz'] },
  { id: 'pakistan', aliases: ['파키스탄', 'Pakistan'] },
  { id: 'somalia', aliases: ['소말리아', 'Somalia'] },
  { id: 'uzbekistan', aliases: ['우즈베키스탄', 'Uzbekistan'] },
  { id: 'nepal', aliases: ['네팔', 'Nepal'] },
  { id: 'cameroon', aliases: ['카메룬', 'Cameroon'] },
  { id: 'sri-lanka', aliases: ['스리랑카', 'Sri Lanka'] },
  { id: 'myanmar', aliases: ['미얀마', 'Myanmar'] },
];

export function listJejuOfficialExclusionCountryNames(locale = 'ko') {
  const english = locale === 'en';
  return JEJU_OFFICIAL_EXCLUSION_COUNTRIES.map((country) => {
    const picked = country.aliases.find((alias) =>
      english ? /^[A-Za-z]/.test(alias) : !/^[A-Za-z]/.test(alias),
    );
    return picked || country.aliases[0];
  });
}

const JEJU_EXCLUSION_IMPOSTORS = [
  '북마케도니아',
  '마케도니아',
  '중앙아프리카공화국',
  'North Macedonia',
  'Macedonia',
  'Central African Republic',
];

function aliasPattern(alias) {
  const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (/^[A-Za-z]/.test(alias)) return new RegExp(`\\b${escaped}\\b`, 'i');
  return new RegExp(escaped);
}

function collectOfficialJejuExclusionIds(text) {
  const source = String(text || '');
  const found = new Set();
  for (const country of JEJU_OFFICIAL_EXCLUSION_COUNTRIES) {
    const aliases = [...country.aliases].sort((a, b) => b.length - a.length);
    if (aliases.some((alias) => aliasPattern(alias).test(source))) found.add(country.id);
  }
  return found;
}

function collectJejuExclusionImpostors(text) {
  const source = String(text || '');
  return JEJU_EXCLUSION_IMPOSTORS.filter((name) => aliasPattern(name).test(source));
}

function officialIdForJejuExclusionToken(token) {
  const raw = String(token || '').trim();
  if (!raw) return null;
  for (const country of JEJU_OFFICIAL_EXCLUSION_COUNTRIES) {
    if (country.aliases.some((alias) => alias.toLowerCase() === raw.toLowerCase())) return country.id;
  }
  return null;
}

function jejuResultListsExclusionCountries(text) {
  const source = String(text || '');
  if (extractJejuExclusionCountryNames(source).length >= JEJU_EXCLUSION_NAME_MIN) return true;
  if (collectOfficialJejuExclusionIds(source).size >= JEJU_EXCLUSION_NAME_MIN) return true;
  if (JEJU_VISA_WAIVER_EXCLUSION.test(source) && collectJejuExclusionImpostors(source).length) return true;
  return false;
}

// K-ETA Jeju rule, confirmed 2027-01-01.
// https://www.k-eta.go.kr/portal/board/viewboarddetail.do?bbsSn=53251
// https://www.immigration.go.kr/bbs/immigration/47/562412/artclView.do
// Temporary exemption through 2027-12-31: https://www.k-eta.go.kr/portal/board/viewboarddetail.do?bbsSn=332883&locale=KO
const JEJU_KETA_BLANKET_EXEMPT =
  /(?:제주\s*)?직항[^\n]{0,48}K-ETA[^\n]{0,24}(?:면제|필요\s*없)|일반\s*무사증[^\n]{0,40}K-ETA[^\n]{0,20}면제|K-ETA[^\n]{0,24}직항[^\n]{0,20}면제|direct(?:\s+flight)?[^\n]{0,48}K-ETA[^\n]{0,24}(?:exempt|waived|not\s+required)|K-ETA[^\n]{0,24}(?:exempt|waived|not\s+required)[^\n]{0,40}(?:direct|Jeju)/i;

const JEJU_KETA_ONLY_ON_TRANSIT =
  /(?:인천|김포|부산|타\s*공항|경유|transit|Incheon|Gimpo|Busan)[^\n]{0,48}K-ETA[^\n]{0,24}(?:필요|필수|required)|K-ETA[^\n]{0,40}(?:인천|김포|경유|transit)[^\n]{0,24}(?:필요|필수|required)/i;

const JEJU_KETA_TARGET_STILL_NEEDED =
  /대상국[^\n]{0,40}K-ETA[^\n]{0,24}(?:필요|신청)|K-ETA\s*대상(?:국|국가)?[^\n]{0,40}(?:필요|신청)|K-ETA[^\n]{0,40}(?:대상국|eligible)[^\n]{0,24}(?:need|required|apply)|직항[^\n]{0,40}K-ETA[^\n]{0,24}(?:필요|신청)|K-ETA[^\n]{0,40}직항[^\n]{0,24}(?:필요|신청)/i;

const JEJU_KETA_TARGET_NATIONALS = /대상국|대상\s*국가(?:\s*국민)?|K-ETA[-\s]?eligible(?:\s+nationalit(?:y|ies))?/i;
const JEJU_KETA_DIRECT_ARRIVAL = /직항|nonstop|direct(?:\s+flight)?/i;
const JEJU_KETA_WAIVER_CLAIM = /면제|필요\s*없|exempt|waived|not\s+required|not\s+needed/i;
const JEJU_KETA_TEMPORARY_EXEMPTION = /한시\s*면제|2027-12-31|temporarily exempt/i;
const JEJU_KETA_DIRECT_NOT_TARGET =
  /(?:제주\s*)?직항[^\n]{0,60}K-ETA[^\n]{0,24}대상이\s*아(?:님|니)|원칙적으로\s*K-ETA\s*대상이\s*아(?:님|니)|(?:nonstop|direct(?:\s+flight)?)[^\n]{0,60}K-ETA[^\n]{0,40}not\s+(?:a\s+)?(?:K-ETA\s+)?target/i;

function collectPlannerGuideLeafTexts(guide) {
  const chunks = [];
  const walk = (node) => {
    if (node == null) return;
    if (typeof node === 'string') {
      chunks.push(node);
      return;
    }
    if (Array.isArray(node)) {
      for (const item of node) walk(item);
      return;
    }
    if (typeof node === 'object') {
      for (const value of Object.values(node)) walk(value);
    }
  };
  walk(asObject(guide));
  return chunks;
}

function splitPlannerKetaParagraphs(text) {
  const items = [];
  let buf = [];
  const flush = () => {
    const joined = buf.join(' ').replace(/\s+/g, ' ').trim();
    if (joined) items.push(joined);
    buf = [];
  };
  for (const line of String(text || '').split('\n')) {
    if (/^\s*[-*•]\s+/.test(line) && buf.length) flush();
    buf.push(line);
  }
  flush();
  return items;
}

function listJejuKetaParagraphs(guide) {
  const paragraphs = [];
  for (const chunk of collectPlannerGuideLeafTexts(guide)) {
    paragraphs.push(...splitPlannerKetaParagraphs(chunk));
  }
  return paragraphs;
}

function jejuKetaTargetDirectWaiverWithoutTemporary(text) {
  const source = String(text || '');
  return (
    JEJU_KETA_TARGET_NATIONALS.test(source) &&
    JEJU_KETA_DIRECT_ARRIVAL.test(source) &&
    JEJU_KETA_WAIVER_CLAIM.test(source) &&
    !JEJU_KETA_TEMPORARY_EXEMPTION.test(source)
  );
}

function jejuKetaParagraphHasDirectTargetNeed(paragraph) {
  return JEJU_KETA_TARGET_STILL_NEEDED.test(paragraph) && JEJU_KETA_TEMPORARY_EXEMPTION.test(paragraph);
}

function findJejuRefreshProblems(guide, placeSlug) {
  const problems = [];
  const text = collectPlannerGuideText(guide);
  if (!isJejuPlannerPlace(placeSlug, text)) return problems;

  if (jejuResultListsExclusionCountries(text)) {
    const found = collectOfficialJejuExclusionIds(text);
    const missing = JEJU_OFFICIAL_EXCLUSION_COUNTRIES.filter((country) => !found.has(country.id));
    const impostors = collectJejuExclusionImpostors(text);
    const listed = extractJejuExclusionCountryNames(text);
    const unknown = listed.filter((token) => !officialIdForJejuExclusionToken(token));
    if (missing.length || impostors.length || unknown.length) {
      problems.push('jeju visa-waiver excluded-country list != official 23-country set');
    }
  }

  if (KETA_MENTION.test(text)) {
    for (const paragraph of listJejuKetaParagraphs(guide)) {
      if (!KETA_MENTION.test(paragraph) && !jejuKetaTargetDirectWaiverWithoutTemporary(paragraph)) continue;
      const distinguishesTargets =
        JEJU_KETA_TARGET_STILL_NEEDED.test(paragraph) || JEJU_KETA_TEMPORARY_EXEMPTION.test(paragraph);
      const blanketExempt = JEJU_KETA_BLANKET_EXEMPT.test(paragraph) && !distinguishesTargets;
      const transitOnly = JEJU_KETA_ONLY_ON_TRANSIT.test(paragraph) && !JEJU_KETA_TARGET_STILL_NEEDED.test(paragraph);
      const vagueDirectNotTarget =
        JEJU_KETA_DIRECT_NOT_TARGET.test(paragraph) && !jejuKetaParagraphHasDirectTargetNeed(paragraph);
      if (
        blanketExempt ||
        transitOnly ||
        jejuKetaTargetDirectWaiverWithoutTemporary(paragraph) ||
        vagueDirectNotTarget
      ) {
        problems.push('jeju K-ETA wording contradicts official Jeju direct-arrival rule');
        break;
      }
    }
  }
  return problems;
}

const DOKDO_LANDING_VIA_ULLEUNG_REQUIRED =
  /독도[\s\S]{0,80}경유\s*시\s*필수|경유\s*시\s*필수[\s\S]{0,80}독도|Dokdo[\s\S]{0,80}(?:required|must)[\s\S]{0,40}(?:via|through|transiting)\s+Ulleung|(?:via|through|transiting)\s+Ulleung[\s\S]{0,80}Dokdo[\s\S]{0,40}(?:required|must)/i;

function isUlleungPlannerPlace(placeSlug, text) {
  const slug = normalizePlaceSlug(placeSlug);
  if (slug) return slug === 'ulleung' || slug === 'ulleungdo' || slug === 'dokdo';
  return /울릉|독도|\bulleung|\bdokdo\b/i.test(String(text || ''));
}

function findUlleungDokdoRefreshProblems(guide, placeSlug) {
  const text = collectPlannerGuideText(guide);
  if (!isUlleungPlannerPlace(placeSlug, text)) return [];
  if (DOKDO_LANDING_VIA_ULLEUNG_REQUIRED.test(text)) {
    return ['dokdo landing report described as required when transiting Ulleung'];
  }
  return [];
}

function isJejuPlannerPlace(placeSlug, text) {
  const slug = normalizePlaceSlug(placeSlug);
  if (slug) return slug === 'jeju';
  return /제주|\bjeju\b/i.test(String(text || ''));
}

export function findLostPlannerRefreshDetails(previousGuide, nextGuide, placeSlug = null) {
  const lost = [];
  if (!previousGuide) return lost;

  if (ferryBookingHasUsableContent(previousGuide) && !ferryBookingHasUsableContent(nextGuide)) {
    lost.push('previous ferry_booking missing from refreshed body');
  }

  const prevFerryHost = urlHost(ferryBookingUrl(previousGuide));
  if (prevFerryHost) {
    const nextFerryHost = urlHost(ferryBookingUrl(nextGuide));
    if (nextFerryHost !== prevFerryHost) {
      lost.push('previous ferry_booking url host changed in refreshed body');
    }
  }

  const prevIata = primaryArrivalIataCodes(previousGuide);
  const nextIata = primaryArrivalIataCodes(nextGuide);
  if (prevIata.length && !nextIata.length) {
    lost.push('previous primary_arrival_airports_iata missing from refreshed body');
  }

  const prevText = collectPlannerGuideText(previousGuide);
  const nextText = collectPlannerGuideText(nextGuide);
  if (isJejuPlannerPlace(placeSlug, prevText)) {
    if (JEJU_VISA_WAIVER_EXCLUSION.test(prevText) && !JEJU_VISA_WAIVER_EXCLUSION.test(nextText)) {
      lost.push('previous jeju visa-waiver exclusion details missing from refreshed body');
    }
    const prevExcludedNames = extractJejuExclusionCountryNames(prevText);
    if (prevExcludedNames.length >= JEJU_EXCLUSION_NAME_MIN) {
      const need = Math.ceil(prevExcludedNames.length * JEJU_EXCLUSION_RETAIN_RATIO);
      const kept = countRetainedListedNames(prevExcludedNames, nextText);
      if (kept < need) {
        lost.push('previous jeju visa-waiver excluded-country list thinned in refreshed body');
      }
    }
    if (KETA_MENTION.test(prevText) && !KETA_MENTION.test(nextText)) {
      lost.push('previous jeju K-ETA details missing from refreshed body');
    }
  }
  return lost;
}

export function listPlannerRefreshValidationPlan(previousGuide, todayIso, countryEntry, countryIso2 = null) {
  const iso2 = resolvePlannerRefreshCountryIso2(countryEntry, countryIso2);
  return {
    requiredFields: ['journey_timeline', 'categories', ...REQUIRED_CATEGORY_KEYS],
    lengthDrop:
      plannerGuideTextLength(previousGuide) >= LENGTH_DROP_MIN_PREV
        ? `fail if new length < ${Math.floor(plannerGuideTextLength(previousGuide) * LENGTH_DROP_RATIO)}`
        : 'skip length drop (previous body short or empty)',
    pastDeadlineBefore: todayIso,
    stalePlannedYearBefore: todayIso ? String(todayIso).slice(0, 4) : null,
    thailandTdacExemption: iso2 === 'TH' ? 'reject TDAC/arrival-card exemption claims' : 'skip (not Thailand)',
    officialEntry: countryEntry
      ? {
          visa_status: countryEntry.visa_status ?? countryEntry.row?.visa_status ?? null,
          stay: countryEntry.gnrl_pspt_visa_cn ?? countryEntry.row?.gnrl_pspt_visa_cn ?? null,
        }
      : null,
  };
}
