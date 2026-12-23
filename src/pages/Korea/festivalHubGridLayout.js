/** Festival hub photo list — masonry columns (390 stays 2-col; wider viewports add columns). */
export const FESTIVAL_HUB_GRID_CLASS =
  'grid w-full grid-cols-2 items-start gap-1.5 md:grid-cols-3 md:gap-2 lg:grid-cols-4 lg:gap-2.5';

/** Wide landscape hub cards: full row on mobile/tablet; half row (2/4) on lg+ grid. */
export const FESTIVAL_HUB_GRID_WIDE_SLOT_CLASS =
  'col-span-2 md:col-span-3 lg:col-span-2 min-w-0';

export const FESTIVAL_HUB_GRID_WIDE_COMPANION_CLASS =
  'col-span-2 hidden min-w-0 flex-col lg:flex';

export const FESTIVAL_HUB_PHOTO_WIDE_MIN_RATIO = 1.3;
export const FESTIVAL_HUB_PHOTO_LANDSCAPE_MIN_RATIO = 1.05;

export const FESTIVAL_HUB_COLUMN_LANDSCAPE_ASPECT_RATIOS = [
  '0.78 / 1',
  '0.88 / 1',
  '0.82 / 1',
  '0.92 / 1',
];

const FESTIVAL_HUB_PHOTO_MIN_RATIO = 0.5;
const FESTIVAL_HUB_PHOTO_MAX_RATIO = 2;

export function festivalHubColumnLandscapeAspectRatio(slotIndex = 0) {
  const len = FESTIVAL_HUB_COLUMN_LANDSCAPE_ASPECT_RATIOS.length;
  const idx = ((Number(slotIndex) || 0) % len + len) % len;
  return FESTIVAL_HUB_COLUMN_LANDSCAPE_ASPECT_RATIOS[idx];
}

export function festivalHubPhotoLayout(naturalWidth, naturalHeight, options = {}) {
  const width = Number(naturalWidth);
  const height = Number(naturalHeight);
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return { aspectRatio: null, wide: false, enlargedLandscape: false };
  }
  const ratio = width / height;
  const clamped = Math.min(
    FESTIVAL_HUB_PHOTO_MAX_RATIO,
    Math.max(FESTIVAL_HUB_PHOTO_MIN_RATIO, ratio),
  );
  const isLandscape = ratio >= FESTIVAL_HUB_PHOTO_LANDSCAPE_MIN_RATIO;
  if (options?.inColumn && isLandscape) {
    return {
      aspectRatio: festivalHubColumnLandscapeAspectRatio(options.slotIndex),
      wide: false,
      enlargedLandscape: true,
    };
  }
  return {
    aspectRatio: `${clamped} / 1`,
    wide: ratio >= FESTIVAL_HUB_PHOTO_WIDE_MIN_RATIO,
    enlargedLandscape: false,
  };
}

/**
 * Split items into column runs vs standalone wide rows so wide cards span full width
 * while non-wide runs flow in independent masonry flex columns without WebKit multicol fragmentation.
 */
export function partitionFestivalHubSegments(
  items,
  isWideItem,
  minColumnEntries = 2,
) {
  const minCols = Math.max(1, Number(minColumnEntries) || 2);
  const segments = [];
  let currentEntries = [];
  const list = items || [];
  for (let index = 0; index < list.length; index += 1) {
    const item = list[index];
    const lastSeg = segments[segments.length - 1];
    const canBreakAtStart =
      currentEntries.length === 0 && lastSeg?.type !== 'wide';
    const canBreakAfterBalancedColumns =
      currentEntries.length >= minCols &&
      currentEntries.length % minCols === 0;
    const canBreakWide = canBreakAtStart || canBreakAfterBalancedColumns;
    if (canBreakWide && isWideItem?.(item, index)) {
      if (currentEntries.length > 0) {
        segments.push({ type: 'columns', entries: currentEntries });
        currentEntries = [];
      }
      segments.push({ type: 'wide', entry: { item, index } });
    } else {
      currentEntries.push({ item, index });
    }
  }
  if (currentEntries.length > 0) {
    if (
      currentEntries.length < minCols &&
      segments.length > 0 &&
      segments[segments.length - 1].type === 'wide'
    ) {
      const prevWide = segments.pop();
      segments.push({
        type: 'columns',
        entries: [prevWide.entry, ...currentEntries],
      });
    } else {
      segments.push({ type: 'columns', entries: currentEntries });
    }
  }
  return segments;
}

export function distributeFestivalHubMasonryColumns(
  entries,
  columnCount = 2,
  estimateHeight,
) {
  const count = Math.max(1, Number(columnCount) || 2);
  const cols = Array.from({ length: count }, () => []);
  const list = entries || [];
  if (typeof estimateHeight !== 'function') {
    for (let i = 0; i < list.length; i += 1) {
      cols[i % count].push(list[i]);
    }
    return cols.filter((col) => col.length > 0);
  }
  const heights = Array.from({ length: count }, () => 0);
  for (let i = 0; i < list.length; i += 1) {
    let best = 0;
    for (let c = 1; c < count; c += 1) {
      if (heights[c] < heights[best]) best = c;
    }
    cols[best].push(list[i]);
    heights[best] += Math.max(0.1, Number(estimateHeight(list[i], i)) || 1);
  }
  return cols.filter((col) => col.length > 0);
}

/** PC hub cards — keep photo+title+date on the first screen. */
export const FESTIVAL_HUB_GRID_THUMB_MAX_HEIGHT_CLASS =
  'lg:max-h-[15.5rem]';

/**
 * At 4-col desktop, pair each wide card with up to two list cards in the remaining columns.
 * Mobile/tablet keep partition output unchanged (wide rows still span full width).
 */
export function planFestivalHubGridRender(segments, columnCount = 2) {
  const list = segments || [];
  const cols = Math.max(1, Number(columnCount) || 2);
  if (cols !== 4) {
    return list.map((seg) => ({ type: 'segment', seg }));
  }
  const plan = [];
  for (let i = 0; i < list.length; i += 1) {
    const seg = list[i];
    if (seg.type !== 'wide') {
      plan.push({ type: 'segment', seg });
      continue;
    }
    const next = list[i + 1];
    if (next?.type === 'columns' && next.entries?.length) {
      const companions = next.entries.slice(0, 2);
      const remainder = next.entries.slice(companions.length);
      plan.push({ type: 'wideRow', wide: seg.entry, companions });
      if (remainder.length) {
        plan.push({ type: 'segment', seg: { type: 'columns', entries: remainder } });
      }
      i += 1;
      continue;
    }
    plan.push({ type: 'wideRow', wide: seg.entry, companions: [] });
  }
  return plan;
}

/** Flat nationwide grid: minimum eager band (chip view can show more tiles per row). */
export const FESTIVAL_HUB_GRID_EAGER_THUMB_COUNT = 12;

/** First-screen eager thumbs scale with masonry columns (cold visit — avoid lazy under scrollport). */
export function festivalHubGridEagerThumbCount(columnCount = 2) {
  const cols = Math.max(1, Number(columnCount) || 2);
  return Math.max(FESTIVAL_HUB_GRID_EAGER_THUMB_COUNT, cols * 6);
}

/** Extra list bottom pad on mobile so fixed 「위로」 does not cover grid meta lines. */
export const FESTIVAL_HUB_GRID_MOBILE_SCROLL_PAD_CLASS =
  'festival-hub-grid-list-scroll-pad';

/** Mobile-only: center 「위로」 below grid so right-column meta stays readable. */
/** Center with inset+mx-auto so translate-y show/hide does not cancel horizontal centering. */
export const FESTIVAL_HUB_GRID_SCROLL_TOP_BOTTOM_CLASS =
  'bottom-[max(3rem,calc(env(safe-area-inset-bottom)+2.35rem))] left-0 right-0 mx-auto w-max';
