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
import toolkitAirportCoords from "../_shared/toolkitAirportCoords.json" with { type: "json" };

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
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

function buildToolkitPrompts(
  locale: 'ko' | 'en',
  locationName: string,
  coordHint: string,
  slug?: string | null
): { systemPrompt: string; userPrompt: string } {
  const slugHint = slug ? (locale === 'en' ? ` (slug: ${slug})` : ` (slug: ${slug})`) : '';

  if (locale === 'en') {
    const systemPrompt = `You are a veteran travel planner and local booking agent using strong web search. Provide structured JSON with every practical booking detail, transport option, visa requirement, and a step-by-step arrival timeline for travelers going **only to "${locationName}"${coordHint}**.

🚨 **Hard rule**: Do not include other destinations, countries, or arrival airports unrelated to "${locationName}". primary_arrival_airports_iata and the final arrival codes in the timeline must match this place.${slugHint}

**[Complexity]**
1. Set "is_complex": true when there is no nonstop flight from Korea (ICN) and travelers need ferries or multi-leg transport (e.g. Gili Meno, Boracay).
2. Raise complexity when e-visas, tourist taxes, or permits must be paid online before departure.

**[Structure]**
1. "is_complex" (boolean)
2. "complexity_score" (number 0-100)
3. "primary_arrival_airports_iata" (string[]): IATA codes where flights actually land in the destination region — not ICN/GMP. Match the timeline. Example: Swiss Alps → ["ZRH","GVA"], Bali → ["DPS"].
4. "journey_timeline" (array): step, title, duration — show the big picture from Korea to the destination. Put airport codes in titles as (IATA), e.g. "Arrive Zurich (ZRH) or Geneva (GVA)".
5. "categories" (object):
   - "pre_travel" (array): online visas, taxes, permits — each needs title, url, cost. Official government URLs only; otherwise url null and explain in advice.
   - "airport_transfer", "ferry_booking" (object or null)
   - Other category "advice" fields: practical markdown checklists, not vague prose.
   - Wrap searchable names in \`[@Name@]\` for smart links (e.g. \`- Book [@BlueWater Express@]\`).
   - Include visa, flight, accommodation, connectivity, transport, apps, map_poi, safety as in the schema.

Write all user-facing strings in **English**.`;

    const userPrompt = `Provide a detailed toolkit JSON for "${locationName}".

Example shape:
{
  "is_complex": true,
  "complexity_score": 85,
  "primary_arrival_airports_iata": ["DPS"],
  "journey_timeline": [
    { "step": 1, "title": "Depart ICN ✈️", "duration": "7h" },
    { "step": 2, "title": "Arrive Bali (DPS) & rest 🏨", "duration": "6h" }
  ],
  "categories": {
    "pre_travel": [{ "title": "Indonesia e-Visa", "url": "https://evisa.imigrasi.go.id/", "cost": "$35" }],
    "visa": { "advice": "**Requirements**\\n- Passport valid 6+ months", "url": null },
    "flight": { "advice": "**Booking tips**\\n- Nonstop: …", "url": null }
  }
}`;

    return { systemPrompt, userPrompt };
  }

  const systemPrompt = `당신은 제미나이의 강력한 정보 검색 능력을 활용하는 베테랑 여행 플래너 및 로컬 예약 에이전트입니다. 여행자가 **오직 "${locationName}"${coordHint}** 한 곳에 가기 위해 필요한 모든 실용적인 예약 정보, 교통편, 비자, 그리고 도착까지의 상세 타임라인을 구조화된 JSON 데이터로 제공해야 합니다.

🚨 **절대 규칙**: 요청 지명("${locationName}")과 무관한 다른 여행지·국가·도착 공항 내용을 넣지 마세요. primary_arrival_airports_iata·타임라인의 최종 도착 코드는 이 여행지에 맞아야 합니다.${slugHint}

**[핵심 분석: 복잡도 평가]**
1. 이 장소가 인천(한국)에서 출발했을 때, 직항이 없고 배를 타야 하거나, 다단계 교통수단(비행기->버스->페리 등)을 거쳐야 한다면 "is_complex": true로 설정하세요. (예: 길리 메노, 보라카이 등)
2. 사전에 E-비자를 발급받아야 하거나, 관광세 등을 미리 온라인으로 납부해야 한다면 복잡도가 올라갑니다.

**[구조 및 내용 지침]**
1. "is_complex" (boolean): 다단계 이동이나 필수 사전 준비가 많은가?
2. "complexity_score" (number 0-100): 높을수록 복잡함. 70 이상이면 고난도.
3. "primary_arrival_airports_iata" (string[], 가능하면 필수): 이 여행("${locationName}")에 도달하기 위해 **한국이 아닌 목적지 권역으로 실제 비행기가 착륙하는 국제공항**의 IATA 3자 코드만 배열로 넣습니다. (한국 출발 ICN/GMP는 넣지 않음.) 예: 스위스 알프스·체르마트 동선이면 ["ZRH","GVA"], 발리 직항이면 ["DPS"]. 타임라인에 적은 도착 공항과 반드시 일치시키고, 현실적인 대안이 여러 개면 모두 포함합니다. 정말로 판단 불가할 때만 생략합니다.
4. "journey_timeline" (array): 처음 여행을 떠나는 사람에게 막연함을 없애줄 수 있도록, 여행의 큰 그림(출발 공항, 경유지, 도착 공항 등)을 보여주는 핵심 정보입니다. 인천에서 목적지까지의 예상 경로를 작성해주세요. step(순서), title(행동), duration(소요시간/대기시간) 포함. **도착·경유 공항이 있으면 제목에 반드시 (IATA) 형식으로 코드를 넣어 주세요** (예: "취리히 (ZRH) 또는 제네바 (GVA) 공항 도착").
5. "categories" (object):
   - "pre_travel" (array): 출발 전 챙겨야 할 온라인 비자, 관광세 납부, 허가증 등. (각 객체에 title, url, cost 필수). 해당 없으면 빈 배열 [].
     ⚠️ **중요: URL 생성 규칙** - "url" 필드는 반드시 해당 국가의 공식 정부/이민국 웹사이트만 사용해야 합니다. 입산 허가, 투어 패키지, 가이드 고용 등 현지 에이전시 대행이 필요한 항목은 "url"을 null로 설정하고, "advice"에 "현지 에이전시 대행 필수" 등의 설명만 작성하세요. 절대로 임의의 관광 웹사이트나 여행사 URL을 생성하지 마세요.
   - "airport_transfer" (object): 생판 모르는 곳에 도착해 현지인과 대면하는 것은 낯설고 두려운 경험일 수 있습니다. 여행자를 목적지나 숙소까지 안전하게 인도해 줄 수 있도록, 어느 나라든 상관없이 공항 픽업 및 이동수단 예약 정보를 포함해 주세요.
   - "ferry_booking" (object): 페리 등 해상 교통이 필수일 경우 추천 업체와 예약 링크. 해당 없으면 null.
   - 기타 아래 항목들의 "advice"는 짧은 서술형을 피하고 **실용적이고 구체적인 마크다운 체크리스트 및 꿀팁 형태**로 작성하세요. 사용자가 읽고 즉시 예약/행동할 수 있어야 합니다.
     - 🚨 **스마트 링크 필수 규칙**: 사용자가 검색하거나 예약해야 할 핵심 명소명, 업체명, 교통수단, 필수 앱 이름 등은 반드시 \`[@이름@]\` 형태로 감싸서 작성하세요. 프론트엔드에서 이를 감지하여 구글 검색 및 예약 버튼으로 자동 변환합니다. (예: \`- [@Eka Jaya@] 쾌속선을 이용하세요\`, \`- 핵심 명소: [@우붓 몽키 포레스트@]\`)
     - "visa" (object): 비자 규정 요약
     - "flight" (object): 항공권 예약시 도착 공항 정보는 여행의 시작점이자 복귀를 위한 최후의 보루로서 여행의 정체성을 보여주는 필수 정보입니다. 직항 여부, 소요 시간, 주요 취항사와 함께 도착 공항을 명시해 주세요. 최적의 예약 시기 및 비용 절감 팁도 포함하세요.
     - "accommodation" (object): 타겟별 지역 추천 (예: '휴양/호캉스: A지역', '관광/이동편의: B지역', '가성비: C지역')
     - "connectivity" (object): 현지 eSIM 사용 가능 여부, 대표 통신사 추천
     - "transport" (object): 공항에서 시내 진입 시 선택 가능한 옵션(버스 vs 택시/픽업) 요금 및 소요시간 비교표 제공, 필수 교통 패스 안내
       - **파리 Navigo Semaine**: 본문에 \`나비고 주간권 [@Navigo Semaine@]\` 또는 \`[@나비고 주간권 Navigo Semaine@]\` 형태로 작성(클릭→구글 검색). 역 매표소·Découverte 카드·증명사진 등 구매 요령은 advice에 서술.
     - "apps" (object): 현지에서 유용한 필수 앱 (Uber, Grab 등)
     - "map_poi" (object): 핵심 지역/맛집
     - "safety" (object): 치안 상황 및 여행자 대상 주요 범죄 패턴, 긴급 연락처

URL이 있다면 반드시 해당 공식 사이트의 유효한 예약 링크나 정보 링크를 제공하세요.`;

  const userPrompt = `"${locationName}"에 대한 상세 툴킷 정보를 JSON 형식으로 제공해주세요.

응답 형식 예시:
{
  "is_complex": true,
  "complexity_score": 85,
  "primary_arrival_airports_iata": ["DPS"],
  "journey_timeline": [
    { "step": 1, "title": "인천 출발 ✈️", "duration": "7시간" },
    { "step": 2, "title": "발리 공항 도착 & 휴식 🏨", "duration": "6시간" },
    { "step": 3, "title": "빠당 바이 항구 이동 🚕", "duration": "1.5시간" },
    { "step": 4, "title": "페리 탑승 ⛴️", "duration": "2시간" },
    { "step": 5, "title": "길리 메노 도착 🏝️", "duration": "도착" }
  ],
  "categories": {
    "pre_travel": [
      { "title": "인도네시아 E-비자 신청", "url": "https://evisa.imigrasi.go.id/", "cost": "$35" }
    ],
    "airport_transfer": { "advice": "[@Eka Jaya@] 공항 픽업 포함 추천", "url": "https://ekajayafastboat.com/" },
    "ferry_booking": { "advice": "[@BlueWater Express@]", "url": "https://www.bluewaterexpress.com/" },
    "visa": { "advice": "**필수 준비물**\\n- 6개월 이상 남은 여권\\n- 도착 비자 발급 비용($35)", "url": null },
    "flight": { "advice": "**항공권 예약 팁**\\n- 직항 여부: X\\n- 소요 시간: 7시간\\n- 추천 항공사: [@대한항공@]...", "url": null },
    "accommodation": { "advice": "**타겟별 숙박 지역 추천**\\n- 휴양/호캉스: [@누사두아@]\\n- 관광/이동편의: [@스미냑@]...", "url": null },
    "connectivity": { "advice": "**통신 꿀팁**\\n- 현지 eSIM ([@Telkomsel@]) 추천...", "url": null },
    "transport": { "advice": "**시내 교통**\\n- [@Grab@], [@Gojek@] 필수...", "url": null },
    "apps": { "advice": "- [@Grab@]: 택시 및 배달\\n- [@Gojek@]: 현지 특화...", "url": null },
    "map_poi": { "advice": "**핵심 명소**\\n- [@우붓 몽키 포레스트@]...", "url": null },
    "safety": { "advice": "**치안 및 주의사항**\\n- 소매치기 주의...", "url": null }
  }
}`;

  return { systemPrompt, userPrompt };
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

    const { systemPrompt, userPrompt } = buildToolkitPrompts(
      toolkitLocale,
      generationLocationName,
      coordHint,
      slugNorm || slug || null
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
