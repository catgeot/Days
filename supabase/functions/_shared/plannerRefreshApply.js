import { MAX_DAILY_LIMIT } from './plannerRefreshSelect.js';
import {
  PLANNER_REFRESH_DRY_RUN_SAMPLE,
  PLANNER_REFRESH_TOKEN_HEADER,
} from './plannerRefreshFlags.js';
import { plannerGuideTextLength } from './plannerRefreshValidate.js';

export function resolvePlannerRefreshExecutionLimit(limitArg) {
  const raw =
    Number.isFinite(Number(limitArg)) && Number(limitArg) > 0
      ? Math.floor(Number(limitArg))
      : PLANNER_REFRESH_DRY_RUN_SAMPLE;
  return Math.min(Math.max(1, raw), MAX_DAILY_LIMIT);
}

export function requirePlannerRefreshToken(env = {}) {
  const token = String(env.PLANNER_REFRESH_TOKEN ?? '').trim();
  if (!token) {
    const err = new Error('PLANNER_REFRESH_TOKEN unset — refusing batch toolkit refresh');
    err.code = 'planner_refresh_token_missing';
    throw err;
  }
  return token;
}

export function buildCatalogToolkitInvokeBody(placeId, catalogMeta, locale = 'ko') {
  const slug = String(placeId ?? '')
    .trim()
    .toLowerCase();
  const meta = catalogMeta && typeof catalogMeta === 'object' ? catalogMeta : {};
  const en = locale === 'en' || String(locale).startsWith('en');
  const locationName =
    (en ? meta.name_en || meta.name : meta.name || meta.name_en) || slug;
  return {
    placeId: slug,
    canonicalPlaceId: slug,
    locationName: String(locationName || slug),
    lat: meta.lat,
    lng: meta.lng,
    country: meta.country ?? meta.country_en ?? '',
    slug,
    locale: en ? 'en' : 'ko',
  };
}

export function buildPlannerRefreshEdgeHeaders({ token, supabaseKey }) {
  const key = String(supabaseKey ?? '').trim();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${key}`,
    apikey: key,
    [PLANNER_REFRESH_TOKEN_HEADER]: String(token ?? '').trim(),
  };
}

export function mapPlannerRefreshEdgeResult({
  placeId,
  reason,
  previousLength = 0,
  hadExisting = false,
  response = null,
  data = null,
  fetchError = null,
}) {
  const slug = String(placeId ?? '').toLowerCase();
  const base = {
    placeId: slug,
    slug,
    reason,
    previousLength,
    nextLength: previousLength,
    archived: false,
    updated: false,
    keptExisting: true,
    validation: 'fail',
    error: null,
    validationExcerpt: null,
  };
  if (fetchError) {
    return { ...base, error: String(fetchError) };
  }
  if (data?.success) {
    if (data.cached === true) {
      return {
        ...base,
        validation: 'fail',
        updated: false,
        keptExisting: true,
        error: 'cached_response_not_refreshed',
      };
    }
    const nextLength = data.essentialGuide
      ? plannerGuideTextLength(data.essentialGuide)
      : previousLength;
    return {
      ...base,
      validation: 'pass',
      archived: Boolean(hadExisting),
      updated: true,
      keptExisting: false,
      nextLength,
      error: null,
    };
  }
  const computedLength = data?.essentialGuide
    ? plannerGuideTextLength(data.essentialGuide)
    : previousLength;
  const nextLength =
    Number.isFinite(Number(data?.nextLength)) && Number(data.nextLength) > 0
      ? Number(data.nextLength)
      : computedLength;
  const keptExisting = data?.keptExisting !== false;
  const validationExcerpt =
    typeof data?.validationExcerpt === 'string' && data.validationExcerpt.trim()
      ? data.validationExcerpt.trim()
      : null;
  return {
    ...base,
    validation: 'fail',
    keptExisting,
    nextLength,
    validationExcerpt,
    error: data?.error || (response && !response.ok ? `http_${response.status}` : 'refresh_failed'),
  };
}

export async function invokePlannerRefreshPlaceToolkit({
  fetchImpl,
  supabaseUrl,
  supabaseKey,
  token,
  body,
}) {
  const base = String(supabaseUrl ?? '')
    .trim()
    .replace(/\/$/, '');
  if (!base || !supabaseKey) {
    throw new Error('supabase url and key required for toolkit refresh invoke');
  }
  const endpoint = `${base}/functions/v1/update-place-toolkit`;
  const headers = buildPlannerRefreshEdgeHeaders({ token, supabaseKey });
  let response;
  try {
    response = await fetchImpl(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });
  } catch (error) {
    return {
      response: null,
      data: null,
      fetchError: error?.message || String(error),
    };
  }
  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }
  return { response, data, fetchError: null };
}

export async function runPlannerRefreshApplyBatch({
  targets,
  catalog,
  fetchImpl = globalThis.fetch,
  supabaseUrl,
  supabaseKey,
  token,
}) {
  const results = [];
  for (const target of targets) {
    const placeId = target.placeId;
    const locale = target.locale || 'ko';
    const meta = typeof catalog?.get === 'function' ? catalog.get(placeId) : null;
    const body = buildCatalogToolkitInvokeBody(placeId, meta, locale);
    const previousLength = target.current?.length ?? 0;
    const hadExisting = Boolean(target.current?.present);
    const { response, data, fetchError } = await invokePlannerRefreshPlaceToolkit({
      fetchImpl,
      supabaseUrl,
      supabaseKey,
      token,
      body,
    });
    results.push(
      mapPlannerRefreshEdgeResult({
        placeId,
        reason: target.reason,
        previousLength,
        hadExisting,
        response,
        data,
        fetchError,
      }),
    );
  }
  return results;
}

/** apply 모드에서 persist·리포트 후 종료 코드 (failed>0 → 1). */
export function resolvePlannerRefreshApplyExitCode({ mode, log }) {
  if (mode !== 'apply') return 0;
  const failed = Number(log?.summary?.failed ?? 0);
  return failed > 0 ? 1 : 0;
}