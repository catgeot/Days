import travelSpotsList from '../data/travelSpots-list.json' with { type: 'json' };

/**
 * 첫 생성을 포함해 3번. 불합격이면 저장하지 않고 다시 만들고, 재생성은 2번에서 멈춘다.
 * 읽기 검사·교체 RPC는 여기 범위가 아니다.
 */
export const PLACE_CHAT_INTRO_GUARD_MAX_ATTEMPTS = 3;

const KEY_STOPWORDS = new Set([
  'of', 'the', 'and', 'de', 'da', 'del', 'la', 'le', 'el', 'al', 'du', 'van', 'von', 'st', 'saint',
]);

/** 조사로 붙는 첫 글자. «일본어»의 어, «인도네시아»의 네는 넣지 않는다. */
const PARTICLE_START = new Set(Array.from('은는이가을를의에와과도만로께라나랑인서으부까처하'));

const GENERIC_HEADS = new Set([
  '이곳', '여기', '그곳', '거기', '도시', '지역', '마을', '나라', '곳', '섬', '해변', '수도', '시장',
  'this', 'it', 'there',
]);

let registeredHeads = null;

function normalizeKey(value) {
  return String(value ?? '').trim().replace(/\s+/g, ' ');
}

function uniqueNames(values) {
  const out = [];
  for (const value of values) {
    const name = normalizeKey(value);
    if (!name) continue;
    if (out.some((item) => item.toLowerCase() === name.toLowerCase())) continue;
    out.push(name);
  }
  return out;
}

function registeredPlaceHeads() {
  if (registeredHeads) return registeredHeads;
  registeredHeads = new Set();
  for (const spot of travelSpotsList) {
    for (const raw of [spot?.name, spot?.name_en]) {
      const name = normalizeKey(raw);
      if (name) registeredHeads.add(name.toLowerCase());
    }
  }
  return registeredHeads;
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * 지명이 본문에 따로 있는지. 앞글자가 같은 글자면 포함으로 보지 않는다.
 * «해파리»의 파리, «남태평양»의 평양, «무인도»의 인도.
 */
export function textMentionsPlaceName(summary, name) {
  const needle = normalizeKey(name);
  if (!needle) return false;
  const hay = String(summary ?? '');
  const hangulName = /[가-힣]/.test(needle);
  const re = new RegExp(escapeRegExp(needle), hangulName ? 'g' : 'gi');
  let match = re.exec(hay);
  while (match) {
    const prev = match.index > 0 ? hay[match.index - 1] : '';
    const next = hay[match.index + match[0].length] || '';
    const prevBlocked = hangulName ? /[가-힣]/.test(prev) : /[A-Za-z]/.test(prev);
    const nextBlocked = hangulName
      ? /[가-힣]/.test(next) && !PARTICLE_START.has(next)
      : /[A-Za-z]/.test(next);
    if (!prevBlocked && !nextBlocked) return true;
    match = re.exec(hay);
  }
  return false;
}

function namesFromKey(destinationKey) {
  const base = normalizeKey(String(destinationKey ?? '').replace(/@en$/i, ''));
  const parts = base.split(' ').filter(Boolean);
  if (!parts.length) return { placeNames: [], countryNames: [] };
  const placeNames = [parts[parts.length - 1]];
  const countryNames = parts.slice(0, -1).filter((part) => {
    if (KEY_STOPWORDS.has(part.toLowerCase())) return false;
    return [...part].length >= 2;
  });
  return { placeNames, countryNames };
}

function catalogNamesForKey(destinationKey) {
  const base = normalizeKey(String(destinationKey ?? '').replace(/@en$/i, ''));
  if (!base) return { placeNames: [], countryNames: [] };
  const wanted = base.toLowerCase();
  for (const spot of travelSpotsList) {
    const name = normalizeKey(spot?.name);
    const nameEn = normalizeKey(spot?.name_en);
    const country = normalizeKey(spot?.country);
    const countryEn = normalizeKey(spot?.country_en);
    const koLabel =
      country && name && !name.includes(country) && !country.includes(name) ? `${country} ${name}` : name;
    const enLabel =
      countryEn &&
      nameEn &&
      !nameEn.toLowerCase().includes(countryEn.toLowerCase()) &&
      !countryEn.toLowerCase().includes(nameEn.toLowerCase())
        ? `${countryEn} ${nameEn}`
        : nameEn;
    const candidates = [name, nameEn, koLabel, enLabel, normalizeKey(spot?.slug)];
    if (!candidates.some((item) => item && item.toLowerCase() === wanted)) continue;
    return {
      placeNames: [name, nameEn].filter(Boolean),
      countryNames: [country, countryEn].filter(Boolean),
    };
  }
  return { placeNames: [], countryNames: [] };
}

export function placeChatIntroNamesForKey(destinationKey) {
  const fromKey = namesFromKey(destinationKey);
  const fromCatalog = catalogNamesForKey(destinationKey);
  return {
    placeNames: uniqueNames([...fromCatalog.placeNames, ...fromKey.placeNames]),
    countryNames: uniqueNames([...fromCatalog.countryNames, ...fromKey.countryNames]),
  };
}

function topicHead(summary) {
  const text = String(summary ?? '').trim();
  if (!text) return '';
  const english = text.match(
    /^([A-Z][\p{L}0-9'’.\-]+(?:\s+[A-Z][\p{L}0-9'’.\-]+){0,5})\s+(is|are|offers|invites|was|were|sits|lies|stands|has|remains)\b/u,
  );
  if (english && !/[가-힣]/.test(text.slice(0, 16))) return english[1];

  const particle = /(은|는|이|가)(?=\s|,|\.|$)/.exec(text);
  if (!particle || particle.index > 80) return '';
  const before = text.slice(0, particle.index).trim();
  if (!before) return '';
  const words = before.split(/\s+/);
  return words[words.length - 1]
    .replace(/["""「」()]/g, '')
    .replace(/(에서|부터|으로|에게|한테)$/u, '');
}

function sameName(left, right) {
  return normalizeKey(left).toLowerCase() === normalizeKey(right).toLowerCase();
}

function sentenceKey(summary) {
  return String(summary ?? '').trim().replace(/\s+/g, ' ');
}

function placeTokenOfKey(destinationKey) {
  const base = normalizeKey(String(destinationKey ?? '').replace(/@en$/i, ''));
  const parts = base.split(' ').filter(Boolean);
  return (parts[parts.length - 1] || '').toLowerCase();
}

/** 완도 상왕봉 / 대한민국 완도 상왕봉처럼 마지막 지명이 같은 키. */
export function placeChatIntroKeysAreSamePlace(leftKey, rightKey) {
  const left = placeTokenOfKey(leftKey);
  const right = placeTokenOfKey(rightKey);
  return Boolean(left) && left === right;
}

function otherCityIsSubject(summary, placeNames, countryNames) {
  if (placeNames.some((name) => textMentionsPlaceName(summary, name))) return false;
  const head = topicHead(summary);
  if (!head) return false;
  const folded = head.toLowerCase();
  if (GENERIC_HEADS.has(folded)) return false;
  if ([...placeNames, ...countryNames].some((name) => sameName(head, name))) return false;
  if ([...head].length < 2 && !registeredPlaceHeads().has(folded)) return false;
  return registeredPlaceHeads().has(folded);
}

function duplicatesOtherRow(summary, destinationKey, knownRows) {
  const mine = sentenceKey(summary);
  if (!mine) return false;
  for (const row of knownRows || []) {
    if (sentenceKey(row?.summary) !== mine) continue;
    const otherKey = normalizeKey(row?.destinationKey ?? row?.destination_key);
    if (!otherKey) continue;
    if (otherKey.toLowerCase() === normalizeKey(destinationKey).toLowerCase()) continue;
    if (placeChatIntroKeysAreSamePlace(destinationKey, otherKey)) continue;
    return true;
  }
  return false;
}

/**
 * 저장 직전 판정.
 * 다른 지명이 나와도 이 장소 이름이 있으면 다른 도시 주어로 보지 않는다 (상위 도시·비유).
 * @returns {{ ok: boolean, reasons: string[] }}
 */
export function assessPlaceChatIntroSummary(input = {}) {
  const destinationKey = normalizeKey(input.destinationKey);
  const summary = String(input.summary ?? '');
  const derived = placeChatIntroNamesForKey(destinationKey);
  const placeNames = uniqueNames([...(input.placeNames || []), ...derived.placeNames]);
  const countryNames = uniqueNames([...(input.countryNames || []), ...derived.countryNames]);
  const reasons = [];

  const mentioned =
    placeNames.some((name) => textMentionsPlaceName(summary, name)) ||
    countryNames.some((name) => textMentionsPlaceName(summary, name));
  if (!mentioned) reasons.push('missing_place_name');
  if (otherCityIsSubject(summary, placeNames, countryNames)) reasons.push('other_city_subject');
  if (duplicatesOtherRow(summary, destinationKey, input.knownRows)) reasons.push('duplicate_summary');

  return { ok: reasons.length === 0, reasons };
}

function sharesScript(summary, names) {
  const hangulSummary = /[가-힣]/.test(summary);
  const latinSummary = /[A-Za-z]/.test(summary);
  return names.some((name) => {
    if (/[가-힣]/.test(name) && hangulSummary) return true;
    if (/[A-Za-z]/.test(name) && latinSummary) return true;
    return false;
  });
}

/**
 * 저장된 행을 같은 함수로 본다.
 * 자동 실패는 지명·나라 없음, 다른 행과 같은 문장만. 다른 도시 주어는 경고.
 * 키와 본문의 글자가 다르면(영문 키·한글 본문) 지명 없음은 확정하지 않는다.
 */
export function classifyStoredPlaceChatIntro(row, rows) {
  const destinationKey = normalizeKey(row?.destination_key ?? row?.destinationKey);
  const summary = String(row?.summary ?? '');
  const names = placeChatIntroNamesForKey(destinationKey);
  const verdict = assessPlaceChatIntroSummary({
    destinationKey,
    summary,
    knownRows: rows,
  });
  const hard = [];
  const warn = [];
  for (const reason of verdict.reasons) {
    if (reason === 'duplicate_summary') hard.push(reason);
    else if (reason === 'missing_place_name') {
      const comparable = [...names.placeNames, ...names.countryNames];
      if (sharesScript(summary, comparable)) hard.push(reason);
      else warn.push('unchecked_script');
    } else if (reason === 'other_city_subject') warn.push(reason);
  }
  return { destinationKey, hard, warn };
}

export function placeChatIntroWrongOverviewFindings(rows) {
  const list = Array.isArray(rows) ? rows : [];
  const failures = [];
  const warnings = [];
  for (const row of list) {
    const found = classifyStoredPlaceChatIntro(row, list);
    if (found.hard.length) {
      failures.push({ destination_key: found.destinationKey, reasons: found.hard });
    } else if (found.warn.length) {
      warnings.push({ destination_key: found.destinationKey, reasons: found.warn });
    }
  }
  return { ok: failures.length === 0, failures, warnings };
}
