/** Desktop hero — matches FestivalDetailSheet md:max-h-[min(46vh,28rem)] */
export const FESTIVAL_DETAIL_HERO_MD_MAX_HEIGHT_VH = 0.46;
export const FESTIVAL_DETAIL_HERO_MD_MAX_HEIGHT_REM = 28;

/**
 * @param {number} naturalWidth
 * @param {number} naturalHeight
 * @param {number} maxWidthPx
 * @param {number} maxHeightPx
 */
export function festivalDetailHeroBoxSize(
  naturalWidth,
  naturalHeight,
  maxWidthPx,
  maxHeightPx,
) {
  const nw = Number(naturalWidth);
  const nh = Number(naturalHeight);
  const maxW = Number(maxWidthPx);
  const maxH = Number(maxHeightPx);
  if (!Number.isFinite(nw) || !Number.isFinite(nh) || nw <= 0 || nh <= 0) return null;
  if (!Number.isFinite(maxW) || !Number.isFinite(maxH) || maxW <= 0 || maxH <= 0) return null;

  let width = maxH * (nw / nh);
  let height = maxH;
  if (width > maxW) {
    width = maxW;
    height = maxW * (nh / nw);
  }
  return { widthPx: width, heightPx: height, aspectRatio: nw / nh };
}

/**
 * object-contain painted width ÷ frame width (0–1).
 * @param {{ width: number, height: number }} frame
 * @param {{ width: number, height: number }} img
 */
export function festivalDetailHeroPaintedWidthShare(frame, img) {
  if (!frame?.width || !img?.naturalWidth || !img?.naturalHeight) return 0;
  const fit = Math.min(frame.width / img.naturalWidth, frame.height / img.naturalHeight);
  const paintedW = img.naturalWidth * fit;
  return paintedW / frame.width;
}