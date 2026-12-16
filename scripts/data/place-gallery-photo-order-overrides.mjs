/**
 * 장소 slug별 갤러리 선두 사진·대표 alt SSOT (DB·TourAPI 순서 보정).
 *
 * @type {Record<string, {
 *   leadImageUrlIncludes?: string,
 *   promoteUrlIncludes?: string[],
 *   demoteUrlIncludes?: string[],
 *   promoteCaptionRe?: RegExp,
 *   demoteCaptionRe?: RegExp,
 *   leadAlt?: { ko: string, en?: string },
 * }>}
 */
export const PLACE_GALLERY_PHOTO_ORDER_OVERRIDES = {
  gongsanseong: {
    /** 운영 TourAPI cms2 낮 성벽·성문 (390 QA 후보). 갤러리 목록에 실제 포함됨. */
    leadImageUrlIncludes: '2500282',
    promoteUrlIncludes: ['2500283', '2500282'],
    /** 야간· scenic SSOT(목록 밖)·연지 CMS — 선두·앞쪽 금지 */
    demoteUrlIncludes: [
      '1137688',
      '3404541',
      '4125137',
      '4125136',
      '4125135',
      '4125134',
      '4125133',
    ],
    promoteCaptionRe: /성곽|성벽|성문|금서루|공북루|광복루|만홍교|산성|공산성(?!연지)/,
    demoteCaptionRe: /공산성연지|연못가\s*누각|연지\s*\(|야경|야간|night/i,
    leadAlt: {
      ko: '공주 공산성',
      en: 'Gongsanseong Fortress, Gongju',
    },
  },
};