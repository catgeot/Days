/**
 * 장소 slug별 갤러리 선두 사진·대표 alt SSOT (DB·TourAPI 순서 보정).
 *
 * @type {Record<string, {
 *   leadImageUrlIncludes?: string,
 *   promoteCaptionRe?: RegExp,
 *   demoteCaptionRe?: RegExp,
 *   leadAlt?: { ko: string, en?: string },
 * }>}
 */
export const PLACE_GALLERY_PHOTO_ORDER_OVERRIDES = {
  gongsanseong: {
    leadImageUrlIncludes: '3404541',
    promoteCaptionRe: /성곽|성벽|성문|금서루|공북루|광복루|만홍교|산성|공산성(?!연지)/,
    demoteCaptionRe: /공산성연지|연못가\s*누각|연지\s*\(/,
    leadAlt: {
      ko: '공주 공산성',
      en: 'Gongsanseong Fortress, Gongju',
    },
  },
};