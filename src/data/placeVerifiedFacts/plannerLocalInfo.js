import { CITY_SLOT_IDS, verifiedSlot } from './schema.js';
import { verifiedFactSlots } from './localInfoLayout.js';
import { essentialGuideHasContent } from '../../utils/toolkitPlaceIdResolve.js';
import { classifyHref, stripSingleAsteriskEmphasis } from '../../utils/placeInfoMarkdown.js';
import { applyCountryEntryFeesToPreTravelItems } from '../countryEntryExtra.js';
import { isDomesticKoreaLocation, isDomesticKoreaLocationForTourApi } from '../../utils/tourApiMatch.js';
import { KOREA_AIRPORT_IATAS } from '../../utils/koreaAirportIatas.js';
import {
  getRentalAirportDisplayName,
  resolveRentalPickupBannerInfo,
} from '../../utils/rentalAirportMatch.js';

const SLOT_LABELS = {
  entry: '입국',
  airport: '공항→시내',
  'stay-area': '머물 지역',
  itinerary: '1·2·3일 동선',
  'money-safety': '돈',
  safety: '치안',
  season: '시즌',
};

function readable(value) {
  return stripSingleAsteriskEmphasis(String(value || ''))
    .replace(/`/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function externalHref(value) {
  const href = classifyHref(value);
  return href.kind === 'external' ? href.href : '';
}

function markdownLink(label, url) {
  const text = readable(label).replace(/[\[\]]/g, '');
  const href = externalHref(url);
  if (!text || !href) return text;
  return `[${text}](${href})`;
}

function adviceOf(data) {
  if (data == null) return '';
  if (typeof data === 'string') return readable(data);
  if (Array.isArray(data)) {
    return data.map((item) => adviceOf(item)).filter(Boolean).join('\n');
  }
  if (typeof data !== 'object') return '';
  return readable(data.advice || data.text || data.description || data.summary || '');
}

function category(guide, key) {
  const cats = guide?.categories;
  if (cats && typeof cats === 'object' && cats[key] != null) return cats[key];
  return guide?.[key];
}

function firstAdvice(guide, keys) {
  for (const key of keys) {
    const text = adviceOf(category(guide, key));
    if (text) return text;
  }
  return '';
}

function preTravelText(guide, location, options = {}) {
  const rawItems = category(guide, 'pre_travel');
  if (!Array.isArray(rawItems)) return adviceOf(rawItems);
  const items = applyCountryEntryFeesToPreTravelItems(rawItems, location, {
    locale: options.locale,
  });
  return items
    .map((item) => {
      if (typeof item === 'string') return readable(item);
      const title = markdownLink(item?.title || item?.advice || '', item?.url);
      const cost = readable(item?.cost || '');
      if (!title) return '';
      return cost ? `${title} (${cost})` : title;
    })
    .filter(Boolean)
    .join('\n');
}

function timelineText(guide) {
  const rows = Array.isArray(guide?.journey_timeline) ? guide.journey_timeline : [];
  return rows
    .map((step, index) => ({ step, index }))
    .sort((a, b) => (Number(a.step?.step) || a.index + 1) - (Number(b.step?.step) || b.index + 1))
    .map(({ step, index }) => {
      const title = readable(step?.title);
      if (!title) return '';
      const duration = readable(step?.duration);
      const n = Number(step?.step) || index + 1;
      return duration ? `${n}. ${title} (${duration})` : `${n}. ${title}`;
    })
    .filter(Boolean)
    .join('\n');
}

function joinParts(parts) {
  return parts.map((part) => readable(part)).filter(Boolean).join('\n');
}

const FLIGHT_BOOKING_SECTION_TITLE =
  /\*\*[^*]*(?:항공권|예약\s*팁|예약\s*시기|직항|추천\s*항공사|취항|비용\s*절감|교통편[^*]*예약|booking\s*tips|nonstop|airlines?)[^*]*\*\*/i;

const FLIGHT_NON_ROUTE_LINE =
  /예약\s*불필요|booking\s*not\s*required|항공권\s*예약이\s*불필요/i;

const FLIGHT_AIRPORT_ROUTE_HINT =
  /입국\s*후|도착\s*후|공항에서|공항\s*→|공항\s*-\s*>|arex|공항철도|공항버스|공항\s*리무진|서울역|용산역|ktx|srt|itx|국내선\s*터미널|렌터카\s*수령|픽업|시내까지|역까지/i;

const KOREA_AIRPORT_TEXT_MARKERS = [
  /인천\s*(?:국제)?\s*공항/i,
  /김포\s*(?:국제)?\s*공항/i,
  /김해\s*(?:국제)?\s*공항/i,
  /제주\s*(?:국제)?\s*공항/i,
  /청주\s*(?:국제)?\s*공항/i,
  /대구\s*(?:국제)?\s*공항/i,
  /무안\s*(?:국제)?\s*공항/i,
  /양양\s*(?:국제)?\s*공항/i,
  ...[...KOREA_AIRPORT_IATAS].map((code) => new RegExp(`\\b${code}\\b`, 'i')),
];

function normalizeAirportSlotDedupeKey(value) {
  return readable(value).replace(/\s+/g, '').toLowerCase();
}

export function flightAirportSegmentAlreadyPresent(segment, airportTransfer) {
  const a = normalizeAirportSlotDedupeKey(segment);
  const b = normalizeAirportSlotDedupeKey(airportTransfer);
  if (!a || !b) return false;
  if (b.includes(a) || a.includes(b)) return true;
  const probe = a.length >= 24 ? a.slice(0, 24) : a;
  return probe.length >= 12 && b.includes(probe);
}

function markdownAdviceSections(advice) {
  const lines = advice.split('\n');
  const sections = [];
  let buf = [];
  let excluded = false;

  const flush = () => {
    if (!buf.length) return;
    sections.push({ excluded, text: buf.join('\n').trim() });
    buf = [];
  };

  for (const line of lines) {
    if (/^\*\*[^*]+\*\*\s*$/.test(line.trim())) {
      flush();
      excluded = FLIGHT_BOOKING_SECTION_TITLE.test(line);
      buf.push(line);
      continue;
    }
    buf.push(line);
  }
  flush();

  if (!sections.length && advice.trim()) {
    sections.push({ excluded: false, text: advice.trim() });
  }
  return sections;
}

function hasKoreaAirportMarker(text) {
  return KOREA_AIRPORT_TEXT_MARKERS.some((re) => re.test(text));
}

function lineIsFlightAirportRouteLine(line) {
  const raw = String(line ?? '');
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (/^\*\*[^*]+\*\*\s*$/.test(trimmed)) return false;
  if (FLIGHT_NON_ROUTE_LINE.test(trimmed)) return false;
  if (!hasKoreaAirportMarker(trimmed)) return false;
  return FLIGHT_AIRPORT_ROUTE_HINT.test(trimmed);
}

/**
 * Domestic toolkit `categories.flight` — segment from a Korea gateway airport through the first ground hub.
 * @param {string} flightAdvice
 * @returns {string}
 */
export function extractDomesticKoreaFlightAirportSegment(flightAdvice) {
  const advice = readable(flightAdvice);
  if (!advice) return '';

  const kept = [];
  const seen = new Set();
  const push = (line) => {
    const chunk = String(line ?? '').trimEnd();
    if (!chunk.trim()) return;
    const key = normalizeAirportSlotDedupeKey(chunk);
    if (!key || seen.has(key)) return;
    seen.add(key);
    kept.push(chunk);
  };

  for (const { excluded, text } of markdownAdviceSections(advice)) {
    if (excluded || !text) continue;
    for (const line of text.split('\n')) {
      if (lineIsFlightAirportRouteLine(line)) push(line);
    }
  }

  return joinParts(kept);
}

function domesticAirportSlotParts(guide, location) {
  const transfer = firstAdvice(guide, ['airport_transfer']);
  const transport = firstAdvice(guide, ['transport']);
  const parts = [];
  if (isDomesticKoreaLocation(location)) {
    const flightLead = extractDomesticKoreaFlightAirportSegment(firstAdvice(guide, ['flight']));
    if (flightLead && !flightAirportSegmentAlreadyPresent(flightLead, transfer)) {
      parts.push(flightLead);
    }
  }
  if (transfer) parts.push(transfer);
  if (transport) parts.push(transport);
  return parts;
}

function dateOnly(value) {
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(String(value || '').trim());
  return match ? match[1] : '';
}

function filledSlot(id, text, checkedAt) {
  const value = readable(text);
  if (!value) return verifiedSlot(SLOT_LABELS[id], '', [], '', { id });
  return verifiedSlot(
    SLOT_LABELS[id],
    value,
    [{ name: '여행 플래너' }],
    dateOnly(checkedAt),
    { id },
  );
}

/**
 * Planner `essential_guide` → place-card local-info slots.
 * Empty topics stay in the card so the unverified line can name them.
 * @returns {object | null}
 */
export function mapEssentialGuideToLocalInfoCard(location, guide, options = {}) {
  if (!guide || typeof guide !== 'object') return null;
  if (!essentialGuideHasContent(guide)) return null;

  const entry = joinParts([
    firstAdvice(guide, ['visa']),
    preTravelText(guide, location, { locale: options.locale }),
  ]);
  const airport = joinParts(domesticAirportSlotParts(guide, location));
  const stayArea = firstAdvice(guide, ['accommodation']);
  const itinerary = joinParts([
    firstAdvice(guide, ['itinerary', 'day_plan', 'days']),
    timelineText(guide),
  ]);
  const money = firstAdvice(guide, ['money', 'money_safety', 'currency', 'budget']);
  const safety = firstAdvice(guide, ['safety']);
  const season = firstAdvice(guide, ['season', 'weather', 'best_time', 'best_season']);
  const checkedAt = options.checkedAt || guide.toolkit_updated_at || guide.updated_at || '';

  const texts = {
    entry,
    airport,
    'stay-area': stayArea,
    itinerary,
    'money-safety': money,
    safety,
    season,
  };

  const slug = String(location?.slug || location?.id || '').trim().toLowerCase();
  return {
    kind: 'city',
    slug,
    name: String(location?.name || slug),
    nameEn: String(location?.name_en || ''),
    source: 'planner',
    slots: CITY_SLOT_IDS.map((id) => filledSlot(id, texts[id], checkedAt)),
  };
}

/**
 * What the place-card local-info block should render.
 * Saved planner copy wins. A hand-checked card remains when the planner has no row.
 * Neither → empty state (do not hide the section).
 */
const OVERSEAS_ENTRY_LINE_RE = /해외에서\s*입국하는\s*경우/i;
const OVERSEAS_ARRIVAL_PREFIX = '해외에서 도착하는 경우: ';

function extractOverseasEntryLineFromFlightAdvice(flightAdvice) {
  const advice = readable(flightAdvice);
  if (!advice) return '';

  for (const { excluded, text } of markdownAdviceSections(advice)) {
    if (excluded || !text) continue;
    for (const line of text.split('\n')) {
      const trimmed = String(line ?? '').trim();
      if (!trimmed || /^\*\*[^*]+\*\*\s*$/.test(trimmed)) continue;
      if (OVERSEAS_ENTRY_LINE_RE.test(trimmed)) return trimmed.replace(/^[-•*]\s*/, '');
    }
  }
  return '';
}

function stripOverseasEntryLead(text) {
  return readable(text)
    .replace(/^[-•*]\s*/, '')
    .replace(OVERSEAS_ENTRY_LINE_RE, '')
    .trim();
}

function plannerArrivalAirportLabel(location, essentialGuide) {
  const info = resolveRentalPickupBannerInfo(location, { essentialGuide });
  let iata = null;
  let officialKo = '';
  if (info?.kind === 'single') {
    iata = info.iata;
    officialKo = info.officialKo || '';
  } else if (info?.kind === 'multi') {
    iata = info.linkHub?.iata || info.airports?.[0]?.iata;
    officialKo = info.linkHub?.officialKo || info.airports?.[0]?.officialKo || '';
  }
  if (!iata || String(iata).length !== 3) return null;
  const code = String(iata).toUpperCase();
  const display = officialKo || getRentalAirportDisplayName(code) || code;
  return { iata: code, label: `${display}(${code})` };
}

function domesticGroundTransferText(guide) {
  return joinParts([firstAdvice(guide, ['airport_transfer']), firstAdvice(guide, ['transport'])]);
}

function bodyMentionsPlannerArrivalAirport(body, airport) {
  if (!body || !airport?.iata) return false;
  if (new RegExp(`\\b${airport.iata}\\b`, 'i').test(body)) return true;
  const koName = String(airport.label.split('(')[0] || '').trim();
  return Boolean(koName && body.includes(koName));
}

/**
 * Domestic place-card planner — one-line «해외에서 도착하는 경우» above 상세 여정 (tour-api domestic gate).
 * @param {Record<string, unknown> | null | undefined} location
 * @param {Record<string, unknown> | null | undefined} essentialGuide
 * @returns {string | null}
 */
export function resolveDomesticKoreaOverseasArrivalPlannerLine(location, essentialGuide) {
  if (!isDomesticKoreaLocationForTourApi(location)) return null;
  if (!essentialGuide || typeof essentialGuide !== 'object') return null;

  const flightAdvice = firstAdvice(essentialGuide, ['flight']);
  let body = extractOverseasEntryLineFromFlightAdvice(flightAdvice);

  if (!body) {
    const segment = extractDomesticKoreaFlightAirportSegment(flightAdvice);
    if (segment) body = segment;
  }

  if (body) {
    body = stripOverseasEntryLead(body);
  } else {
    const airport = plannerArrivalAirportLabel(location, essentialGuide);
    const transfer = domesticGroundTransferText(essentialGuide);
    if (!airport || !transfer) return null;
    body = bodyMentionsPlannerArrivalAirport(transfer, airport)
      ? transfer
      : `${airport.label} 입국 후 ${transfer}`;
  }

  if (!body) return null;
  return `${OVERSEAS_ARRIVAL_PREFIX}${body}`;
}

export function resolvePlaceLocalInfoView({
  curated = null,
  guide = null,
  location = null,
  checkedAt = '',
  status = 'ready',
  locale = 'ko',
} = {}) {
  const curatedFilled = curated && verifiedFactSlots(curated).length > 0 ? curated : null;
  if (status === 'loading') {
    return { mode: curatedFilled ? 'curated' : 'loading', card: curatedFilled };
  }
  const planner = mapEssentialGuideToLocalInfoCard(location, guide, {
    checkedAt,
    locale,
  });
  if (planner && verifiedFactSlots(planner).length > 0) {
    return { mode: 'planner', card: planner };
  }
  if (curatedFilled) return { mode: 'curated', card: curatedFilled };
  return { mode: 'empty', card: null };
}
