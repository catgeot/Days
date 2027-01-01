import { MONTHLY_PICKS } from '../data/spotTraits.js';
import { seoulExploreCalendarParts } from './exploreMonthlyPicks.js';

const EN_MONTH_BY_TOKEN = {
  january: 1,
  jan: 1,
  february: 2,
  feb: 2,
  march: 3,
  mar: 3,
  april: 4,
  apr: 4,
  may: 5,
  june: 6,
  jun: 6,
  july: 7,
  jul: 7,
  august: 8,
  aug: 8,
  september: 9,
  sep: 9,
  sept: 9,
  october: 10,
  oct: 10,
  november: 11,
  nov: 11,
  december: 12,
  dec: 12,
};

/** @param {string | null | undefined} when */
export function parseExploreWhenMonthNumber(when) {
  const raw = String(when ?? '').trim().toLowerCase();
  if (!raw) return null;
  const numeric = Number(raw);
  if (Number.isInteger(numeric) && numeric >= 1 && numeric <= 12) return numeric;
  return EN_MONTH_BY_TOKEN[raw] ?? null;
}

/**
 * @param {string | null | undefined} when
 * @param {Date} [now]
 * @param {Record<string, unknown>} [picks]
 * @returns {string | null} MONTHLY_PICKS key (YYYY-MM)
 */
export function resolveExploreWhenMonthPickKey(
  when,
  now = new Date(),
  picks = MONTHLY_PICKS,
) {
  const month = parseExploreWhenMonthNumber(when);
  if (!month) return null;
  /** @type {string[]} */
  const candidates = [];
  for (const key of Object.keys(picks)) {
    const mm = Number(String(key).split('-')[1]);
    if (mm === month) candidates.push(key);
  }
  if (!candidates.length) return null;
  const { year } = seoulExploreCalendarParts(now);
  const sameYear = candidates.filter((key) => Number(key.split('-')[0]) === year);
  const pool = sameYear.length ? sameYear : candidates;
  pool.sort((a, b) => String(a).localeCompare(String(b)));
  return pool[0] ?? null;
}