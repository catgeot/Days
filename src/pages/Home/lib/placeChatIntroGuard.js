import travelSpotsList from '../data/travelSpots-list.json' with { type: 'json' };
import cityAttractionHubs from '../data/cityAttractionHubs.json' with { type: 'json' };

/**
 * 첫 생성을 포함해 3번. 불합격이면 저장하지 않고 다시 만들고, 재생성은 2번에서 멈춘다.
 * 이미 저장된 행을 바꾸는 RPC는 여기 범위가 아니다. 읽기 거부는 placeChatIntro.js.
 */
export const PLACE_CHAT_INTRO_GUARD_MAX_ATTEMPTS = 3;

const KEY_STOPWORDS = new Set([
  'of', 'the', 'and', 'de', 'da', 'del', 'la', 'le', 'el', 'al', 'du', 'van', 'von', 'st', 'saint',
]);

const LEADING_COUNTRY_PHRASES = [
  '대한민국 South Korea',
  'South Korea',
  'North Korea',
  'United States',
  'United Kingdom',
  'New Zealand',
  'South Africa',
  'Saudi Arabia',
  'São Tomé and Príncipe',
  '대한민국',
  '북한',
];

/** 조사로 붙는 첫 글자. «일본어»의 어, «인도네시아»의 네는 넣지 않는다. */
const PARTICLE_START = new Set(Array.from('은는이가을를의에와과도만로께라나랑인서으부까처하'));

const GENERIC_HEADS = new Set([
  '이곳', '여기', '그곳', '거기', '도시', '지역', '마을', '나라', '곳', '섬', '해변', '수도', '시장',
  'this', 'it', 'there',
]);

const SAN_JOSE_TINIAN_KEY = '북마리아나 제도 San Jose (Tinian)'.toLowerCase();

let registeredHeads = null;
let hubIntroKeyIndex = null;

function normalizeKey(value) {
  return String(value ?? '').trim().replace(/\s+/g, ' ');
}

function foldLatin(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase();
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

function hangulOneCharOff(left, right) {
  const a = normalizeKey(left);
  const b = normalizeKey(right);
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) diff += 1;
  }
  return diff === 1;
}

function variantsForPlaceName(name) {
  const base = normalizeKey(name);
  if (!base) return [];
  const variants = new Set([base]);
  if (/[가-힣]읍$/u.test(base)) variants.add(base.replace(/읍$/u, ''));
  if (/[가-힣]군$/u.test(base)) variants.add(base.replace(/군$/u, ''));
  if (/대$/u.test(base) && base.length >= 2) variants.add(`${base}학교`);
  const paren = /\(([^)]+)\)/u.exec(base);
  if (paren) {
    const inner = normalizeKey(paren[1]);
    const stripped = normalizeKey(base.replace(/\([^)]+\)/u, ''));
    if (stripped) variants.add(stripped);
    if (inner && stripped) variants.add(`${inner} ${stripped}`);
    if (inner && stripped) variants.add(`${stripped} ${inner}`);
  }
  variants.add(base.replace(/\s+/g, ''));
  return [...variants].filter(Boolean);
}

function spotNamesForVariantChecks(destinationKey) {
  const base = normalizeKey(String(destinationKey ?? '').replace(/@en$/i, ''));
  if (!base) return [];
  const wanted = base.toLowerCase();
  const last = base.split(' ').pop() || '';
  const out = [];
  for (const spot of travelSpotsList) {
    const labels = [
      spot?.name,
      spot?.name_en,
      spot?.slug,
      ...(spot?.searchKeys || []),
    ].map((v) => normalizeKey(v).toLowerCase());
    if (labels.includes(wanted) || labels.includes(last.toLowerCase())) {
      out.push(normalizeKey(spot?.name), normalizeKey(spot?.name_en));
    } else if (/[가-힣]/.test(last) && spot?.name && hangulOneCharOff(last, spot.name)) {
      out.push(normalizeKey(spot.name), normalizeKey(spot?.name_en));
    }
  }
  return uniqueNames(out);
}

function buildHubIntroKeyIndex() {
  if (hubIntroKeyIndex) return hubIntroKeyIndex;
  hubIntroKeyIndex = new Map();
  for (const hub of cityAttractionHubs) {
    const country = normalizeKey(hub.country);
    const countryEn = normalizeKey(hub.country_en);
    for (const attraction of hub.attractions || []) {
      const name = normalizeKey(attraction.name);
      const nameEn = normalizeKey(attraction.name_en);
      const payload = {
        placeNames: uniqueNames([name, nameEn]),
        countryNames: uniqueNames([country, countryEn]),
        name,
        name_en: nameEn,
        country,
        country_en: countryEn,
        hubId: normalizeKey(hub.hubId).toLowerCase(),
      };
      for (const label of [
        name,
        nameEn,
        country && name ? `${country} ${name}` : '',
        countryEn && nameEn ? `${countryEn} ${nameEn}` : '',
      ]) {
        const key = normalizeKey(label).toLowerCase();
        if (key) hubIntroKeyIndex.set(key, payload);
      }
    }
  }
  return hubIntroKeyIndex;
}

function hubNamesForKey(destinationKey) {
  const base = normalizeKey(String(destinationKey ?? '').replace(/@en$/i, ''));
  if (!base) return { placeNames: [], countryNames: [] };
  return buildHubIntroKeyIndex().get(base.toLowerCase()) || { placeNames: [], countryNames: [] };
}

function stripLeadingCountryPhrase(base) {
  const text = normalizeKey(base);
  const lower = text.toLowerCase();
  for (const phrase of LEADING_COUNTRY_PHRASES) {
    if (lower === phrase.toLowerCase()) {
      return { countryNames: [phrase], placePart: '' };
    }
    const prefix = `${phrase} `;
    if (lower.startsWith(prefix.toLowerCase())) {
      return {
        countryNames: [phrase],
        placePart: text.slice(prefix.length).trim(),
      };
    }
  }
  return { countryNames: [], placePart: text };
}

function namesFromKey(destinationKey) {
  const base = normalizeKey(String(destinationKey ?? '').replace(/@en$/i, ''));
  if (!base) return { placeNames: [], countryNames: [] };

  if (base.toLowerCase() === SAN_JOSE_TINIAN_KEY) {
    return {
      placeNames: ['San Jose', '산호세', 'Tinian', '티니안'],
      countryNames: ['북마리아나 제도', 'Northern Mariana Islands'],
    };
  }

  const { countryNames: leadingCountries, placePart } = stripLeadingCountryPhrase(base);
  const parts = placePart.split(' ').filter(Boolean);
  if (!parts.length) {
    return { placeNames: [], countryNames: leadingCountries };
  }

  const ENGLISH_COUNTRY_WORDS = new Set([
    'greece',
    'france',
    'usa',
    'spain',
    'italy',
    'japan',
    'china',
    'india',
    'peru',
    'chile',
    'mexico',
    'brazil',
    'argentina',
    'australia',
    'russia',
    'yemen',
    'albania',
    'bolivia',
    'colombia',
    'vanuatu',
    'philippines',
    'indonesia',
    'bolivia',
    'uk',
    'uae',
  ]);

  const REGION_PREFIX_WORDS = new Set(['jeju', 'pohang']);
  if (parts.length >= 2 && REGION_PREFIX_WORDS.has(parts[0].toLowerCase())) {
    return {
      placeNames: uniqueNames([parts.slice(1).join(' '), placePart]),
      countryNames: leadingCountries,
    };
  }

  const parenMatch = placePart.match(/^(.+?)\s+\(([^)]+)\)\s*$/u);
  let placeNames = [];
  let extraCountries = [];
  if (parenMatch) {
    placeNames = [normalizeKey(parenMatch[1]), normalizeKey(parenMatch[2]), placePart];
  } else if (parts.length >= 2 && ENGLISH_COUNTRY_WORDS.has(parts[0].toLowerCase())) {
    const localPlace = parts.slice(1).join(' ');
    placeNames = uniqueNames([localPlace, placePart]);
    extraCountries = [parts[0]];
  } else if (parts.length >= 2 && parts.every((part) => /^[A-Za-z][A-Za-z.'-]*$/u.test(part))) {
    placeNames = [placePart];
  } else {
    placeNames = [parts[parts.length - 1]];
    extraCountries = parts.slice(0, -1).filter((part) => {
      if (KEY_STOPWORDS.has(part.toLowerCase())) return false;
      return [...part].length >= 2;
    });
  }

  return {
    placeNames: uniqueNames(placeNames),
    countryNames: uniqueNames([...leadingCountries, ...extraCountries]),
  };
}

function travelSpotMatchForKey(destinationKey) {
  const base = normalizeKey(String(destinationKey ?? '').replace(/@en$/i, ''));
  if (!base) return null;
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
    const candidates = [
      name,
      nameEn,
      koLabel,
      enLabel,
      normalizeKey(spot?.slug),
      ...(spot?.searchKeys || []).map((k) => normalizeKey(k)),
    ];
    if (!candidates.some((item) => item && item.toLowerCase() === wanted)) continue;
    return {
      kind: 'spot',
      slug: normalizeKey(spot?.slug).toLowerCase(),
      name,
      name_en: nameEn,
      country,
      country_en: countryEn,
      placeNames: [name, nameEn].filter(Boolean),
      countryNames: [country, countryEn].filter(Boolean),
    };
  }
  return null;
}

function catalogNamesForKey(destinationKey) {
  const spot = travelSpotMatchForKey(destinationKey);
  if (spot) {
    return { placeNames: spot.placeNames, countryNames: spot.countryNames };
  }
  return hubNamesForKey(destinationKey);
}

/** 여행지 목록·도시 허브에 있는 키만. 키 글자에서 지명을 만들지 않아요. */
export function findRegisteredPlaceChatIntroLocation(destinationKey) {
  const spot = travelSpotMatchForKey(destinationKey);
  if (spot) return spot;
  const base = normalizeKey(String(destinationKey ?? '').replace(/@en$/i, ''));
  if (!base) return null;
  const payload = buildHubIntroKeyIndex().get(base.toLowerCase());
  if (!payload?.placeNames?.length) return null;
  return {
    kind: 'hub',
    slug: '',
    name: payload.name || '',
    name_en: payload.name_en || '',
    country: payload.country || '',
    country_en: payload.country_en || '',
    hubId: payload.hubId || '',
    placeNames: payload.placeNames,
    countryNames: payload.countryNames,
  };
}

export function placeChatIntroNamesForKey(destinationKey) {
  const fromKey = namesFromKey(destinationKey);
  const fromCatalog = catalogNamesForKey(destinationKey);
  const spotVariants = spotNamesForVariantChecks(destinationKey);
  return {
    placeNames: uniqueNames([
      ...fromCatalog.placeNames,
      ...fromKey.placeNames,
      ...spotVariants,
    ]),
    countryNames: uniqueNames([...fromCatalog.countryNames, ...fromKey.countryNames]),
  };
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
  const latinName = /[A-Za-z]/.test(needle);

  const needles = new Set([needle]);
  if (latinName) needles.add(foldLatin(needle));
  if (hangulName) {
    for (const variant of variantsForPlaceName(needle)) needles.add(variant);
  }

  const foldedHay = foldLatin(hay);

  for (const candidate of needles) {
    if (!candidate) continue;
    const useHangul = /[가-힣]/.test(candidate);
    if (!useHangul) {
      const foldedNeedle = foldLatin(candidate);
      if (!foldedNeedle) continue;
      const re = new RegExp(`(?:^|[^a-z])${escapeRegExp(foldedNeedle)}(?:$|[^a-z])`, 'g');
      if (re.test(foldedHay)) return true;
      continue;
    }
    const re = new RegExp(escapeRegExp(candidate), 'g');
    let match = re.exec(hay);
    while (match) {
      const prev = match.index > 0 ? hay[match.index - 1] : '';
      const next = hay[match.index + match[0].length] || '';
      const prevBlocked = /[가-힣]/.test(prev);
      let nextBlocked = /[가-힣]/.test(next) && !PARTICLE_START.has(next);
      if (/[가-힣]/.test(next) && candidate.length >= 3) {
        const rest = hay.slice(match.index + match[0].length);
        if (/^(?:의|에서|으로|와|과|에|만|도|까지)\b/u.test(rest)) nextBlocked = false;
      }
      if (!prevBlocked && !nextBlocked) return true;
      match = re.exec(hay);
    }
  }

  if (hangulName && needle.length >= 4) {
    const compactHay = hay.replace(/\s+/g, '');
    const compactNeedle = needle.replace(/\s+/g, '');
    if (compactHay.includes(compactNeedle)) return true;
  }

  return false;
}

function summaryMentionsAny(summary, names) {
  const list = uniqueNames(names);
  const expanded = [];
  for (const name of list) {
    expanded.push(name, ...variantsForPlaceName(name));
    if (/[가-힣]{4,}/u.test(name)) {
      const compact = name.replace(/\s+/g, '');
      for (let len = 3; len <= Math.min(compact.length - 1, 6); len += 1) {
        expanded.push(compact.slice(0, len));
      }
    }
    if (/^[A-Za-z]/u.test(name)) {
      for (const token of name.replace(/[()]/g, ' ').split(/\s+/)) {
        if (token.length >= 5) expanded.push(token);
      }
      const words = name.replace(/[()]/g, ' ').split(/\s+/).filter(Boolean);
      if (words.length >= 2) {
        expanded.push(words.slice(-2).join(' '));
        expanded.push(words[words.length - 1]);
      }
    }
  }
  return uniqueNames(expanded).some((name) => textMentionsPlaceName(summary, name));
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
  const { placePart } = stripLeadingCountryPhrase(base);
  const stripped = normalizeKey(placePart.replace(/\([^)]+\)/gu, ''));
  const parts = stripped.split(' ').filter(Boolean);
  return (parts[parts.length - 1] || '').toLowerCase();
}

/** 완도 상왕봉 / 대한민국 완도 상왕봉처럼 마지막 지명이 같은 키. */
export function placeChatIntroKeysAreSamePlace(leftKey, rightKey) {
  const left = placeTokenOfKey(leftKey);
  const right = placeTokenOfKey(rightKey);
  return Boolean(left) && left === right;
}

function otherCityIsSubject(summary, placeNames, countryNames) {
  if (summaryMentionsAny(summary, placeNames)) return false;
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
    summaryMentionsAny(summary, placeNames) || summaryMentionsAny(summary, countryNames);
  if (!mentioned) reasons.push('missing_place_name');
  if (otherCityIsSubject(summary, placeNames, countryNames)) reasons.push('other_city_subject');
  if (duplicatesOtherRow(summary, destinationKey, input.knownRows)) reasons.push('duplicate_summary');

  return { ok: reasons.length === 0, reasons };
}

function sharesScript(summary, names) {
  const hangulSummary = /[가-힣]/.test(summary);
  const latinSummary = /[A-Za-z]{2,}/.test(summary);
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
      if (sharesScript(summary, names.placeNames)) hard.push(reason);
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