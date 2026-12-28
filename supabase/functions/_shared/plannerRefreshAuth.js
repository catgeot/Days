import { PLANNER_REFRESH_TOKEN_HEADER } from './plannerRefreshFlags.js';

function readHeader(req, name) {
  if (!req?.headers) return '';
  if (typeof req.headers.get === 'function') {
    return String(req.headers.get(name) ?? req.headers.get(name.toLowerCase()) ?? '').trim();
  }
  const raw = req.headers[name] ?? req.headers[name.toLowerCase()];
  return String(raw ?? '').trim();
}

/** 관리자 사용자 JWT를 저장하지 않는 배치 전용 시크릿 경로. 시크릿이 비면 fail-closed. */
export function resolvePlannerRefreshBatchAuth(req, env = {}) {
  const expected = String(env.PLANNER_REFRESH_TOKEN ?? '').trim();
  if (!expected) return { ok: false, reason: 'batch token unset' };
  const got = readHeader(req, PLANNER_REFRESH_TOKEN_HEADER);
  if (!got || got !== expected) return { ok: false, reason: 'batch token mismatch' };
  return { ok: true, reason: 'batch token' };
}

export function isPlannerRefreshBatchCaller(req, env = {}) {
  return resolvePlannerRefreshBatchAuth(req, env).ok;
}
