import { isGateoFloatingToolbarEnabled } from '../../../shared/gateoFeatureFlags.js';

/** 390 플로팅 툴바와 본문 글자 겹침 방지 (개요·현지 정보·명소 카드 등). */
export function placeGalleryMobileToolbarInsetClass() {
  return isGateoFloatingToolbarEnabled() ? 'max-lg:pr-14' : '';
}

/** 펼친 «입국» 행(dark)과 동일 — 접힌 현지 정보·더 보기 모드 링크 테두리 SSOT. */
export const PLACE_GALLERY_LOCAL_INFO_OPEN_BORDER_CLASS = 'border-amber-300/50';

export const PLACE_GALLERY_LOCAL_INFO_LIGHT_BORDER_CLASS = 'border-[#b45309]';

export const PLACE_GALLERY_TEXT_ROW_OUTER_CLASS = `rounded-xl border ${PLACE_GALLERY_LOCAL_INFO_OPEN_BORDER_CLASS} bg-white/[0.04]`;