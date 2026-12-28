import { PLANNER_REFRESH_TOKEN_HEADER } from './plannerRefreshFlags.js';

function readHeader(req, name) {
  if (!req?.headers) return '';
  if (typeof req.headers.get === 'function') {
    return String(req.headers.get(name) ?? req.headers.get(name.toLowerCase()) ?? '').trim();
  }
  const raw = req.headers[name] ?? req.headers[name.toLowerCase()];
  return String(raw ?? '').trim();
}

export function readPlannerRefreshTokenHeader(req) {
  return readHeader(req, PLANNER_REFRESH_TOKEN_HEADER);
}

/** 관리자 사용자 JWT를 저장하지 않는 배치 전용 시크릿 경로. 시크릿이 비면 fail-closed. */
export function resolvePlannerRefreshBatchAuth(req, env = {}) {
  const expected = String(env.PLANNER_REFRESH_TOKEN ?? '').trim();
  if (!expected) return { ok: false, reason: 'batch token unset' };
  const got = readPlannerRefreshTokenHeader(req);
  if (!got || got !== expected) return { ok: false, reason: 'batch token mismatch' };
  return { ok: true, reason: 'batch token' };
}

/**
 * 배치 헤더가 있으면 일반 경로로 폴백하지 않는다.
 * - 헤더 없음/빈 값 → absent (일반 호출)
 * - 헤더 + 유효 토큰 → batch
 * - 헤더 + 미설정/불일치 → rejected (401)
 */
export function resolvePlannerRefreshHeaderGate(req, env = {}) {
  const got = readPlannerRefreshTokenHeader(req);
  if (!got) return { kind: 'absent' };
  const batchAuth = resolvePlannerRefreshBatchAuth(req, env);
  if (batchAuth.ok) return { kind: 'batch', batchAuth };
  return {
    kind: 'rejected',
    status: 401,
    error:
      batchAuth.reason === 'batch token unset'
        ? 'planner refresh batch token not configured'
        : 'planner refresh batch token invalid',
  };
}

export function isPlannerRefreshBatchCaller(req, env = {}) {
  return resolvePlannerRefreshBatchAuth(req, env).ok;
}
