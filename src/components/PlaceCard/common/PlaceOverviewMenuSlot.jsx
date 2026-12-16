import { OVERVIEW_MENU_SLOT_MIN_PX } from './placeFloatingToolbarScroll.js';

/**
 * 개요 단락 오른쪽 메뉴 칸.
 * 스크롤 후 버튼이 FAB로 빠져도 칸은 남아서 글 너비가 변하지 않는다.
 */
export default function PlaceOverviewMenuSlot() {
  return (
    <div
      data-place-overview-menu-slot=""
      className="relative w-11 shrink-0 self-stretch"
      style={{ minHeight: OVERVIEW_MENU_SLOT_MIN_PX }}
    />
  );
}
