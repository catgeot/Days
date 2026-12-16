/**
 * Per-slug Korean tab SEO overrides (title / description prefix only).
 * @type {Record<string, Partial<Record<'gallery'|'planner'|'wiki'|'video'|'reviews'|'events', { title?: string, descriptionPrefix?: string }>>>}
 */
export const PLACE_SEO_KO_TAB_OVERRIDES = {
  'cocos-islands': {
    gallery: {
      title: '코코스 제도(Cocos Islands) 여행 사진 · 갤러리',
      descriptionPrefix: 'Cocos (Keeling) Islands',
    },
  },
};