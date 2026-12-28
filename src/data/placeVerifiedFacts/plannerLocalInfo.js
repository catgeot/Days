import { CITY_SLOT_IDS, verifiedSlot } from './schema.js';
import { verifiedFactSlots } from './localInfoLayout.js';
import { essentialGuideHasContent } from '../../utils/toolkitPlaceIdResolve.js';
import { classifyHref, stripSingleAsteriskEmphasis } from '../../utils/placeInfoMarkdown.js';
import { applyCountryEntryFeesToPreTravelItems } from '../countryEntryExtra.js';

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
  const airport = joinParts([
    firstAdvice(guide, ['airport_transfer']),
    firstAdvice(guide, ['transport']),
  ]);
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
