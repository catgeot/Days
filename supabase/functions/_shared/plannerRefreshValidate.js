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

function addVisaFreeDaysFromLine(line, days) {
  const trimmed = String(line || '').trim();
  if (!trimmed) return;

  for (const match of trimmed.matchAll(/(\d+)\s*days?\s+within\s+(\d+)\s*-?\s*days?/gi)) {
    days.add(Number(match[1]));
  }
  for (const match of trimmed.matchAll(/(\d+)\s*days?\s+in\s+any\s+(\d+)\s*-?\s*day/gi)) {
    days.add(Number(match[1]));
  }
  for (const match of trimmed.matchAll(/(\d+)\s*-?\s*days?\s+visa[-\s]?free/gi)) {
    days.add(Number(match[1]));
  }

  const afterKeyword = [
    /무비자[^\d\n]{0,12}(\d+)\s*일(?:간)?/g,
    /무사증[^\d\n]{0,12}(\d+)\s*일(?:간)?/g,
    /visa[-\s]?free[^\d\n]{0,16}(\d+)\s*days?/gi,
    /사증면제[^\d\n]{0,12}(\d+)\s*일(?:간)?/g,
  ];
  for (const re of afterKeyword) {
    for (const match of trimmed.matchAll(re)) {
      days.add(pickVisaFreeDayAfterKeywordMatch(trimmed, match));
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
    if (dayHits.length >= 2 && isRollingWindowSpan(span)) {
      days.add(Number(dayHits[dayHits.length - 1][1]));
    } else {
      days.add(Number(dayHits[dayHits.length - 1][1]));
    }
  }

  if (VISA_STAY_CONTEXT.test(trimmed)) {
    for (const match of trimmed.matchAll(/최대\s*(\d+)\s*일/g)) days.add(Number(match[1]));
  }
}

function collectVisaFreeDays(guide) {
  const days = new Set();
  const source = buildVisaStayScanText(guide);
  if (!source) return [];
  for (const line of source.split('\n')) addVisaFreeDaysFromLine(line, days);
  return [...days].filter((n) => Number.isFinite(n) && n > 0);
}

export function findOfficialEntryConflicts(guide, countryEntry) {
  const row = countryEntry?.row && typeof countryEntry.row === 'object' ? countryEntry.row : countryEntry;
  if (!row || typeof row !== 'object') return [];
  if (row.visa_listed !== true || !row.visa_status || row.visa_status === 'unknown') return [];

  const text = collectPlannerGuideText(guide);
  const conflicts = [];
  const officialDays = parseOfficialStayDays(row.gnrl_pspt_visa_cn);
  const bodyDays = collectVisaFreeDays(guide);

  if (row.visa_status === 'exempt' && officialDays && bodyDays.length) {
    for (const days of bodyDays) {
      if (days !== officialDays) {
        conflicts.push(`visa-free days ${days} != official ${officialDays}`);
      }
    }
  }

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
 * @param {boolean} [args.countryEntryLookupFailed]
 */
export function validatePlannerRefreshGuide({
  nextGuide,
  previousGuide = null,
  todayIso,
  countryEntry = null,
  countryEntryLookupFailed = false,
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

  const past = findPastDeadlineSentences(collectPlannerGuideText(guide), todayIso);
  if (past.length) {
    errors.push(`past deadline sentence: ${past[0].date}`);
  }

  const conflicts = findOfficialEntryConflicts(guide, countryEntry);
  if (conflicts.length) errors.push(`official entry conflict: ${conflicts[0]}`);

  return {
    ok: errors.length === 0,
    errors,
    checks: {
      requiredFields: REQUIRED_CATEGORY_KEYS,
      previousLength: prevLen,
      nextLength: nextLen,
      pastDeadlines: past,
      entryConflicts: conflicts,
    },
  };
}

export function listPlannerRefreshValidationPlan(previousGuide, todayIso, countryEntry) {
  return {
    requiredFields: ['journey_timeline', 'categories', ...REQUIRED_CATEGORY_KEYS],
    lengthDrop:
      plannerGuideTextLength(previousGuide) >= LENGTH_DROP_MIN_PREV
        ? `fail if new length < ${Math.floor(plannerGuideTextLength(previousGuide) * LENGTH_DROP_RATIO)}`
        : 'skip length drop (previous body short or empty)',
    pastDeadlineBefore: todayIso,
    officialEntry: countryEntry
      ? {
          visa_status: countryEntry.visa_status ?? countryEntry.row?.visa_status ?? null,
          stay: countryEntry.gnrl_pspt_visa_cn ?? countryEntry.row?.gnrl_pspt_visa_cn ?? null,
        }
      : null,
  };
}
