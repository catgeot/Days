/**
 * 모바일 PlaceCard — 세로/가로 chrome·스크롤 inset SSOT
 * landscape-phone = Tailwind variant: max-width 1023px + landscape + max-height 500px (휴대 가로만)
 */

/** 가로 immersive — 짧은 landscape phone에서만 chrome 숨김 (1023×900 tablet landscape 제외) */
export const mobileLandscapeChromeHidden = 'landscape-phone:hidden';

/** 세로 — PlaceChatPanel 고정 헤더 높이 · 가로 immersive에서는 0 */
export const mobilePlaceHeaderInsetHeight =
  'calc(6.25rem + env(safe-area-inset-top, 0px))';

/**
 * 세로 — 스크롤 컨테이너 **밖** spacer (iOS: padding-top 스크롤 영역이 헤더 터치 가로채기 방지)
 * overflow-y-auto 요소에는 mobilePlaceHeaderScrollPadding 대신 본 클래스 + flex-1 스크롤 영역 사용.
 */
export const mobilePlaceHeaderSpacerClass =
  'shrink-0 lg:hidden landscape-phone:hidden h-[calc(6.25rem+env(safe-area-inset-top,0px))] pointer-events-none select-none';

/** 비스크롤·로딩 레이아웃용 — 스크롤 surface에는 spacer 사용 */
export const mobilePlaceHeaderScrollPadding =
  'pt-[calc(6.25rem+env(safe-area-inset-top,0px))] landscape-phone:pt-[env(safe-area-inset-top,0px)]';

/** 세로 — 하단 FAB·연관바 여유 · 가로 — safe-area만 */
export const mobilePlaceFooterScrollPadding =
  'pb-24 landscape-phone:pb-[env(safe-area-inset-bottom,0px)]';

/**
 * Fixed mobile city-chip bar clearance (PR #869 B6).
 * Class strings below repeat this literal so Tailwind can see them.
 */
export const mobilePlaceChipBarClearance =
  'max(9.5rem,calc(6rem+env(safe-area-inset-bottom,0px)+3.5rem))';

/**
 * PlaceChatPanel 연관 칩바 shadow-[0_-10px_30px…] 상방 그라데이션 — 출처 줄이 바 박스 위 16px이어도 흐리게 보이는 구간.
 */
export const mobilePlaceRelatedChipBarShadowBleed = '2.75rem';

/** 칩바 높이(safe-area 포함) + shadow bleed — 리뷰 스크롤 끝·scroll-padding SSOT */
export const mobilePlaceReviewsChipBarScrollClearance =
  'max(10rem,calc(max(9.5rem,calc(6rem+env(safe-area-inset-bottom,0px)+3.5rem))+2.75rem))';

/** 리뷰 — 하단 연관 칩바 + 그라데이션 위로 갤러리 출처가 또렷하게 보이게 */
export const mobilePlaceReviewsFooterScrollPadding =
  'pb-[max(10rem,calc(max(9.5rem,calc(6rem+env(safe-area-inset-bottom,0px)+3.5rem))+2.75rem))] scroll-pb-[max(10rem,calc(max(9.5rem,calc(6rem+env(safe-area-inset-bottom,0px)+3.5rem))+2.75rem))] landscape-phone:pb-[env(safe-area-inset-bottom,0px)] landscape-phone:scroll-pb-0';

/** 리뷰 하단 가로 갤러리 — 썸네일 출처와 액션 행 사이 간격(칩바 그라데이션과 겹침 완화) */
export const mobilePlaceReviewGalleryCreditTailInset =
  'max-lg:pb-[2.75rem] landscape-phone:pb-0';

/** 갤러리 그리드 — 하단 고정 연관 도시 칩바 + MOONi 여유 */
export const mobilePlaceGalleryFooterScrollPadding =
  'pb-[max(9.5rem,calc(6rem+env(safe-area-inset-bottom,0px)+3.5rem))] landscape-phone:pb-[env(safe-area-inset-bottom,0px)]';

/** 390px — 스크롤 본문 오른쪽 여백(right-3 + 44px 버튼 + 그림자 여유). 고정 헤더·탭 pill 행에는 쓰지 않음 */
export const mobilePlaceFloatingToolbarInset =
  'max-lg:pr-[4.75rem] landscape-phone:pr-0';

/** 390px — 탭 pill 행 오른쪽 툴바 열 확보(여백으로 pill 폭을 줄이지 않음) */
export const mobilePlaceFloatingToolbarTabGutterSpacer =
  'pointer-events-none hidden max-lg:block max-lg:shrink-0 max-lg:w-[4.75rem] landscape-phone:hidden';

/** lg+ 리뷰 헤더 — 가로 플로팅 툴바 행과 겹침 완화 */
export const desktopPlaceFloatingToolbarReviewsInset = 'lg:pr-[13.5rem]';

/**
 * 갤러리 «맨 위로» FAB — 스크롤 맨 끝 여유(본문 padding 변경 없음).
 * 높이 = FAB bottom offset + 버튼 높이(3rem) + 16px · 세로: bottom-24 · lg: bottom-8
 */
export const placeGalleryScrollToTopBottomSpacerClass =
  'h-[calc(6rem+3rem+1rem)] lg:h-[calc(2rem+3rem+1rem)] landscape-phone:h-0 shrink-0 pointer-events-none';
