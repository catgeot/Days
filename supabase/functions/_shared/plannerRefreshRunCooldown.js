export const PLANNER_REFRESH_FAILURE_COOLDOWN_MS = 24 * 60 * 60 * 1000;

function parseTime(value) {
  const ms = Date.parse(String(value ?? ''));
  return Number.isFinite(ms) ? ms : NaN;
}

function normId(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase();
}

function flattenRunResults(run) {
  const raw = run?.results;
  if (Array.isArray(raw)) return raw;
  if (raw && typeof raw === 'object') return Object.values(raw);
  return [];
}

/**
 * place_toolkit_refresh_runs 행에서 최근 검증 실패 place_id → 실패 시각(ms) 맵.
 */
export function buildRefreshFailureCooldownMap(refreshRuns = [], { now = new Date(), cooldownMs = PLANNER_REFRESH_FAILURE_COOLDOWN_MS } = {}) {
  const nowMs = new Date(now).getTime();
  const cutoff = nowMs - cooldownMs;
  const map = new Map();

  for (const run of refreshRuns || []) {
    const runMs = parseTime(run?.finished_at ?? run?.started_at);
    if (!Number.isFinite(runMs) || runMs < cutoff) continue;
    for (const row of flattenRunResults(run)) {
      if (row?.validation !== 'fail') continue;
      const id = normId(row?.placeId ?? row?.place_id);
      if (!id) continue;
      const prev = map.get(id);
      if (!prev || runMs > prev) map.set(id, runMs);
    }
  }
  return map;
}

export function isPlaceInRefreshFailureCooldown(placeId, failureMap, { now = new Date(), cooldownMs = PLANNER_REFRESH_FAILURE_COOLDOWN_MS } = {}) {
  const id = normId(placeId);
  if (!id || !failureMap || typeof failureMap.get !== 'function') return false;
  const failedAt = failureMap.get(id);
  if (!Number.isFinite(failedAt)) return false;
  return failedAt >= new Date(now).getTime() - cooldownMs;
}

export function listRefreshFailureCooldownPlaceIds(failureMap, { now = new Date(), cooldownMs = PLANNER_REFRESH_FAILURE_COOLDOWN_MS } = {}) {
  const ids = [];
  for (const [placeId, failedAt] of failureMap || []) {
    if (isPlaceInRefreshFailureCooldown(placeId, failureMap, { now, cooldownMs })) ids.push(placeId);
  }
  return ids.sort();
}