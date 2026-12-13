import { normalizePersonaLabel } from '../utils/placeReviewEditorial.js';

const PERSONA_TAGLINES_KO = Object.freeze({
  미식갑니다: '맛집과 로컬 식당 위주로 본 여행지',
  야경렌즈: '밤 풍경과 조명이 돋보이는 코스',
  흥이난다: '축제·공연 분위기를 전해 주는 시선',
  로컬하루: '현지인 하루 일과에 가까운 동선',
  느린산책: '걷기 좋은 길과 여유로운 산책',
  가족나들이: '가족과 함께하기 좋은 무리 없는 동선',
  문턱없이: '처음 가도 부담 없는 쉬운 여행지',
});

const PERSONA_TAGLINES_EN = Object.freeze({
  미식갑니다: 'Restaurants and local food first',
  야경렌즈: 'Night views and after-dark highlights',
  흥이난다: 'Festivals, shows, and on-site energy',
  로컬하루: 'A day-in-the-life local rhythm',
  느린산책: 'Walkable streets at an easy pace',
  가족나들이: 'Family-friendly, low-hassle outings',
  문턱없이: 'Easy picks for first-time visitors',
});

/**
 * @param {string | null | undefined} raw
 */
function trimPersonaField(raw) {
  return typeof raw === 'string' ? raw.trim() : '';
}

/**
 * Optional per-row intro; falls back to static persona taglines.
 * @param {{ persona_label?: string | null, persona_subtitle?: string | null, persona_intro?: string | null }} [review]
 * @param {'ko' | 'en'} [lang]
 */
export function resolveLogbookReviewPersonaTagline(review, lang = 'ko') {
  const inline =
    trimPersonaField(review?.persona_subtitle) || trimPersonaField(review?.persona_intro);
  if (inline) return inline;

  const key = normalizePersonaLabel(review?.persona_label);
  if (!key) return '';

  const table = lang === 'en' ? PERSONA_TAGLINES_EN : PERSONA_TAGLINES_KO;
  return table[key] || '';
}