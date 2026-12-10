import { getCollapsedPreviewText } from './placeReviewContentBlocks.js';
import { reviewPlainTextForAccessibility } from './reviewInlineMarkdown.js';

const BADGE_PREFIX = 'GATEO 리뷰어 · ';
const VISIT_STORY_TITLE_MAX = 40;
export const PLACE_VISIT_STORY_CARD_LINE_MAX = 36;
/** Horizontal carousel cap — 390 ≈1.3 cards/screen (~5 swipes); 1280 ≈3.5 (<2 screens). */
export const PLACE_VISIT_STORY_CARD_MAX = 6;
export const PLACE_VISIT_STORY_VIEW_ALL_MIN = 7;

/** Longest particle first so `에서` wins over `에`. */
const PLACE_NAME_PARTICLES = ['에서', '은', '는', '이', '가', '을', '를', '의', '에', '와', '과', '도'];

/** Short persona label for compare/sort (strips display prefix from DB values). */
export function normalizePersonaLabel(personaLabel) {
  let label = (personaLabel || '').trim();
  if (!label) return '';
  if (label.startsWith(BADGE_PREFIX)) {
    label = label.slice(BADGE_PREFIX.length).trim();
  } else if (label.startsWith('GATEO 리뷰어')) {
    label = label.slice('GATEO 리뷰어'.length).replace(/^[·\s]+/, '').trim();
  }
  return label;
}

function appendVisitStoryEllipsis(text) {
  const trimmed = String(text || '').trim().replace(/[.。!?]+$/u, '').trim();
  if (!trimmed) return String(text || '').trim();
  return `${trimmed}…`;
}

function truncateVisitStoryPlain(plain, maxLen) {
  if (!plain) return '';
  if (plain.length <= maxLen) return plain;

  const slice = plain.slice(0, maxLen);
  const sentenceBreak = Math.max(
    slice.lastIndexOf('. '),
    slice.lastIndexOf('! '),
    slice.lastIndexOf('? '),
    slice.lastIndexOf('。'),
  );
  if (sentenceBreak >= Math.floor(maxLen * 0.45)) {
    return plain.slice(0, sentenceBreak + 1).trim();
  }

  const wordBreak = slice.lastIndexOf(' ');
  if (wordBreak >= Math.floor(maxLen * 0.35)) {
    return appendVisitStoryEllipsis(slice.slice(0, wordBreak));
  }
  return appendVisitStoryEllipsis(slice);
}

/**
 * Short label for «다녀온 이야기» rows (place_reviews has no title column).
 * @param {{ content?: string, content_blocks?: unknown, is_editorial?: boolean }} review
 * @param {number} [maxLen]
 */
export function placeReviewVisitStoryDisplayTitle(review, maxLen = VISIT_STORY_TITLE_MAX) {
  const raw = getCollapsedPreviewText(review);
  const plain = reviewPlainTextForAccessibility(raw).replace(/\s+/g, ' ').trim();
  return truncateVisitStoryPlain(plain, maxLen);
}

function reviewKeyLinePlain(review) {
  const raw = getCollapsedPreviewText(review);
  return reviewPlainTextForAccessibility(raw).replace(/\s+/g, ' ').trim();
}

/** Drop parenthetical foreign glosses and «공식 안내» insertions from a list line. */
export function stripPlaceReviewKeyLineInsertions(text) {
  return String(text || '')
    .replace(/[（(][^）)]*(?:[A-Za-z\u00C0-\u024F]|공식\s*안내)[^）)]*[）)]/g, '')
    .replace(/공식\s*안내/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,，.])/g, '$1')
    .trim();
}

function nameMatchLength(text, name) {
  if (!name || name.length < 2) return 0;
  if (text.startsWith(name)) return name.length;
  if (/[A-Za-z]/.test(name) && text.toLowerCase().startsWith(name.toLowerCase())) {
    return name.length;
  }
  return 0;
}

/**
 * Drop a leading place name plus Korean particle (`프라하는 …` → `…`).
 * @param {string} text
 * @param {Array<string | null | undefined>} [placeNames]
 */
export function stripPlaceNamePrefix(text, placeNames) {
  let value = stripPlaceReviewKeyLineInsertions(text);
  if (!value) return '';
  const names = [...(placeNames || [])]
    .map((name) => String(name || '').trim())
    .filter((name) => name.length >= 2)
    .sort((a, b) => b.length - a.length);
  for (const name of names) {
    const matched = nameMatchLength(value, name);
    if (!matched) continue;
    const rest = value.slice(matched);
    const particle = PLACE_NAME_PARTICLES.find((item) => rest.startsWith(item));
    if (!particle) continue;
    const next = rest.slice(particle.length).replace(/^[\s,·]+/, '').trim();
    if (!next) continue;
    value = next;
    break;
  }
  return value;
}

function syllableHead(text, count = 4) {
  return Array.from(String(text || '')).slice(0, count).join('');
}

function shiftPastSharedOpening(text) {
  const commaAt = String(text).search(/[,，、]/);
  if (commaAt >= 0) {
    const after = text.slice(commaAt + 1).trim();
    if (Array.from(after).length >= 4) return after;
  }
  const sentence = String(text).search(/[.!?。]\s+/);
  if (sentence >= 0) {
    const after = text.slice(sentence).replace(/^[.!?。]\s*/, '').trim();
    if (Array.from(after).length >= 4) return after;
  }
  return '';
}

/** When sibling lines share the first 4 syllables, move the later line to the next clause. */
export function disambiguatePlaceReviewKeyLines(lines) {
  const seen = new Set();
  return (lines || []).map((line) => {
    let next = String(line || '').trim();
    const head = syllableHead(next);
    if (head && seen.has(head)) {
      const shifted = shiftPastSharedOpening(next);
      const shiftedHead = syllableHead(shifted);
      if (shifted && shiftedHead && shiftedHead !== head) next = shifted;
    }
    const nextHead = syllableHead(next);
    if (nextHead) seen.add(nextHead);
    return next;
  });
}

/**
 * Shared key line for place-card review cards and the review warehouse cards.
 * Does not read a title column. Prefix strip runs only when place names are passed.
 * @param {Array<object>} reviews
 * @param {Array<string | null | undefined>} placeNames
 * @param {number} [maxLen]
 */
export function buildPlaceReviewKeyLines(reviews, placeNames, maxLen = VISIT_STORY_TITLE_MAX) {
  const drafts = (reviews || []).map((review) => stripPlaceNamePrefix(reviewKeyLinePlain(review), placeNames));
  return disambiguatePlaceReviewKeyLines(drafts).map((line) => truncateVisitStoryPlain(line, maxLen));
}

/**
 * Warehouse grid: disambiguate within one place, not across cities.
 * @param {Array<object>} reviews
 * @param {{ maxLen?: number, namesFor?: (review: object) => Array<string | null | undefined>, placeKey?: (review: object) => string }} options
 */
export function buildPlaceReviewKeyLinesByPlace(reviews, options = {}) {
  const maxLen = options.maxLen ?? 72;
  const namesFor = options.namesFor || ((review) => [review?.place_name]);
  const placeKey = options.placeKey || ((review) => String(review?.place_slug || ''));
  const buckets = new Map();
  (reviews || []).forEach((review, index) => {
    const key = placeKey(review) || `__row_${index}`;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(index);
  });
  const lines = new Array((reviews || []).length).fill('');
  for (const indexes of buckets.values()) {
    const subset = indexes.map((index) => reviews[index]);
    const built = buildPlaceReviewKeyLines(subset, namesFor(subset[0]), maxLen);
    indexes.forEach((index, offset) => {
      lines[index] = built[offset];
    });
  }
  return lines;
}

export function placeVisitStoriesShowViewAll(reviewCount) {
  return Number(reviewCount) >= PLACE_VISIT_STORY_VIEW_ALL_MIN;
}

export function placeReviewVisibleInVisitStories(review) {
  return review?.is_public === true && Boolean(placeReviewVisitStoryDisplayTitle(review));
}

export function isUserReviewForStats(review) {
  return !review?.is_editorial;
}

export function formatGateoReviewerBadge(personaLabel) {
  return normalizePersonaLabel(personaLabel);
}
