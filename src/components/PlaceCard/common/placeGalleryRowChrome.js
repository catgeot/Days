/** 플로팅 툴바 FAB는 탭 줄에 있어 갤러리 본문 우측 inset 불필요. */
export function placeGalleryMobileToolbarInsetClass() {
  return '';
}

/** 펼친 «입국» 행(dark)과 동일 — 접힌 현지 정보·더 보기 모드 링크 테두리 SSOT. */
export const PLACE_GALLERY_LOCAL_INFO_OPEN_BORDER_CLASS = 'border-amber-300/50';

export const PLACE_GALLERY_LOCAL_INFO_LIGHT_BORDER_CLASS = 'border-[#b45309]';

export const PLACE_GALLERY_TEXT_ROW_OUTER_CLASS = `rounded-xl border ${PLACE_GALLERY_LOCAL_INFO_OPEN_BORDER_CLASS} bg-white/[0.04]`;