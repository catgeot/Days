import { isDomesticKoreaLocation } from '../../../utils/tourApiMatch.js';
import { shouldUsePlaceGalleryReadonlyOverview } from '../../../pages/Home/lib/placeDescText.js';

/** 국내 개요 로딩 줄 수. 흔한 개요 길이(5–6줄)에 맞춘다. */
export const DOMESTIC_OVERVIEW_TYPICAL_LINES = 6;

const CHAR_PX = 14;
const LINE_PX = 25;
const PARAGRAPH_GAP_PX = 14;

export function guessOverviewContentWidth(viewportWidth) {
  const vw = Number(viewportWidth);
  if (!Number.isFinite(vw) || vw <= 0) return 250;
  if (vw >= 1024) return Math.min(520, Math.round(vw * 0.28));
  return Math.max(180, Math.round(vw - 140));
}

export function estimateOverviewBodyPx(text, contentWidthPx) {
  const width = Math.max(120, Number(contentWidthPx) || 250);
  const perLine = Math.max(8, Math.floor(width / CHAR_PX));
  const raw = String(text || '').trim();
  const source = raw || '가'.repeat(DOMESTIC_OVERVIEW_TYPICAL_LINES * 16);
  const parts = source
    .split(/(?<=[.!?。…])\s+/)
    .map((part) => part.trim())
    .filter(Boolean);
  const blocks = parts.length ? parts : [source];
  let px = 0;
  blocks.forEach((part, index) => {
    const lines = Math.max(1, Math.ceil(Array.from(part).length / perLine));
    px += lines * LINE_PX;
    if (index > 0) px += PARAGRAPH_GAP_PX;
  });
  return px;
}

/**
 * 국내 읽기 전용 개요가 아직 없을 때 로딩 상자 높이.
 * 이미 본문이 있는 장소(프라하 등)는 0 — 스켈레톤을 키우지 않는다.
 */
export function domesticPendingSkeletonMinPx(location, _contentWidthPx) {
  if (!location || !isDomesticKoreaLocation(location)) return 0;
  if (!shouldUsePlaceGalleryReadonlyOverview(location)) return 0;
  return DOMESTIC_OVERVIEW_TYPICAL_LINES * LINE_PX;
}

/**
 * 글이 로딩 높이보다 짧으면 그 높이를 붙잡지 않는다.
 * 붙잡으면 한 문장 아래에 빈 공간이 남는다.
 */
export function overviewBodyHoldPx(loadingPx, naturalPx) {
  const loading = Math.ceil(Number(loadingPx) || 0);
  const natural = Math.ceil(Number(naturalPx) || 0);
  if (loading <= 0 || natural <= 0) return 0;
  if (natural + 1 < loading) return 0;
  return 0;
}
