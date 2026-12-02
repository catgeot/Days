/** Deterministic KST wall time for picker e2e/captures: 2026-12-02 22:00 +09:00 */
export const EXPLORE_MONTHLY_PICKER_FIXTURE_NOW = new Date('2026-12-02T22:00:00+09:00');

/** @param {number} y @param {number} m calendar month 1–12 @param {number} d @param {number} [h] KST hour */
export function instantAtKst(y, m, d, h = 0) {
  return new Date(Date.UTC(y, m - 1, d, h - 9));
}