import { getWorldEventTimelineBucket } from './worldEventTimeline.js';
import { todayYmdKst } from './tripWindow.js';

/**
 * @param {{ startDate?: string, endDate?: string, recurrence?: string }} event
 * @param {string} [todayYmd]
 */
export function isWorldEventEnded(event, todayYmd = todayYmdKst()) {
  return getWorldEventTimelineBucket(event, todayYmd) === 'past';
}

/**
 * 종료된 반복 행사 — 다음 회차 일정이 SSOT에 없을 때 표시.
 * @param {{ startDate?: string, endDate?: string, recurrence?: string }} event
 * @param {string} [todayYmd]
 */
export function shouldShowWorldEventNextSeasonTbd(event, todayYmd = todayYmdKst()) {
  if (!isWorldEventEnded(event, todayYmd)) return false;
  const recurrence = String(event?.recurrence || '').trim();
  return recurrence === 'annual' || recurrence === 'tbd';
}