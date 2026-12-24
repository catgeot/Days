// Copy SSOT for editorial place-review AI labels and the place-card review section title.
// Screens and tests must import these constants — do not inline the phrases.
// Terms Article 3.6 review sentence lives in src/pages/Home/data/footerData.js
// and interpolates EDITORIAL_REVIEW_AI_NOTICE_KO / _EN. Change the notice here first,
// then confirm the terms clause still reads correctly.

export const EDITORIAL_REVIEW_AI_NOTICE_KO = 'AI 제작 · 공개 정보를 바탕으로 정리했어요';
export const EDITORIAL_REVIEW_AI_NOTICE_EN = 'AI-generated · compiled from public information';
export const EDITORIAL_REVIEW_AI_CHIP_KO = 'AI 제작';
export const EDITORIAL_REVIEW_AI_CHIP_EN = 'AI-generated';

export const PLACE_REVIEW_SECTION_TITLE_KO = '여행 리뷰';
export const PLACE_REVIEW_SECTION_TITLE_EN = 'Travel reviews';

export const EDITORIAL_REVIEW_TERMS_CLAUSE_KO =
  `GATEO 리뷰어가 작성한 편집 리뷰(장소 페이지 리뷰, 리뷰 창고)도 운영자가 공개된 자료와 현지 정보를 바탕으로 생성형 인공지능을 이용해 제작한 편집 콘텐츠이며, 작성자가 직접 방문한 후기가 아닙니다. 각 리뷰 상단의 «${EDITORIAL_REVIEW_AI_NOTICE_KO}» 표시로 이를 알려 드립니다.`;

export const EDITORIAL_REVIEW_TERMS_CLAUSE_EN =
  `Editorial reviews by GATEO reviewers (place page reviews and the review hub) are likewise editorial content produced by the operator using generative AI, based on publicly available materials and local information, and are not firsthand reviews by someone who visited. This is indicated by the "${EDITORIAL_REVIEW_AI_NOTICE_EN}" label at the top of each review.`;

export const EDITORIAL_REVIEW_TERMS_UPDATED = '2026-12-25';

export function isEditorialPlaceReview(review) {
  const flag = review?.is_editorial ?? review?.editorial;
  if (flag === true || flag === 1) return true;
  if (typeof flag === 'string') {
    const norm = flag.trim().toLowerCase();
    return norm === 'true' || norm === '1' || norm === 'yes';
  }
  return false;
}

export function editorialReviewAiNoticeCopy(locale) {
  return String(locale || '').toLowerCase().startsWith('en')
    ? EDITORIAL_REVIEW_AI_NOTICE_EN
    : EDITORIAL_REVIEW_AI_NOTICE_KO;
}

export function editorialReviewAiChipCopy(locale) {
  return String(locale || '').toLowerCase().startsWith('en')
    ? EDITORIAL_REVIEW_AI_CHIP_EN
    : EDITORIAL_REVIEW_AI_CHIP_KO;
}

export function placeReviewSectionTitleCopy(locale) {
  return String(locale || '').toLowerCase().startsWith('en')
    ? PLACE_REVIEW_SECTION_TITLE_EN
    : PLACE_REVIEW_SECTION_TITLE_KO;
}
