/** 운영 쓰기·수동 cron 표시는 env 값이 정확히 on 일 때만. GHA schedule 은 trigger 로 cron 기록. */

export const PLANNER_REFRESH_DAILY_LIMIT = 10;
export const PLANNER_REFRESH_DRY_RUN_SAMPLE = 5;
export const PLANNER_REFRESH_CORE_MONTHS = 6;
export const PLANNER_REFRESH_LONGTAIL_MONTHS = 12;
export const PLANNER_REFRESH_ARCHIVE_REASON = 'periodic-refresh';
export const PLANNER_REFRESH_TOKEN_HEADER = 'x-planner-refresh-token';
export const PLANNER_REFRESH_MODEL = 'gemini-3.8-flash';

export function isPlannerRefreshApplyEnabled(env = {}) {
  return String(env.PLANNER_REFRESH_APPLY ?? '')
    .trim()
    .toLowerCase() === 'on';
}

export function isPlannerRefreshCronEnabled(env = {}) {
  return String(env.PLANNER_REFRESH_CRON_ENABLED ?? '')
    .trim()
    .toLowerCase() === 'on';
}

export function resolvePlannerRefreshCronEnabled({ trigger = 'cli', env = {} } = {}) {
  if (String(trigger).trim().toLowerCase() === 'schedule') return true;
  return isPlannerRefreshCronEnabled(env);
}

export function resolvePlannerRefreshMode({ applyRequested = false, env = {} } = {}) {
  if (applyRequested && isPlannerRefreshApplyEnabled(env)) return 'apply';
  return 'dry_run';
}
