import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  isKnownTravelSpotSlug,
  resolveCanonicalPlaceId,
} from "../_shared/resolveCanonicalPlaceId.ts";
import { isRegionalGatewayIata, REGIONAL_GATEWAY_IATAS_BY_SLUG } from "../_shared/regionalGatewayIatas.ts";
import { parseGeminiJsonText } from "../_shared/parseGeminiJson.ts";
import { GEMINI_WRITE_TRY_ORDER } from "../_shared/geminiModels.ts";
import { thinkingConfigForBodyText } from "../_shared/gemini/thinkingConfig.js";
import { resolveToolkitCreationGate } from "../_shared/toolkitCreationGate.js";
import { gateCanonicalPlaceWriteKeyWithAlias } from "../_shared/placeWriteGate.js";
import { toolkitPromptToday } from "../_shared/toolkitPromptDate.js";
import { buildToolkitPrompts } from "../_shared/toolkitPrompts.js";
import {
  isToolkitDomesticKoreaPlace,
  resolveToolkitDomesticArrivalAirport,
} from "../_shared/toolkitDomesticArrivalAirport.js";
import {
  fetchToolkitCountryEntryInfo,
  resolveToolkitCountryEntryLookup,
} from "../_shared/toolkitCountryEntryInfo.js";
import toolkitAirportCoords from "../_shared/toolkitAirportCoords.json" with { type: "json" };
import { resolvePlannerRefreshHeaderGate } from "../_shared/plannerRefreshAuth.js";
import {
  isPlannerRefreshApplyEnabled,
  PLANNER_REFRESH_MODEL,
} from "../_shared/plannerRefreshFlags.js";
import { archivePlannerRowBeforeRefresh } from "../_shared/plannerRefreshArchive.js";
import { mergePlannerPreTravelFromPrevious } from "../_shared/plannerRefreshPreTravelMerge.js";
import {
  buildPlannerRefreshValidationFailureExcerpt,
  plannerGuideTextLength,
  validatePlannerRefreshGuide,
} from "../_shared/plannerRefreshValidate.js";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-planner-refresh-token',
};

const MAX_DESTINATION_AIRPORT_KM = 900;

/** hub + airportsIndex 공유 SSOT — `npm run generate:toolkit-airport-coords` */
const AIRPORT_COORDS: Record<string, { lat: number; lng: number }> =
  (toolkitAirportCoords as { byIata?: Record<string, { lat: number; lng: number }> })?.byIata ??
  {};

function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function clampRegionalGatewayIatas(
  guide: Record<string, unknown>,
  slug?: string | null
): Record<string, unknown> {
  const key = String(slug ?? '').trim().toLowerCase();
  const allowed = key ? REGIONAL_GATEWAY_IATAS_BY_SLUG[key] : null;
  if (!allowed?.length) return guide;

  const next: Record<string, unknown> = { ...guide, primary_arrival_airports_iata: [...allowed] };

  if (Array.isArray(next.journey_timeline)) {
    const allowedSet = new Set(allowed.map((c) => c.toUpperCase()));
    next.journey_timeline = (next.journey_timeline as Array<Record<string, unknown>>).map((step) => {
      if (!step?.title || typeof step.title !== 'string') return step;
      let title = step.title;
      for (const m of title.matchAll(/\(([A-Z]{3})\)/g)) {
        if (!allowedSet.has(m[1])) {
          title = title.replace(`(${m[1]})`, '').replace(/\s{2,}/g, ' ').trim();
        }
      }
      return { ...step, title };
    });
  }

  return next;
}

function validateEssentialGuideForLocation(
  guide: Record<string, unknown>,
  locationName: string,
  lat?: number,
  lng?: number,
  slug?: string | null
): string | null {
  const slugKey = String(slug ?? '').trim().toLowerCase();
  const regionalAllowed = slugKey ? REGIONAL_GATEWAY_IATAS_BY_SLUG[slugKey] : null;

  if (Number.isFinite(lat) && Number.isFinite(lng)) {
    const iatas = Array.isArray(guide.primary_arrival_airports_iata)
      ? (guide.primary_arrival_airports_iata as string[])
      : [];
    const checked: string[] = [];
    let anyNear = false;

    for (const raw of iatas) {
      const code = String(raw).trim().toUpperCase();
      if (!code) continue;
      if (isRegionalGatewayIata(slug, code)) {
        anyNear = true;
        continue;
      }
      if (regionalAllowed?.length && !regionalAllowed.includes(code)) {
        return `도착 공항 ${code}은(는) 「${locationName}」 허용 관문(${regionalAllowed.join(', ')})이 아닙니다.`;
      }
      const coords = AIRPORT_COORDS[code];
      if (!coords) continue;
      checked.push(code);
      if (distanceKm(lat as number, lng as number, coords.lat, coords.lng) <= MAX_DESTINATION_AIRPORT_KM) {
        anyNear = true;
      }
    }

    // 원거리 국제 관문(EZE)+로컬(SLA) 혼합은 로컬이 있으면 통과 · 전부 원거리만이면 거부
    if (checked.length > 0 && !anyNear) {
      return `도착 공항 ${checked.join(', ')}이(가) 「${locationName}」 위치와 맞지 않습니다. AI 응답이 잘못되었을 수 있습니다.`;
    }
  }

  return null;
}

function normalizeToolkitLocale(raw: unknown): 'ko' | 'en' {
  const v = String(raw ?? '').trim().toLowerCase();
  return v === 'en' ? 'en' : 'ko';
}

function buildCoordHint(
  destLat: number | undefined,
  destLng: number | undefined,
  country: unknown,
  locale: 'ko' | 'en'
): string {
  if (Number.isFinite(destLat) && Number.isFinite(destLng)) {
    return locale === 'en'
      ? ` (lat ${destLat}, lng ${destLng}${country ? `, ${country}` : ''})`
      : ` (위도 ${destLat}, 경도 ${destLng}${country ? `, ${country}` : ''})`;
  }
  return country ? (locale === 'en' ? ` (${country})` : ` (${country})`) : '';
}

// ---------------------------------------------------------------------------
// Caller auth + cost guard (security 2026-10-02)
// - 기존 내용이 있는 행 덮어쓰기(Force Update 포함) = 관리자만 (TOOLKIT_ADMIN_USER_IDS)
// - 빈 툴킷 최초 생성 = 모든 사용자(익명 포함). 등록 slug는 canonicalPlaceIdMap 기준,
//   미등록 장소(uiPlace 등)는 검증된 place_id 키로 허용 (toolkitCreationGate)
// - 등록 slug의 비관리자 프롬프트 지명 = slug 또는 그 slug의 place_alias.alias 와 일치할 때만
// - 비관리자 최종 저장 = 이 요청의 claim 시각 + 본문이 여전히 비어 있을 때만
// - 최초 생성 Gemini 비용 가드: slug별 시도 쿨다운 + 전역 시간당 상한 (새 테이블 없음)
// ---------------------------------------------------------------------------

function jsonResponse(body: Record<string, unknown>, status: number): Response {
  return new Response(JSON.stringify(body), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    status,
  });
}

function readPositiveIntEnv(name: string, fallback: number): number {
  const n = Number(Deno.env.get(name));
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

/** 쉼표 구분 UUID 목록 — 비어 있으면 관리자 없음(fail-closed) */
function getToolkitAdminIds(): Set<string> {
  return new Set(
    String(Deno.env.get('TOOLKIT_ADMIN_USER_IDS') ?? '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
  );
}

function extractBearerToken(req: Request): string {
  const raw = req.headers.get('Authorization') ?? req.headers.get('authorization') ?? '';
  const m = raw.match(/^Bearer\s+(.+)$/i);
  return m ? m[1].trim() : '';
}

type CallerInfo = { userId: string | null; isAdmin: boolean };

// deno-lint-ignore no-explicit-any
async function resolveCaller(req: Request, supabaseAdmin: any): Promise<CallerInfo> {
  const token = extractBearerToken(req);
  if (!token) return { userId: null, isAdmin: false };
  try {
    // anon key JWT·만료/위조 토큰 → user 없음
    const { data, error } = await supabaseAdmin.auth.getUser(token);
    const user = error ? null : data?.user ?? null;
    if (!user?.id) return { userId: null, isAdmin: false };
    const admins = getToolkitAdminIds();
    return { userId: user.id, isAdmin: admins.has(String(user.id).toLowerCase()) };
  } catch (e) {
    console.warn('[update-place-toolkit] auth.getUser failed:', (e as Error)?.message);
    return { userId: null, isAdmin: false };
  }
}

/** 클라이언트 essentialGuideHasContent보다 보수적: null/빈 객체·빈 문자열만 "없음" */
function guideColumnHasContent(value: unknown): boolean {
  if (value == null) return false;
  if (typeof value === 'string') {
    const t = value.trim();
    return t !== '' && t !== '{}' && t !== 'null' && t !== '[]';
  }
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === 'object') return Object.keys(value as Record<string, unknown>).length > 0;
  return true;
}

function textHasNewlineOrUrl(value: string): boolean {
  if (/[\r\n]/.test(value)) return true;
  return /http/i.test(value) || /www\./i.test(value) || value.includes('://');
}

function labelsMatch(a: string, b: string): boolean {
  const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');
  return norm(a) === norm(b);
}

type CoordRead =
  | { state: 'missing' }
  | { state: 'invalid' }
  | { state: 'ok'; value: number };

function readCoord(value: unknown): CoordRead {
  if (value == null || value === '') return { state: 'missing' };
  if (typeof value === 'number') {
    return Number.isFinite(value) ? { state: 'ok', value } : { state: 'invalid' };
  }
  if (typeof value === 'string') {
    const t = value.trim();
    if (!t) return { state: 'missing' };
    if (!/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(t)) return { state: 'invalid' };
    const n = Number(t);
    return Number.isFinite(n) ? { state: 'ok', value: n } : { state: 'invalid' };
  }
  return { state: 'invalid' };
}

function validateCreationCoords(
  latRaw: unknown,
  lngRaw: unknown
): { ok: true; lat: number; lng: number } | { ok: false; error: string } {
  const lat = readCoord(latRaw);
  const lng = readCoord(lngRaw);
  if (lat.state === 'missing' || lng.state === 'missing') {
    return { ok: false, error: 'coordinates required' };
  }
  if (lat.state === 'invalid' || lng.state === 'invalid') {
    return { ok: false, error: 'coordinates invalid' };
  }
  if (lat.value < -90 || lat.value > 90 || lng.value < -180 || lng.value > 180) {
    return { ok: false, error: 'coordinates out of range' };
  }
  return { ok: true, lat: lat.value, lng: lng.value };
}

function validateCreationCountry(country: unknown): { ok: true; value: string } | { ok: false; error: string } {
  if (country == null || country === '') return { ok: true, value: '' };
  if (typeof country !== 'string') return { ok: false, error: 'country invalid' };
  if (country.trim().length > 60) return { ok: false, error: 'country too long' };
  if (textHasNewlineOrUrl(country)) return { ok: false, error: 'country contains newline or url' };
  return { ok: true, value: country.trim() };
}

/** 클라이언트 지명은 slug 또는 해당 slug의 place_alias.alias 와 같을 때만. 아니면 canonical slug. */
// deno-lint-ignore no-explicit-any
async function resolveNonAdminLocationName(
  supabaseAdmin: any,
  slug: string,
  clientName: string
): Promise<string> {
  if (labelsMatch(clientName, slug)) return slug;
  const { data, error } = await supabaseAdmin
    .from('place_alias')
    .select('alias')
    .eq('canonical_slug', slug);
  if (error) {
    console.warn('[update-place-toolkit] place_alias name lookup failed:', error.message);
    return slug;
  }
  if (Array.isArray(data)) {
    for (const row of data) {
      const alias = typeof row?.alias === 'string' ? row.alias.trim() : '';
      if (!alias || alias.length > 120 || textHasNewlineOrUrl(alias)) continue;
      if (labelsMatch(alias, clientName)) return alias;
    }
  }
  return slug;
}

function pickGuideForLocale(
  row: { essential_guide?: unknown; essential_guide_en?: unknown } | null,
  locale: 'ko' | 'en'
): unknown {
  if (!row) return null;
  if (locale === 'en' && guideColumnHasContent(row.essential_guide_en)) return row.essential_guide_en;
  if (guideColumnHasContent(row.essential_guide)) return row.essential_guide;
  if (guideColumnHasContent(row.essential_guide_en)) return row.essential_guide_en;
  return null;
}

// deno-lint-ignore no-explicit-any
async function respondWithCurrentToolkit(
  supabaseAdmin: any,
  placeId: string,
  locale: 'ko' | 'en'
): Promise<Response> {
  const { data, error } = await supabaseAdmin
    .from('place_toolkit')
    .select('place_id, essential_guide, essential_guide_en, toolkit_updated_at')
    .eq('place_id', placeId)
    .maybeSingle();
  if (error) {
    console.error('[update-place-toolkit] current row lookup failed:', error.message);
    return jsonResponse({ success: false, error: 'toolkit lookup failed' }, 503);
  }
  return jsonResponse(
    {
      success: true,
      cached: true,
      locale,
      essentialGuide: pickGuideForLocale(data, locale),
      row: data ?? null,
    },
    200
  );
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  let requestedPlaceId: string | null = null;
  let reqBody: any = null;

  try {
    reqBody = await req.json();
    const { placeId, locationName, lat, lng, country, slug, canonicalPlaceId: canonicalPlaceIdHint, locale: localeRaw } = reqBody;
    requestedPlaceId = placeId;
    const toolkitLocale = normalizeToolkitLocale(localeRaw);

    if (!placeId || !locationName) {
        throw new Error('placeId and locationName are required');
    }

    const slugNorm = typeof slug === 'string' ? slug.trim().toLowerCase() : '';
    if (slugNorm && !isKnownTravelSpotSlug(slugNorm)) {
      console.warn('[update-place-toolkit] Unknown slug (place_id not normalized):', slugNorm);
    }

    const hintedPlaceId = resolveCanonicalPlaceId({
      slug: slugNorm || null,
      placeId: String(placeId),
      locationName: String(locationName),
      canonicalPlaceId: canonicalPlaceIdHint != null ? String(canonicalPlaceIdHint) : null,
    });

    const destLat = typeof lat === 'number' ? lat : Number(lat);
    const destLng = typeof lng === 'number' ? lng : Number(lng);
    let generationLocationName = String(locationName);
    let generationCountry: unknown = country;
    let generationLat = Number.isFinite(destLat) ? destLat : undefined;
    let generationLng = Number.isFinite(destLng) ? destLng : undefined;
    let nonAdminClaimIso: string | null = null;

    const supabaseAdmin = createClient(
        Deno.env.get('SUPABASE_URL') ?? '',
        Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const writeGate = await gateCanonicalPlaceWriteKeyWithAlias(
      supabaseAdmin,
      slugNorm || hintedPlaceId,
      {
        country,
        lat: Number.isFinite(destLat) ? destLat : undefined,
        lng: Number.isFinite(destLng) ? destLng : undefined,
      },
    );
    if (!writeGate.ok) {
      return jsonResponse({ success: false, error: 'irregular place_id' }, 400);
    }
    const canonicalPlaceId = writeGate.slug;

    if (canonicalPlaceId !== String(placeId)) {
      console.log('[update-place-toolkit] Normalized place_id:', {
        requested: placeId,
        canonical: canonicalPlaceId,
        slug: slugNorm || null,
      });
    }

    // ----- caller auth / overwrite guard / first-creation cost guard (before any Gemini call) -----
    const caller = await resolveCaller(req, supabaseAdmin);
    const refreshHeaderGate = resolvePlannerRefreshHeaderGate(req, {
      PLANNER_REFRESH_TOKEN: Deno.env.get('PLANNER_REFRESH_TOKEN') ?? '',
    });
    if (refreshHeaderGate.kind === 'rejected') {
      return jsonResponse({ success: false, error: refreshHeaderGate.error }, refreshHeaderGate.status);
    }
    const isBatchRefresh = refreshHeaderGate.kind === 'batch';
    if (isBatchRefresh && !isPlannerRefreshApplyEnabled({
      PLANNER_REFRESH_APPLY: Deno.env.get('PLANNER_REFRESH_APPLY') ?? '',
    })) {
      return jsonResponse({ success: false, error: 'planner refresh apply disabled' }, 403);
    }
    if (isBatchRefresh) {
      caller.isAdmin = true;
    }
    const cooldownMin = readPositiveIntEnv('TOOLKIT_ATTEMPT_COOLDOWN_MIN', 10);
    const hourlyCap = readPositiveIntEnv('TOOLKIT_PUBLIC_HOURLY_CAP', 30);
    const nowMs = Date.now();
    const cooldownSinceIso = new Date(nowMs - cooldownMin * 60_000).toISOString();

    const { data: existingRow, error: existingErr } = await supabaseAdmin
      .from('place_toolkit')
      .select('place_id, essential_guide, essential_guide_en, toolkit_updated_at')
      .eq('place_id', canonicalPlaceId)
      .maybeSingle();
    if (existingErr) {
      console.error('[update-place-toolkit] existing row lookup failed:', existingErr.message);
      return jsonResponse({ success: false, error: 'toolkit lookup failed' }, 503);
    }

    const rowHasContent = Boolean(
      existingRow &&
        (guideColumnHasContent(existingRow.essential_guide) ||
          guideColumnHasContent(existingRow.essential_guide_en))
    );

    if (!caller.isAdmin) {
      const updatedAtMs = existingRow?.toolkit_updated_at
        ? new Date(existingRow.toolkit_updated_at).getTime()
        : NaN;
      const recentlyTouched = Number.isFinite(updatedAtMs) && updatedAtMs >= nowMs - cooldownMin * 60_000;

      if (rowHasContent) {
        // 방금 다른 방문자가 만든 툴킷 → Gemini 없이 기존 행 반환(멱등)
        if (recentlyTouched) {
          const col = toolkitLocale === 'en' && guideColumnHasContent(existingRow!.essential_guide_en)
            ? existingRow!.essential_guide_en
            : existingRow!.essential_guide ?? existingRow!.essential_guide_en;
          return jsonResponse(
            { success: true, cached: true, locale: toolkitLocale, essentialGuide: col },
            200
          );
        }
        // 덮어쓰기 = 관리자 전용
        return caller.userId
          ? jsonResponse({ success: false, error: 'forbidden: toolkit overwrite requires admin' }, 403)
          : jsonResponse({ success: false, error: 'unauthorized: toolkit overwrite requires admin login' }, 401);
      }

      // ---- 최초 생성 (행 없음 또는 본문 빈 행) — 등록 slug·미등록 장소 모두 허용 ----
      const creationGate = resolveToolkitCreationGate({
        slug: slugNorm,
        canonicalPlaceId,
        isKnownSlug: slugNorm ? isKnownTravelSpotSlug(slugNorm) : false,
      });
      if (!creationGate.ok) {
        return jsonResponse({ success: false, error: creationGate.error }, creationGate.status);
      }
      if (typeof locationName !== 'string') {
        return jsonResponse({ success: false, error: 'locationName invalid' }, 400);
      }
      if (locationName.length > 120) {
        return jsonResponse({ success: false, error: 'locationName too long' }, 400);
      }
      if (textHasNewlineOrUrl(locationName)) {
        return jsonResponse({ success: false, error: 'locationName contains newline or url' }, 400);
      }
      const countryCheck = validateCreationCountry(country);
      if (!countryCheck.ok) {
        return jsonResponse({ success: false, error: countryCheck.error }, 400);
      }
      const coordCheck = validateCreationCoords(lat, lng);
      if (!coordCheck.ok) {
        return jsonResponse({ success: false, error: coordCheck.error }, 400);
      }
      generationLocationName =
        creationGate.mode === 'registered'
          ? await resolveNonAdminLocationName(supabaseAdmin, slugNorm, locationName)
          : locationName.trim();
      generationCountry = countryCheck.value;
      generationLat = coordCheck.lat;
      generationLng = coordCheck.lng;

      // 전역 시간당 상한 (최근 1시간 내 생성/시도된 행 수 — 시도 마커 포함)
      // 배치 갱신은 최초 생성 상한과 섞지 않는다.
      const { count: recentCount, error: countErr } = await supabaseAdmin
        .from('place_toolkit')
        .select('place_id', { count: 'exact', head: true })
        .gte('toolkit_updated_at', new Date(nowMs - 60 * 60_000).toISOString());
      if (countErr) {
        console.error('[update-place-toolkit] rate count failed:', countErr.message);
        return jsonResponse({ success: false, error: 'rate check failed' }, 503);
      }
      if ((recentCount ?? 0) >= hourlyCap) {
        return jsonResponse({ success: false, error: 'rate limited: try again later' }, 429);
      }

      // slug별 시도 마커(원자적 claim): 빈 행의 toolkit_updated_at = 마지막 시도 시각
      const claimIso = new Date(nowMs).toISOString();
      if (!existingRow) {
        const { error: insErr } = await supabaseAdmin
          .from('place_toolkit')
          .insert({ place_id: canonicalPlaceId, toolkit_updated_at: claimIso });
        if (insErr) {
          if ((insErr as { code?: string }).code === '23505') {
            return jsonResponse({ success: false, error: 'toolkit generation already in progress' }, 429);
          }
          console.error('[update-place-toolkit] claim insert failed:', insErr.message);
          return jsonResponse({ success: false, error: 'toolkit claim failed' }, 503);
        }
      } else {
        const { data: claimed, error: claimErr } = await supabaseAdmin
          .from('place_toolkit')
          .update({ toolkit_updated_at: claimIso })
          .eq('place_id', canonicalPlaceId)
          .or(`toolkit_updated_at.is.null,toolkit_updated_at.lt."${cooldownSinceIso}"`)
          .select('place_id');
        if (claimErr) {
          console.error('[update-place-toolkit] claim update failed:', claimErr.message);
          return jsonResponse({ success: false, error: 'toolkit claim failed' }, 503);
        }
        if (!claimed?.length) {
          return jsonResponse(
            { success: false, error: `toolkit generation attempted recently; retry after ${cooldownMin} min` },
            429
          );
        }
      }
      nonAdminClaimIso = claimIso;
    }

    const coordHint = buildCoordHint(generationLat, generationLng, generationCountry, toolkitLocale);

    const geminiApiKey = Deno.env.get('VITE_GEMINI_API_KEY') || Deno.env.get('GEMINI_API_KEY');
    if (!geminiApiKey) {
        throw new Error('GEMINI_API_KEY is not configured on server');
    }

    const asOf = toolkitPromptToday();
    type ToolkitCountryEntry = Awaited<ReturnType<typeof fetchToolkitCountryEntryInfo>>;
    let countryEntry: ToolkitCountryEntry = null;
    try {
      countryEntry = await fetchToolkitCountryEntryInfo(
        supabaseAdmin,
        {
          slug: slugNorm || slug || null,
          country: generationCountry != null ? String(generationCountry) : null,
          locationName: generationLocationName,
        },
        { strictErrors: isBatchRefresh },
      );
    } catch (countryEntryError) {
      if (isBatchRefresh) {
        console.error(
          '[update-place-toolkit] country_entry_info lookup failed (batch fail-closed):',
          (countryEntryError as Error)?.message ?? countryEntryError,
        );
        return jsonResponse(
          {
            success: false,
            error: 'country_entry_info lookup failed',
            keptExisting: true,
          },
          200,
        );
      }
      console.warn(
        '[update-place-toolkit] country_entry_info lookup skipped:',
        (countryEntryError as Error)?.message ?? countryEntryError,
      );
      countryEntry = null;
    }
    const domesticArrival = isToolkitDomesticKoreaPlace(
      generationCountry != null ? String(generationCountry) : null,
      null,
      slugNorm || slug || canonicalPlaceId || null,
    )
      ? resolveToolkitDomesticArrivalAirport({
          slug: slugNorm || slug || canonicalPlaceId || null,
          name: generationLocationName,
          country: generationCountry != null ? String(generationCountry) : null,
          lat: generationLat,
          lng: generationLng,
          place_id: canonicalPlaceId,
        })
      : null;
    const { systemPrompt, userPrompt } = buildToolkitPrompts(
      toolkitLocale,
      generationLocationName,
      coordHint,
      slugNorm || slug || null,
      asOf,
      countryEntry,
      domesticArrival,
    );

    // Gemini 모델 폴백 (WRITE 3.8-flash → 3.7-flash)
    const modelsToTry = GEMINI_WRITE_TRY_ORDER;

    let response: Response | null = null;
    let lastError: string = '';
    let usedModel: string = '';

    for (const model of modelsToTry) {
      try {
        console.log(`[update-place-toolkit] Trying model: ${model}`);

        const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${geminiApiKey}`;
        response = await fetch(apiUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            generationConfig: {
              responseMimeType: "application/json",
              maxOutputTokens: 16384,
              thinkingConfig: thinkingConfigForBodyText(model),
            },
            contents: [
              { role: 'user', parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] }
            ]
          })
        });

        if (response.ok) {
          usedModel = model;
          console.log(`[update-place-toolkit] Success with model: ${model}`);
          break; // 성공하면 루프 종료
        }

        const errText = await response.text();
        lastError = `${response.status}: ${errText}`;

        // 429 (Too Many Requests) 또는 RESOURCE_EXHAUSTED 에러면 다음 모델 시도
        if (response.status === 429 || errText.includes('RESOURCE_EXHAUSTED') || errText.includes('quota')) {
          console.log(`[update-place-toolkit] Model ${model} quota exceeded, trying fallback...`);
          continue; // 다음 모델로
        }

        // 다른 에러는 즉시 중단
        console.error(`[update-place-toolkit] Fatal error with ${model}:`, errText);
        throw new Error(`Gemini API 호출 실패 (${model}): ${lastError}`);

      } catch (fetchError) {
        const err = fetchError as Error;
        lastError = err.message;
        console.error(`[update-place-toolkit] Error with ${model}:`, err);

        // 마지막 모델이었으면 에러 throw
        if (model === modelsToTry[modelsToTry.length - 1]) {
          throw new Error(`모든 Gemini 모델 시도 실패: ${lastError}`);
        }
        // 아니면 다음 모델 시도
        continue;
      }
    }

    // 모든 모델이 실패했으면
    if (!response || !response.ok) {
      throw new Error(`Gemini API 호출 실패 - 모든 모델 시도 완료: ${lastError}`);
    }

    const data = await response.json();
    const candidate = data.candidates?.[0];
    const finishReason = candidate?.finishReason ?? data.promptFeedback?.blockReason ?? null;
    const parts = candidate?.content?.parts;
    const generatedText = Array.isArray(parts)
      ? parts.map((p: { text?: string }) => p?.text ?? '').join('')
      : candidate?.content?.parts?.[0]?.text;

    if (!generatedText) {
      console.error('[update-place-toolkit] Empty Gemini content', {
        usedModel,
        finishReason,
        promptFeedback: data.promptFeedback ?? null,
      });
      throw new Error('No content generated from Gemini');
    }

    if (finishReason && String(finishReason).toUpperCase().includes('MAX_TOKEN')) {
      console.warn('[update-place-toolkit] Response may be truncated:', { usedModel, finishReason });
    }

    let essentialGuideJson: Record<string, unknown>;
    try {
      essentialGuideJson = parseGeminiJsonText(generatedText) as Record<string, unknown>;
    } catch (e) {
      const err = e as Error;
      console.error('Failed to parse Gemini JSON output:', {
        usedModel,
        finishReason,
        preview: String(generatedText).slice(0, 800),
        message: err.message,
      });
      throw new Error(
        finishReason && String(finishReason).toUpperCase().includes('MAX_TOKEN')
          ? 'Gemini JSON truncated (MAX_TOKENS) — retry Force Update'
          : 'Gemini did not return valid JSON'
      );
    }

    essentialGuideJson = clampRegionalGatewayIatas(essentialGuideJson, slugNorm || null);

    const validationError = validateEssentialGuideForLocation(
      essentialGuideJson,
      generationLocationName,
      generationLat,
      generationLng,
      slugNorm || null
    );
    if (validationError) {
      console.error('[update-place-toolkit] Validation failed:', validationError, { placeId, locationName });
      return new Response(
        JSON.stringify({ success: false, error: validationError }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
      );
    }

    if (isBatchRefresh) {
      const previousGuide =
        toolkitLocale === 'en'
          ? existingRow?.essential_guide_en ?? existingRow?.essential_guide
          : existingRow?.essential_guide ?? existingRow?.essential_guide_en;
      const refreshCountryIso2 =
        resolveToolkitCountryEntryLookup({
          slug: slugNorm || slug || null,
          country: generationCountry != null ? String(generationCountry) : null,
          locationName: generationLocationName,
        }).iso2 ?? countryEntry?.row?.country_iso2 ?? null;
      const refreshValidation = validatePlannerRefreshGuide({
        nextGuide: essentialGuideJson,
        previousGuide,
        todayIso: toolkitPromptToday(),
        countryEntry,
        countryIso2: refreshCountryIso2,
        placeSlug: slugNorm || slug || null,
      });
      if (!refreshValidation.ok) {
        const failedNextLength = plannerGuideTextLength(essentialGuideJson);
        const validationExcerpt = buildPlannerRefreshValidationFailureExcerpt(essentialGuideJson);
        console.log(JSON.stringify({
          type: 'planner-periodic-refresh',
          placeId: canonicalPlaceId,
          validation: 'fail',
          errors: refreshValidation.errors,
          keptExisting: true,
          model: usedModel || PLANNER_REFRESH_MODEL,
          nextLength: failedNextLength,
          validationExcerpt,
        }));
        return jsonResponse({
          success: false,
          error: refreshValidation.errors[0] || 'planner refresh validation failed',
          keptExisting: true,
          essentialGuide: essentialGuideJson,
          nextLength: failedNextLength,
          validationExcerpt,
        }, 200);
      }
      if (existingRow) {
        try {
          await archivePlannerRowBeforeRefresh(supabaseAdmin, canonicalPlaceId, {
            supersededBy: String(canonicalPlaceId),
          });
        } catch (archiveError) {
          console.error('[update-place-toolkit] archive failed:', (archiveError as Error)?.message);
          return jsonResponse({
            success: false,
            error: 'planner refresh archive failed',
            keptExisting: true,
          }, 503);
        }
      }
    }

    if (existingRow && rowHasContent) {
      const previousGuideForLocale =
        toolkitLocale === 'en'
          ? existingRow.essential_guide_en
          : existingRow.essential_guide;
      if (previousGuideForLocale) {
        const mergedPreTravel = mergePlannerPreTravelFromPrevious(
          essentialGuideJson,
          previousGuideForLocale,
        );
        essentialGuideJson = mergedPreTravel.guide as Record<string, unknown>;
      }
    }

    // Upsert locale column into place_toolkit (canonical SSOT place_id)
    const guideColumn = toolkitLocale === 'en' ? 'essential_guide_en' : 'essential_guide';
    if (nonAdminClaimIso) {
      // 관리자가 claim 이후 본문을 썼으면 0행 → 현재 행을 그대로 반환
      const { data: written, error: dbError } = await supabaseAdmin
        .from('place_toolkit')
        .update({
          [guideColumn]: essentialGuideJson,
          toolkit_updated_at: new Date().toISOString(),
        })
        .eq('place_id', canonicalPlaceId)
        .eq('toolkit_updated_at', nonAdminClaimIso)
        .or(
          'and(or(essential_guide.is.null,essential_guide.eq.{},essential_guide.eq.[]),or(essential_guide_en.is.null,essential_guide_en.eq.{},essential_guide_en.eq.[]))'
        )
        .select('place_id');
      if (dbError) {
        console.error('DB Update Error:', dbError);
        throw new Error(`Failed to update essential_guide in database: ${dbError.message}`);
      }
      if (!written?.length) {
        return await respondWithCurrentToolkit(supabaseAdmin, canonicalPlaceId, toolkitLocale);
      }
    } else {
      const { error: dbError } = await supabaseAdmin
        .from('place_toolkit')
        .upsert({
          place_id: canonicalPlaceId,
          [guideColumn]: essentialGuideJson,
          toolkit_updated_at: new Date().toISOString()
        }, { onConflict: 'place_id' });

      if (dbError) {
        console.error('DB Update Error:', dbError);
        throw new Error(`Failed to update essential_guide in database: ${dbError.message}`);
      }
    }

    if (isBatchRefresh) {
      console.log(JSON.stringify({
        type: 'planner-periodic-refresh',
        placeId: canonicalPlaceId,
        validation: 'pass',
        archived: Boolean(existingRow),
        updated: true,
        model: usedModel || PLANNER_REFRESH_MODEL,
      }));
    }

    return new Response(JSON.stringify({
      success: true,
      locale: toolkitLocale,
      essentialGuide: essentialGuideJson,
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    });

  } catch (error) {
    const errObj = error as Error;
    console.error('Function Error:', errObj.message);

    return new Response(JSON.stringify({
      success: false,
      error: errObj.message
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    });
  }
});
