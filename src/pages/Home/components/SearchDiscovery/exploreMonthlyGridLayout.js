/** Below md: layout B (hero, half tiles, wide). md+: equal columns, lg+: three. */

export const EXPLORE_MONTHLY_PICK_LAYOUT_B_GRID_CLASS =
  'grid w-full min-w-0 grid-cols-12 auto-rows-min gap-x-3 gap-y-4 sm:gap-x-4 sm:gap-y-5';

/** Same width and 16:9 photo in every cell. 2 columns from md, 3 from lg. */
export const EXPLORE_MONTHLY_PICK_UNIFORM_GRID_CLASS =
  'grid w-full min-w-0 grid-cols-2 items-start gap-x-3 gap-y-4 sm:gap-x-4 sm:gap-y-5 lg:grid-cols-3';

/**
 * @param {number} index
 * @param {string} slug
 */
export function resolveExploreMonthlyPickLayoutBGridClass(index, slug) {
  if (index === 0) return 'col-span-12';
  if (index === 1 || index === 2 || index === 4 || index === 5) return 'col-span-6';
  if (index === 3 || String(slug || '').toLowerCase() === 'jeju') return 'col-span-12';
  return 'col-span-6';
}

/**
 * @param {number} index
 * @param {string} slug
 * @returns {'hero' | 'wide' | 'tile'}
 */
export function resolveExploreMonthlyPickLayoutBVariant(index, slug) {
  if (index === 0) return 'hero';
  if (index === 3 || String(slug || '').toLowerCase() === 'jeju') return 'wide';
  return 'tile';
}

