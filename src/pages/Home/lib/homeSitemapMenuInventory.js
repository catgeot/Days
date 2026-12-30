/**
 * GAT-39 — site feature inventory vs sitemap menu (derived from App routes, LogoPanel, HomeUI, HomeGlobeMapbox).
 * Health tests assert every row is covered by menuItemKey or omitReason.
 *
 * @typedef {object} HomeSitemapFeatureInventoryRow
 * @property {string} featureId
 * @property {string} location
 * @property {string | null} menuItemKey
 * @property {string | null} omitReason
 */

/** @type {HomeSitemapFeatureInventoryRow[]} */
export const HOME_SITEMAP_FEATURE_INVENTORY = [
  { featureId: 'home_globe', location: '홈 `/` 지구본', menuItemKey: null, omitReason: '지구본 화면 본체·줌/회전은 검색·카테고리와 연동된 캔버스' },
  { featureId: 'explore_search', location: '탐색 모달 `/explore` 검색·대륙·테마 칩', menuItemKey: 'explore_search', omitReason: null },
  { featureId: 'explore_monthly', location: '탐색 모달 월별 추천 섹션', menuItemKey: 'monthly_picks', omitReason: null },
  { featureId: 'explore_themes', location: '탐색 모달 스타일별 칩', menuItemKey: 'theme_picks', omitReason: null },
  { featureId: 'home_search_bar', location: '홈 상단 검색창(스마트 검색)', menuItemKey: null, omitReason: '지구본 화면 고정 UI·메뉴는 탐색 모달 딥링크로 동일 기능 안내' },
  { featureId: 'home_category_chips', location: '홈 하단 카테고리(휴양·자연 등)', menuItemKey: null, omitReason: '지구본 뷰 전환 전용 칩·메뉴는 테마별 여행지(explore)와 같은 SSOT' },
  { featureId: 'globe_share_view', location: '지구본 툴바 공유', menuItemKey: null, omitReason: '현재 지도 카메라/URL 공유·지구본 화면에서만 의미 있음' },
  { featureId: 'globe_my_location', location: '지구본 툴바 내 위치', menuItemKey: null, omitReason: '브라우저 위치 권한·지구본 화면 전용' },
  { featureId: 'globe_return_space', location: '지구본 툴바 우주 복귀', menuItemKey: null, omitReason: '지구본 카메라 프리셋·화면 전용' },
  { featureId: 'globe_mobile_logbook', location: '지구본 툴바 모바일 로그북 링크', menuItemKey: 'review_hub', omitReason: null },
  { featureId: 'globe_theme_zen_pins', location: '홈 지구본 무드·Zen·핀·스카우트 삭제', menuItemKey: null, omitReason: '지구본 크롬 버튼·탐색 메뉴와 무관한 뷰 설정' },
  { featureId: 'mooni_chat', location: 'MOONi 채팅 모달', menuItemKey: 'mooni_ask', omitReason: null },
  { featureId: 'korea_festivals_hub', location: '`/korea` 축제 허브', menuItemKey: 'korea_festivals', omitReason: null },
  { featureId: 'world_events_hub', location: '`/world-events` 세계 행사', menuItemKey: 'world_events', omitReason: null },
  { featureId: 'korea_scenic', location: '`/korea/theme/scenic` 명승', menuItemKey: 'korea_scenic', omitReason: null },
  { featureId: 'travel_courses', location: '`/korea/theme/courses` 코스', menuItemKey: 'travel_courses', omitReason: null },
  { featureId: 'logbook_dashboard', location: '`/blog` 로그북 대시보드', menuItemKey: 'review_hub', omitReason: null },
  { featureId: 'review_hub', location: '`/blog` 리뷰 창고 허브', menuItemKey: 'review_hub', omitReason: null },
  { featureId: 'travelogues', location: '`/blog?type=travelogue` 기행문', menuItemKey: 'travelogues', omitReason: null },
  { featureId: 'how_reviews_made', location: '`/blog/how-reviews-are-made`', menuItemKey: 'how_reviews_made', omitReason: null },
  { featureId: 'write_entry', location: '`/blog/write` 기록 작성', menuItemKey: 'write_entry', omitReason: null },
  { featureId: 'ai_curation_hub', location: '`/blog#curation` 대시보드 AI 큐레이션 카드', menuItemKey: 'ai_curation', omitReason: null },
  { featureId: 'curation_studio', location: '`/blog/curation` 큐레이션 스튜디오', menuItemKey: 'curation_studio', omitReason: null },
  { featureId: 'logbook_calendar', location: '`/blog` 달력 칸', menuItemKey: 'calendar', omitReason: null },
  { featureId: 'social_reels', location: '`/social` 릴스 장소', menuItemKey: 'social_places', omitReason: null },
  { featureId: 'social_instagram', location: 'GATEO Instagram 프로필', menuItemKey: 'social_instagram', omitReason: null },
  { featureId: 'social_facebook', location: 'GATEO Facebook 페이지', menuItemKey: 'social_facebook', omitReason: null },
  { featureId: 'logo_bucket_list', location: '로고 패널 나의 버킷리스트', menuItemKey: 'my_bucket_list', omitReason: null },
  { featureId: 'logo_connected_agencies', location: '로고 패널 방문·연결 여행사', menuItemKey: 'connected_agencies', omitReason: null },
  { featureId: 'logo_profile_edit', location: '로고 패널 프로필 수정', menuItemKey: 'edit_profile', omitReason: null },
  { featureId: 'logo_my_travel_log', location: '로고 패널 내 여행 기록', menuItemKey: 'my_travel_log', omitReason: null },
  { featureId: 'logo_sign_in', location: '로고 패널 로그인 CTA', menuItemKey: 'sign_in', omitReason: null },
  { featureId: 'logo_sign_out', location: '로고 패널 로그아웃', menuItemKey: 'sign_out', omitReason: null },
  { featureId: 'auth_sign_up', location: '`/auth/signup`', menuItemKey: null, omitReason: '로그인 화면에서 회원가입 링크로 연결' },
  { featureId: 'place_card', location: '`/place/:slug` 장소 카드', menuItemKey: null, omitReason: '검색·지구본·명소 탐색 결과로 진입하는 상세 뷰' },
  { featureId: 'place_planner', location: '`/place/:slug/planner` 플래너 탭', menuItemKey: null, omitReason: '장소 카드·MOONi 맥락 전용·메뉴는 해당 장소 없이 진입 불가' },
  { featureId: 'about', location: '`/about`', menuItemKey: null, omitReason: '로고 패널 TrustLinkBar·푸터 링크' },
  { featureId: 'account_page', location: '`/account`', menuItemKey: 'edit_profile', omitReason: null },
  { featureId: 'qa_share', location: '`/qa/*` Preview 공유', menuItemKey: null, omitReason: '내부 QA·일반 사용자 메뉴 대상 아님' },
];

/**
 * @param {import('./homeSitemapMenu.js').HomeSitemapMenuGroup[]} groups
 * @returns {Set<string>}
 */
export function collectMenuItemKeysFromGroups(groups) {
  const keys = new Set();
  for (const group of groups) {
    for (const item of group.items) keys.add(item.itemKey);
  }
  return keys;
}