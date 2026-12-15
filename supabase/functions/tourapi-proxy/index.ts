import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  DETAIL_INTRO_DAILY_CAP,
  FESTIVAL_WINDOW_INTRO_PER_REQUEST,
  INTRO_SNIPPET_TTL_MS,
  applyHomepagePolicyToItem,
  canMakeDetailIntroCall,
  detailIntroCounterCacheKey,
  festivalItemWithinIntroWindow,
  introSnippetCacheKey,
  isIntroHomepageEnabled,
  kstYmd,
  mergeIntroSnippetOntoItem,
} from "./intro_homepage.mjs";
import {
  FESTIVAL_WINDOW_ARRANGE,
  FESTIVAL_WINDOW_MAX_CHUNK_RANGES,
  FESTIVAL_WINDOW_MAX_PAGES,
  FESTIVAL_WINDOW_MAX_RETRY,
  FESTIVAL_WINDOW_PAGE_ROWS,
  festivalWindowFetchLooksIncomplete,
  maxFestivalWindowTotalCount,
  mergeFestivalPages,
  splitFestivalWindowRange,
  unionFestivalItemsByContentId,
} from "./festival_window.mjs";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const KOR_BASE = "https://apis.data.go.kr/B551011/KorService2";
const ENG_BASE = "https://apis.data.go.kr/B551011/EngService2";
const PHOTO_BASE = "https://apis.data.go.kr/B551011/PhotoGalleryService1";
const WITH_BASE = "https://apis.data.go.kr/B551011/KorWithService2";

type TourApiLocale = "ko" | "en";

function parseTourApiLocale(value: unknown): TourApiLocale {
  const s = String(value ?? "ko").trim().toLowerCase();
  if (s === "en" || s.startsWith("en")) return "en";
  return "ko";
}

function serviceBaseForLocale(locale: TourApiLocale): string {
  return locale === "en" ? ENG_BASE : KOR_BASE;
}

function actionsForLocale(locale: TourApiLocale) {
  const base = serviceBaseForLocale(locale);
  return {
    searchKeyword: { base, path: "searchKeyword2" },
    detailCommon: { base, path: "detailCommon2" },
    detailImage: { base, path: "detailImage2" },
    searchPhoto: { base: PHOTO_BASE, path: "gallerySearchList1" },
    searchFestival: { base, path: "searchFestival2" },
    areaBasedList: { base, path: "areaBasedList2" },
    locationBasedList: { base, path: "locationBasedList2" },
    areaCode: { base, path: "areaCode2" },
    detailIntro: { base, path: "detailIntro2" },
    detailInfo: { base, path: "detailInfo2" },
  } as const;
}

/** KorWithService2 only — not locale-switched to EngService2. */
const WITH_ACTIONS = {
  searchKeyword2: { base: WITH_BASE, path: "searchKeyword2" },
  detailCommon2: { base: WITH_BASE, path: "detailCommon2" },
  detailWithTour2: { base: WITH_BASE, path: "detailWithTour2" },
} as const;

type KorAction = keyof ReturnType<typeof actionsForLocale>;
type WithAction = keyof typeof WITH_ACTIONS;
type Action = KorAction | WithAction;

function isWithAction(action: string): action is WithAction {
  return Object.prototype.hasOwnProperty.call(WITH_ACTIONS, action);
}

/** Composite cache actions — not direct TourAPI paths */
const CACHE_ACTIONS = new Set(["festivalWindow", "festivalDetail"]);

const MAX_KEYWORD_LEN = 80;
const MAX_CONTENT_ID_LEN = 32;
const DEFAULT_ROWS = 10;
const MAX_ROWS = 50;
const MAX_LOCATION_RADIUS_M = 20_000;
const LOCATION_CACHE_TTL_MS = 30 * 60 * 1000;
const LOCATION_CACHE_MAX = 80;

type LocationCacheEntry = {
  at: number;
  payload: Record<string, unknown>;
};

/** Edge 인스턴스 메모리 — locationBased 쿼터 완화(재시작 시 소멸). */
const locationBasedCache = new Map<string, LocationCacheEntry>();

const LIST_FRESH_MS = 12 * 60 * 60 * 1000;
const LIST_STALE_MS = 7 * 24 * 60 * 60 * 1000;
const DETAIL_FRESH_MS = 7 * 24 * 60 * 60 * 1000;
const DETAIL_STALE_MS = 30 * 24 * 60 * 60 * 1000;
const FESTIVAL_CONTENT_TYPE_ID = "15";

function introHomepageFlagOn(): boolean {
  return isIntroHomepageEnabled();
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

/** Fetch errors embed the request URL. Never log or return the service key. */
function redactServiceKey(text: string, serviceKey: string): string {
  let out = text ?? "";
  const key = serviceKey.trim();
  if (key) {
    out = out.split(key).join("[REDACTED]");
    try {
      const encoded = encodeURIComponent(key);
      if (encoded && encoded !== key) out = out.split(encoded).join("[REDACTED]");
    } catch {
      /* key was not encodable */
    }
  }
  return out.replace(/([?&]serviceKey=)[^&\s"']*/gi, "$1[REDACTED]");
}

function asItemArray(raw: unknown): Record<string, unknown>[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw as Record<string, unknown>[];
  if (typeof raw === "object") return [raw as Record<string, unknown>];
  return [];
}

function pickStr(item: Record<string, unknown>, ...keys: string[]): string | null {
  for (const k of keys) {
    const v = item[k];
    if (v == null) continue;
    const s = String(v).trim();
    if (s) return s;
  }
  return null;
}

function clampRows(n: unknown): number {
  const v = Number(n);
  if (!Number.isFinite(v) || v < 1) return DEFAULT_ROWS;
  return Math.min(Math.floor(v), MAX_ROWS);
}

function guardKeyword(keyword: unknown): string {
  if (typeof keyword !== "string") {
    throw new Error("keyword is required");
  }
  const k = keyword.trim();
  if (!k) throw new Error("keyword is required");
  if (k.length > MAX_KEYWORD_LEN) {
    throw new Error(`keyword too long (max ${MAX_KEYWORD_LEN})`);
  }
  return k;
}

function guardContentId(contentId: unknown): string {
  if (contentId == null || contentId === "") {
    throw new Error("contentId is required");
  }
  const id = String(contentId).trim();
  if (!/^\d{1,32}$/.test(id) || id.length > MAX_CONTENT_ID_LEN) {
    throw new Error("contentId must be numeric");
  }
  return id;
}

function guardYyyymmdd(value: unknown, field: string): string {
  if (value == null || value === "") {
    throw new Error(`${field} is required`);
  }
  const s = String(value).trim();
  if (!/^\d{8}$/.test(s)) {
    throw new Error(`${field} must be YYYYMMDD`);
  }
  return s;
}

function optionalYyyymmdd(value: unknown, field: string): string | null {
  if (value == null || value === "") return null;
  const s = String(value).trim();
  if (!/^\d{8}$/.test(s)) {
    throw new Error(`${field} must be YYYYMMDD`);
  }
  return s;
}

function optionalCode(value: unknown, field: string): string | null {
  if (value == null || value === "") return null;
  const s = String(value).trim();
  if (!/^\d{1,10}$/.test(s)) {
    throw new Error(`${field} must be numeric`);
  }
  return s;
}

function guardContentTypeId(contentTypeId: unknown): string {
  if (contentTypeId == null || contentTypeId === "") {
    throw new Error("contentTypeId is required");
  }
  const id = String(contentTypeId).trim();
  if (!/^\d{1,4}$/.test(id)) {
    throw new Error("contentTypeId must be numeric");
  }
  return id;
}

function guardMapCoord(value: unknown, field: string): string {
  if (value == null || value === "") {
    throw new Error(`${field} is required`);
  }
  const n = Number(value);
  if (!Number.isFinite(n)) {
    throw new Error(`${field} must be a number`);
  }
  if (field === "mapX" && (n < -180 || n > 180)) {
    throw new Error("mapX out of range");
  }
  if (field === "mapY" && (n < -90 || n > 90)) {
    throw new Error("mapY out of range");
  }
  return String(n);
}

function guardRadiusMeters(value: unknown): string {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n) || n < 1) {
    throw new Error("radius is required (meters)");
  }
  return String(Math.min(n, MAX_LOCATION_RADIUS_M));
}

function guardArrange(value: unknown): string {
  const s = String(value ?? "E").trim().toUpperCase();
  if (!/^[A-Z]$/.test(s)) return "E";
  return s;
}

function locationCacheKey(
  locale: TourApiLocale,
  query: Record<string, string>,
): string {
  const mapX = Number(query.mapX).toFixed(3);
  const mapY = Number(query.mapY).toFixed(3);
  const radius = query.radius || "";
  const type = query.contentTypeId || "all";
  const rows = query.numOfRows || String(DEFAULT_ROWS);
  const page = query.pageNo || "1";
  const arrange = query.arrange || "E";
  return `loc:${locale}:${type}:${mapX}:${mapY}:${radius}:${rows}:${page}:${arrange}`;
}

function readLocationCache(key: string): Record<string, unknown> | null {
  const hit = locationBasedCache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.at > LOCATION_CACHE_TTL_MS) {
    locationBasedCache.delete(key);
    return null;
  }
  return hit.payload;
}

function writeLocationCache(key: string, payload: Record<string, unknown>) {
  if (locationBasedCache.size >= LOCATION_CACHE_MAX) {
    const oldest = locationBasedCache.keys().next().value;
    if (oldest) locationBasedCache.delete(oldest);
  }
  locationBasedCache.set(key, { at: Date.now(), payload });
}

function normalizeItem(
  action: Action,
  item: Record<string, unknown>,
): Record<string, unknown> {
  const contentId = pickStr(item, "contentid", "contentId");
  const title = pickStr(item, "title", "galTitle");
  const imgname = pickStr(item, "imgname", "imgName");
  const firstimage = pickStr(item, "firstimage", "firstImage", "firstimage2");
  const originimgurl = pickStr(item, "originimgurl", "originImgUrl");
  const smallimageurl = pickStr(item, "smallimageurl", "smallImageUrl");
  const galWebImageUrl = pickStr(item, "galWebImageUrl", "galwebimageurl");
  const overview = pickStr(item, "overview");
  const homepage = pickStr(item, "homepage", "homePage");
  const addr1 = pickStr(item, "addr1", "galPhotographyLocation");
  const mapx = pickStr(item, "mapx", "mapX");
  const mapy = pickStr(item, "mapy", "mapY");
  const contentTypeId = pickStr(item, "contenttypeid", "contentTypeId");
  const galTitle = pickStr(item, "galTitle", "galtitle");
  const photographer = pickStr(
    item,
    "galPhotographer",
    "galphotographer",
    "photographer",
  );
  const eventStartDate = pickStr(item, "eventstartdate", "eventStartDate");
  const eventEndDate = pickStr(item, "eventenddate", "eventEndDate");
  const areaCode = pickStr(item, "areacode", "areaCode");
  const sigunguCode = pickStr(item, "sigungucode", "sigunguCode");
  const cat1 = pickStr(item, "cat1");
  const cat2 = pickStr(item, "cat2");
  const cat3 = pickStr(item, "cat3");
  const modifiedtime = pickStr(item, "modifiedtime", "modifiedTime");
  const tel = pickStr(item, "tel");
  const code = pickStr(item, "code");
  const name = pickStr(item, "name");
  const eventplace = pickStr(item, "eventplace", "eventPlace");
  const playtime = pickStr(item, "playtime", "playTime");
  const usetimefestival = pickStr(item, "usetimefestival", "useTimeFestival");
  const sponsor1 = pickStr(item, "sponsor1");
  const sponsor1tel = pickStr(item, "sponsor1tel", "sponsor1Tel");
  const sponsor2 = pickStr(item, "sponsor2");
  const sponsor2tel = pickStr(item, "sponsor2tel", "sponsor2Tel");
  const eventhomepage = pickStr(item, "eventhomepage", "eventHomepage");
  const program = pickStr(item, "program");
  const agelimit = pickStr(item, "agelimit", "ageLimit");
  const spendtimefestival = pickStr(
    item,
    "spendtimefestival",
    "spendTimeFestival",
  );
  const discountinfofestival = pickStr(
    item,
    "discountinfofestival",
    "discountInfoFestival",
  );
  const bookingplace = pickStr(item, "bookingplace", "bookingPlace");
  const placeinfo = pickStr(item, "placeinfo", "placeInfo");
  const subevent = pickStr(item, "subevent", "subEvent");
  const infoname = pickStr(item, "infoname", "infoName");
  const infotext = pickStr(item, "infotext", "infoText");
  const serialnum = pickStr(item, "serialnum", "serialNum");
  const fldgubun = pickStr(item, "fldgubun", "fldGubun");
  const subnum = pickStr(item, "subnum", "subNum");
  const subcontentid = pickStr(item, "subcontentid", "subContentId");
  const subname = pickStr(item, "subname", "subName");
  const subdetailoverview = pickStr(
    item,
    "subdetailoverview",
    "subDetailOverview",
  );
  const subdetailimg = pickStr(item, "subdetailimg", "subDetailImg");
  const subdetailalt = pickStr(item, "subdetailalt", "subDetailAlt");
  const distance = pickStr(item, "distance", "dist");
  const schedule = pickStr(item, "schedule");
  const taketime = pickStr(item, "taketime", "takeTime");
  const theme = pickStr(item, "theme");
  const addr2 = pickStr(item, "addr2");
  const infocenter = pickStr(item, "infocenter", "infoCenter");
  const usetime = pickStr(item, "usetime", "useTime");
  const restdate = pickStr(item, "restdate", "restDate");
  const parking = pickStr(item, "parking");
  const useseason = pickStr(item, "useseason", "useSeason");
  const opendate = pickStr(item, "opendate", "openDate");
  const expguide = pickStr(item, "expguide", "expGuide");
  const expagerange = pickStr(item, "expagerange", "expAgeRange");
  const accomcount = pickStr(item, "accomcount", "accomCount");
  const chkbabycarriage = pickStr(item, "chkbabycarriage", "chkBabyCarriage");
  const chkpet = pickStr(item, "chkpet", "chkPet");
  const chkcreditcard = pickStr(item, "chkcreditcard", "chkCreditCard");
  const firstmenu = pickStr(item, "firstmenu", "firstMenu");
  const treatmenu = pickStr(item, "treatmenu", "treatMenu");
  const opentimefood = pickStr(item, "opentimefood", "openTimeFood");
  const restdatefood = pickStr(item, "restdatefood", "restDateFood");
  const parkingfood = pickStr(item, "parkingfood", "parkingFood");
  const reservationfood = pickStr(item, "reservationfood", "reservationFood");
  const packing = pickStr(item, "packing");
  const scalefood = pickStr(item, "scalefood", "scaleFood");
  const seatingtype = pickStr(item, "seatingtype", "seatingType", "seat");
  const smoking = pickStr(item, "smoking");
  const infocenterfood = pickStr(item, "infocenterfood", "infoCenterFood");
  const chkcreditcardfood = pickStr(
    item,
    "chkcreditcardfood",
    "chkCreditCardFood",
  );
  const kidsfacility = pickStr(item, "kidsfacility", "kidsFacility");
  const discountinfofood = pickStr(item, "discountinfofood", "discountInfoFood");
  const usefee = pickStr(item, "usefee", "useFee");
  const usefeeleports = pickStr(item, "usefeeleports", "useFeeLeports");
  const usetimeculture = pickStr(item, "usetimeculture", "useTimeCulture");
  const restdateculture = pickStr(item, "restdateculture", "restDateCulture");
  const parkingculture = pickStr(item, "parkingculture", "parkingCulture");
  const infocenterculture = pickStr(
    item,
    "infocenterculture",
    "infoCenterCulture",
  );
  const usetimeleports = pickStr(item, "usetimeleports", "useTimeLeports");
  const restdateleports = pickStr(item, "restdateleports", "restDateLeports");
  const parkingleports = pickStr(item, "parkingleports", "parkingLeports");
  const infocenterleports = pickStr(
    item,
    "infocenterleports",
    "infoCenterLeports",
  );
  const openperiod = pickStr(item, "openperiod", "openPeriod");
  const reservation = pickStr(item, "reservation");

  const out: Record<string, unknown> = {};
  if (contentId) out.contentId = contentId;
  if (title) out.title = title;
  if (galTitle && !title) out.title = galTitle;
  if (imgname) {
    out.imgname = imgname;
    if (action === "detailImage" && !out.title) out.title = imgname;
  }
  if (firstimage) out.firstimage = firstimage;
  if (originimgurl) out.originimgurl = originimgurl;
  if (smallimageurl) out.smallimageurl = smallimageurl;
  if (galWebImageUrl) out.galWebImageUrl = galWebImageUrl;
  if (photographer) {
    out.photographer = photographer;
    out.galPhotographer = photographer;
  }
  if (overview) out.overview = overview;
  if (homepage) out.homepage = homepage;
  if (addr1) out.addr1 = addr1;
  if (addr2) out.addr2 = addr2;
  if (mapx) out.mapx = mapx;
  if (mapy) out.mapy = mapy;
  if (contentTypeId) out.contentTypeId = contentTypeId;
  if (eventStartDate) out.eventStartDate = eventStartDate;
  if (eventEndDate) out.eventEndDate = eventEndDate;
  if (areaCode) out.areaCode = areaCode;
  if (sigunguCode) out.sigunguCode = sigunguCode;
  if (cat1) out.cat1 = cat1;
  if (cat2) out.cat2 = cat2;
  if (cat3) out.cat3 = cat3;
  if (modifiedtime) out.modifiedtime = modifiedtime;
  if (tel) out.tel = tel;
  if (code) out.code = code;
  if (name) out.name = name;
  if (eventplace) out.eventplace = eventplace;
  if (playtime) out.playtime = playtime;
  if (usetimefestival) out.usetimefestival = usetimefestival;
  if (sponsor1) out.sponsor1 = sponsor1;
  if (sponsor1tel) out.sponsor1tel = sponsor1tel;
  if (sponsor2) out.sponsor2 = sponsor2;
  if (sponsor2tel) out.sponsor2tel = sponsor2tel;
  if (eventhomepage) out.eventhomepage = eventhomepage;
  if (program) out.program = program;
  if (agelimit) out.agelimit = agelimit;
  if (spendtimefestival) out.spendtimefestival = spendtimefestival;
  if (discountinfofestival) out.discountinfofestival = discountinfofestival;
  if (bookingplace) out.bookingplace = bookingplace;
  if (placeinfo) out.placeinfo = placeinfo;
  if (subevent) out.subevent = subevent;
  if (infoname) out.infoname = infoname;
  if (infotext) out.infotext = infotext;
  if (serialnum) out.serialnum = serialnum;
  if (fldgubun) out.fldgubun = fldgubun;
  if (subnum) out.subnum = subnum;
  if (subcontentid) out.subcontentid = subcontentid;
  if (subname) out.subname = subname;
  if (subdetailoverview) out.subdetailoverview = subdetailoverview;
  if (subdetailimg) out.subdetailimg = subdetailimg;
  if (subdetailalt) out.subdetailalt = subdetailalt;
  if (distance) out.distance = distance;
  if (schedule) out.schedule = schedule;
  if (taketime) out.taketime = taketime;
  if (theme) out.theme = theme;
  if (infocenter) out.infocenter = infocenter;
  if (usetime) out.usetime = usetime;
  if (restdate) out.restdate = restdate;
  if (parking) out.parking = parking;
  if (useseason) out.useseason = useseason;
  if (opendate) out.opendate = opendate;
  if (expguide) out.expguide = expguide;
  if (expagerange) out.expagerange = expagerange;
  if (accomcount) out.accomcount = accomcount;
  if (chkbabycarriage) out.chkbabycarriage = chkbabycarriage;
  if (chkpet) out.chkpet = chkpet;
  if (chkcreditcard) out.chkcreditcard = chkcreditcard;
  if (firstmenu) out.firstmenu = firstmenu;
  if (treatmenu) out.treatmenu = treatmenu;
  if (opentimefood) out.opentimefood = opentimefood;
  if (restdatefood) out.restdatefood = restdatefood;
  if (parkingfood) out.parkingfood = parkingfood;
  if (reservationfood) out.reservationfood = reservationfood;
  if (packing) out.packing = packing;
  if (scalefood) out.scalefood = scalefood;
  if (seatingtype) out.seatingtype = seatingtype;
  if (smoking) out.smoking = smoking;
  if (infocenterfood) out.infocenterfood = infocenterfood;
  if (chkcreditcardfood) out.chkcreditcardfood = chkcreditcardfood;
  if (kidsfacility) out.kidsfacility = kidsfacility;
  if (discountinfofood) out.discountinfofood = discountinfofood;
  if (usefee) out.usefee = usefee;
  if (usefeeleports) out.usefeeleports = usefeeleports;
  if (usetimeculture) out.usetimeculture = usetimeculture;
  if (restdateculture) out.restdateculture = restdateculture;
  if (parkingculture) out.parkingculture = parkingculture;
  if (infocenterculture) out.infocenterculture = infocenterculture;
  if (usetimeleports) out.usetimeleports = usetimeleports;
  if (restdateleports) out.restdateleports = restdateleports;
  if (parkingleports) out.parkingleports = parkingleports;
  if (infocenterleports) out.infocenterleports = infocenterleports;
  if (openperiod) out.openperiod = openperiod;
  if (reservation) out.reservation = reservation;

  if (action === "searchPhoto") {
    const imageUrl = galWebImageUrl || firstimage;
    if (imageUrl) out.imageUrl = imageUrl;
  } else if (action === "detailImage") {
    const imageUrl = originimgurl || smallimageurl || firstimage;
    if (imageUrl) out.imageUrl = imageUrl;
  } else if (
    action !== "areaCode" &&
    action !== "detailIntro" &&
    action !== "detailInfo"
  ) {
    const imageUrl = firstimage || originimgurl || galWebImageUrl;
    if (imageUrl) out.imageUrl = imageUrl;
  }

  return out;
}

function normalizeUpstreamItem(
  action: Action,
  item: Record<string, unknown>,
): Record<string, unknown> {
  const normalized = normalizeItem(action, item);
  if (!isWithAction(action)) return normalized;
  for (const [key, value] of Object.entries(item)) {
    if (normalized[key] != null) continue;
    if (value == null || typeof value === "object") continue;
    const text = String(value).trim();
    if (!text) continue;
    normalized[key] = text;
  }
  return normalized;
}

const UPSTREAM_TIMEOUT_MS = 10_000;

async function callTourApi(
  locale: TourApiLocale,
  action: Action,
  query: Record<string, string>,
  serviceKey: string,
) {
  const spec = isWithAction(action)
    ? WITH_ACTIONS[action]
    : actionsForLocale(locale)[action];
  const { base, path } = spec;
  const params = new URLSearchParams({
    MobileOS: "ETC",
    MobileApp: "gateo",
    _type: "json",
    ...query,
  });
  // serviceKey: raw as_is — do not URLSearchParams-encode (may double-encode)
  const url = `${base}/${path}?serviceKey=${serviceKey}&${params.toString()}`;

  const res = await fetch(url, {
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
  });
  const text = await res.text();
  let parsed: Record<string, unknown> | null = null;
  try {
    parsed = JSON.parse(text) as Record<string, unknown>;
  } catch {
    parsed = null;
  }

  const response = parsed?.response as Record<string, unknown> | undefined;
  const header = response?.header as Record<string, unknown> | undefined;
  const body = response?.body as Record<string, unknown> | undefined;
  const itemsWrap = body?.items as Record<string, unknown> | string | undefined;
  const rawItems =
    itemsWrap && typeof itemsWrap === "object"
      ? (itemsWrap as Record<string, unknown>).item
      : undefined;
  const arr = asItemArray(rawItems);
  const resultCode = header?.resultCode != null ? String(header.resultCode) : null;
  const resultMsg = header?.resultMsg != null ? String(header.resultMsg) : null;

  if (!res.ok) {
    return {
      ok: false as const,
      status: res.status,
      message: resultMsg || `TourAPI HTTP ${res.status}`,
      resultCode,
      resultMsg,
      items: [] as Record<string, unknown>[],
      rawCount: 0,
    };
  }

  if (resultCode && resultCode !== "0000" && resultCode !== "0") {
    return {
      ok: false as const,
      status: res.status,
      message: resultMsg || `TourAPI resultCode ${resultCode}`,
      resultCode,
      resultMsg,
      items: [] as Record<string, unknown>[],
      rawCount: 0,
    };
  }

  const totalCount = Number(body?.totalCount ?? arr.length) || arr.length;
  return {
    ok: true as const,
    status: res.status,
    message: resultMsg || "OK",
    resultCode: resultCode || "0000",
    resultMsg,
    items: arr.map((it) => normalizeUpstreamItem(action, it)),
    rawCount: totalCount,
  };
}

function buildUpstreamQuery(
  action: Action,
  body: Record<string, unknown>,
): Record<string, string> {
  const numOfRows = String(clampRows(body.numOfRows));
  const pageNo = String(
    Math.max(1, Math.floor(Number(body.pageNo) || 1)),
  );

  switch (action) {
    case "searchKeyword":
      return {
        keyword: guardKeyword(body.keyword),
        numOfRows,
        pageNo,
      };
    case "detailCommon":
      return { contentId: guardContentId(body.contentId) };
    case "detailImage":
      return {
        contentId: guardContentId(body.contentId),
        numOfRows,
        pageNo,
        imageYN: "Y",
      };
    case "searchPhoto":
      return {
        keyword: guardKeyword(body.keyword),
        numOfRows,
        pageNo,
      };
    case "searchFestival": {
      const q: Record<string, string> = {
        eventStartDate: guardYyyymmdd(body.eventStartDate, "eventStartDate"),
        numOfRows,
        pageNo,
      };
      const eventEndDate = optionalYyyymmdd(body.eventEndDate, "eventEndDate");
      if (eventEndDate) q.eventEndDate = eventEndDate;
      const areaCode = optionalCode(body.areaCode, "areaCode");
      if (areaCode) q.areaCode = areaCode;
      const sigunguCode = optionalCode(body.sigunguCode, "sigunguCode");
      if (sigunguCode) q.sigunguCode = sigunguCode;
      return q;
    }
    case "areaBasedList": {
      const areaCode = optionalCode(body.areaCode, "areaCode");
      if (!areaCode) throw new Error("areaCode is required");
      const q: Record<string, string> = {
        areaCode,
        numOfRows,
        pageNo,
      };
      const contentTypeId = optionalCode(body.contentTypeId, "contentTypeId");
      if (contentTypeId) q.contentTypeId = contentTypeId;
      const sigunguCode = optionalCode(body.sigunguCode, "sigunguCode");
      if (sigunguCode) q.sigunguCode = sigunguCode;
      return q;
    }
    case "locationBasedList": {
      const mapX = guardMapCoord(body.mapX ?? body.mapx, "mapX");
      const mapY = guardMapCoord(body.mapY ?? body.mapy, "mapY");
      const radius = guardRadiusMeters(body.radius);
      const q: Record<string, string> = {
        mapX,
        mapY,
        radius,
        numOfRows,
        pageNo,
        arrange: guardArrange(body.arrange),
      };
      const contentTypeId = optionalCode(body.contentTypeId, "contentTypeId");
      if (contentTypeId) q.contentTypeId = contentTypeId;
      return q;
    }
    case "areaCode": {
      const q: Record<string, string> = { numOfRows, pageNo };
      const areaCode = optionalCode(body.areaCode, "areaCode");
      if (areaCode) q.areaCode = areaCode;
      return q;
    }
    case "detailIntro":
      return {
        contentId: guardContentId(body.contentId),
        contentTypeId: guardContentTypeId(body.contentTypeId),
      };
    case "detailInfo":
      return {
        contentId: guardContentId(body.contentId),
        contentTypeId: guardContentTypeId(body.contentTypeId),
        numOfRows,
        pageNo,
      };
    case "searchKeyword2": {
      const q: Record<string, string> = {
        keyword: guardKeyword(body.keyword),
        numOfRows,
        pageNo,
      };
      const contentTypeId = optionalCode(body.contentTypeId, "contentTypeId");
      if (contentTypeId) q.contentTypeId = contentTypeId;
      return q;
    }
    case "detailCommon2":
    case "detailWithTour2": {
      const q: Record<string, string> = {
        contentId: guardContentId(body.contentId),
        numOfRows,
        pageNo,
      };
      const contentTypeId = optionalCode(body.contentTypeId, "contentTypeId");
      if (contentTypeId) q.contentTypeId = contentTypeId;
      return q;
    }
    default:
      throw new Error("unsupported action");
  }
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function toYmd(d: Date): string {
  return `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}`;
}

/** Match client festivalTimeFilter.rolling12MonthRangeYmd */
function rolling12MonthRangeYmd(now = new Date()): {
  eventStartDate: string;
  eventEndDate: string;
} {
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  const end = new Date(now.getFullYear(), now.getMonth() + 12, 0);
  return { eventStartDate: toYmd(start), eventEndDate: toYmd(end) };
}

function ageMs(fetchedAt: string | null | undefined): number {
  if (!fetchedAt) return Number.POSITIVE_INFINITY;
  const t = Date.parse(fetchedAt);
  if (!Number.isFinite(t)) return Number.POSITIVE_INFINITY;
  return Date.now() - t;
}

function getServiceRoleClient() {
  const url = Deno.env.get("SUPABASE_URL")?.trim();
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")?.trim();
  if (!url || !key) return null;
  return createClient(url, key);
}

type CacheRow = {
  cache_key: string;
  payload: unknown;
  fetched_at: string;
};

async function readFestivalCache(
  cacheKey: string,
): Promise<CacheRow | null> {
  const sb = getServiceRoleClient();
  if (!sb) return null;
  const { data, error } = await sb
    .from("tourapi_festival_cache")
    .select("cache_key, payload, fetched_at")
    .eq("cache_key", cacheKey)
    .maybeSingle();
  if (error) {
    console.error("[tourapi-proxy] cache read", error.message);
    return null;
  }
  return (data as CacheRow | null) ?? null;
}

async function readDetailIntroDailyCount(): Promise<number> {
  const key = detailIntroCounterCacheKey(kstYmd());
  const row = await readFestivalCache(key);
  const count = Number(
    (row?.payload as { count?: unknown } | null)?.count ?? 0,
  );
  return Number.isFinite(count) && count > 0 ? Math.floor(count) : 0;
}

async function incrementDetailIntroDailyCount(): Promise<void> {
  const key = detailIntroCounterCacheKey(kstYmd());
  const current = await readDetailIntroDailyCount();
  await writeFestivalCache(key, { count: current + 1 });
}

async function readIntroSnippetCache(
  locale: TourApiLocale,
  contentId: string,
): Promise<{ playtime?: string; usetimefestival?: string } | null> {
  const cacheKey = introSnippetCacheKey(locale, contentId);
  const row = await readFestivalCache(cacheKey);
  if (!row?.fetched_at) return null;
  if (ageMs(row.fetched_at) > INTRO_SNIPPET_TTL_MS) return null;
  const payload = row.payload as {
    playtime?: string;
    usetimefestival?: string;
  } | null;
  if (!payload) return null;
  const playtime = String(payload.playtime ?? "").trim();
  const usetimefestival = String(payload.usetimefestival ?? "").trim();
  if (!playtime && !usetimefestival) return null;
  return { playtime, usetimefestival };
}

async function writeIntroSnippetCache(
  locale: TourApiLocale,
  contentId: string,
  snippet: { playtime?: string; usetimefestival?: string },
): Promise<void> {
  const playtime = String(snippet.playtime ?? "").trim();
  const usetimefestival = String(snippet.usetimefestival ?? "").trim();
  if (!playtime && !usetimefestival) return;
  await writeFestivalCache(introSnippetCacheKey(locale, contentId), {
    playtime,
    usetimefestival,
  });
}

async function enrichFestivalWindowIntroFields(
  items: Record<string, unknown>[],
  locale: TourApiLocale,
  serviceKey: string,
): Promise<void> {
  if (!introHomepageFlagOn()) return;

  const eligible = items.filter((item) =>
    festivalItemWithinIntroWindow(item),
  );
  if (!eligible.length) return;

  let used = await readDetailIntroDailyCount();
  let callsThisResponse = 0;

  for (const item of eligible) {
    const contentId = String(item.contentId ?? "").trim();
    if (!contentId) continue;

    const cachedSnippet = await readIntroSnippetCache(locale, contentId);
    if (cachedSnippet) {
      mergeIntroSnippetOntoItem(item, cachedSnippet);
      continue;
    }

    if (!canMakeDetailIntroCall(used)) continue;
    if (callsThisResponse >= FESTIVAL_WINDOW_INTRO_PER_REQUEST) continue;

    try {
      const introResult = await callTourApi(
        locale,
        "detailIntro",
        { contentId, contentTypeId: FESTIVAL_CONTENT_TYPE_ID },
        serviceKey,
      );
      used += 1;
      callsThisResponse += 1;
      await incrementDetailIntroDailyCount();

      if (!introResult.ok) continue;
      const row = introResult.items[0];
      if (!row) continue;

      const snippet = {
        playtime: row.playtime != null ? String(row.playtime) : "",
        usetimefestival: row.usetimefestival != null
          ? String(row.usetimefestival)
          : "",
      };
      await writeIntroSnippetCache(locale, contentId, snippet);
      mergeIntroSnippetOntoItem(item, snippet);
    } catch {
      // skip silently — keep existing list fields
    }
  }
}

async function writeFestivalCache(
  cacheKey: string,
  payload: unknown,
): Promise<boolean> {
  const sb = getServiceRoleClient();
  if (!sb) return false;
  const now = new Date().toISOString();
  const { error } = await sb.from("tourapi_festival_cache").upsert(
    {
      cache_key: cacheKey,
      payload,
      fetched_at: now,
      source: "tourapi",
      updated_at: now,
    },
    { onConflict: "cache_key" },
  );
  if (error) {
    console.error("[tourapi-proxy] cache write", error.message);
    return false;
  }
  return true;
}

type FestivalWindowPage = Awaited<ReturnType<typeof callTourApi>>;

async function fetchFestivalWindowPagesForRange(
  locale: TourApiLocale,
  serviceKey: string,
  eventStartDate: string,
  eventEndDate: string,
): Promise<{ ok: boolean; pages: FestivalWindowPage[]; message?: string }> {
  const pages: FestivalWindowPage[] = [];
  for (let pageNo = 1; pageNo <= FESTIVAL_WINDOW_MAX_PAGES; pageNo += 1) {
    let page: FestivalWindowPage;
    try {
      page = await callTourApi(
        locale,
        "searchFestival",
        {
          eventStartDate,
          eventEndDate,
          numOfRows: String(FESTIVAL_WINDOW_PAGE_ROWS),
          pageNo: String(pageNo),
          arrange: FESTIVAL_WINDOW_ARRANGE,
        },
        serviceKey,
      );
    } catch (err) {
      const msg = (err as Error)?.message || "upstream fetch failed";
      if (pages.some((p) => p?.ok)) break;
      return { ok: false, pages: [], message: msg };
    }
    pages.push(page);
    if (!page.ok) {
      if (pages.some((p) => p?.ok)) break;
      return {
        ok: false,
        pages: [],
        message: page.message || "searchFestival failed",
      };
    }
    const count = Array.isArray(page.items) ? page.items.length : 0;
    if (count < FESTIVAL_WINDOW_PAGE_ROWS) break;
  }

  const anyOk = pages.some((p) => p?.ok);
  if (!anyOk) {
    return {
      ok: false,
      pages: [],
      message: pages[0]?.message || "searchFestival failed",
    };
  }
  return { ok: true, pages };
}

function mergePagesFromRanges(
  rangeResults: { ok: boolean; pages: FestivalWindowPage[] }[],
): Record<string, unknown>[] {
  const allPages: FestivalWindowPage[] = [];
  for (const r of rangeResults) {
    if (r.ok) allPages.push(...r.pages);
  }
  return mergeFestivalPages(allPages);
}

function totalCountFromRangeResults(
  primary: FestivalWindowPage[],
  extras: { ok: boolean; pages: FestivalWindowPage[] }[] = [],
): number {
  let max = maxFestivalWindowTotalCount(primary);
  for (const r of extras) {
    if (!r.ok) continue;
    const n = maxFestivalWindowTotalCount(r.pages);
    if (n > max) max = n;
  }
  return max;
}

async function fetchFestivalWindowLive(
  locale: TourApiLocale,
  serviceKey: string,
  eventStartDate: string,
  eventEndDate: string,
): Promise<{
  ok: boolean;
  items: Record<string, unknown>[];
  message?: string;
}> {
  const fetchRange = (start: string, end: string) =>
    fetchFestivalWindowPagesForRange(locale, serviceKey, start, end);

  let rangeResult = await fetchRange(eventStartDate, eventEndDate);
  if (!rangeResult.ok) {
    return { ok: false, items: [], message: rangeResult.message };
  }

  let merged = mergeFestivalPages(rangeResult.pages);
  let extraRangeFetches = 0;
  const chunkRangeResults: { ok: boolean; pages: FestivalWindowPage[] }[] = [];

  const totalCount = () =>
    totalCountFromRangeResults(rangeResult.pages, chunkRangeResults);

  const looksIncomplete = () =>
    festivalWindowFetchLooksIncomplete(merged.length, totalCount());

  while (looksIncomplete() && extraRangeFetches < FESTIVAL_WINDOW_MAX_RETRY) {
    extraRangeFetches += 1;
    const retry = await fetchRange(eventStartDate, eventEndDate);
    if (!retry.ok) break;
    rangeResult = retry;
    merged = unionFestivalItemsByContentId(
      merged,
      mergeFestivalPages(retry.pages),
    );
  }

  if (looksIncomplete() && extraRangeFetches <= FESTIVAL_WINDOW_MAX_RETRY) {
    const chunks = splitFestivalWindowRange(eventStartDate, eventEndDate).slice(
      0,
      FESTIVAL_WINDOW_MAX_CHUNK_RANGES,
    );
    if (chunks.length > 1) {
      const chunkResults = await Promise.all(
        chunks.map((c) => fetchRange(c.eventStartDate, c.eventEndDate)),
      );
      chunkRangeResults.push(...chunkResults);
      const fromChunks = mergePagesFromRanges(chunkResults);
      merged = unionFestivalItemsByContentId(merged, fromChunks);
    }
  }

  return { ok: true, items: merged };
}

async function handleFestivalWindow(
  body: Record<string, unknown>,
  serviceKey: string,
  locale: TourApiLocale,
): Promise<Response> {
  const force = body.force === true;
  let eventStartDate: string;
  let eventEndDate: string;
  if (body.eventStartDate != null || body.eventEndDate != null) {
    eventStartDate = guardYyyymmdd(body.eventStartDate, "eventStartDate");
    eventEndDate = guardYyyymmdd(body.eventEndDate, "eventEndDate");
  } else {
    const range = rolling12MonthRangeYmd();
    eventStartDate = range.eventStartDate;
    eventEndDate = range.eventEndDate;
  }
  const cacheKey = `list:${locale}:rolling12:${eventStartDate}:${eventEndDate}`;
  const cached = await readFestivalCache(cacheKey);
  const cachedAge = ageMs(cached?.fetched_at);
  const cachedItems = Array.isArray(
    (cached?.payload as { items?: unknown } | null)?.items,
  )
    ? ((cached!.payload as { items: Record<string, unknown>[] }).items)
    : null;

  if (!force && cachedItems && cachedAge <= LIST_FRESH_MS) {
    return jsonResponse({
      ok: true,
      action: "festivalWindow",
      items: cachedItems,
      rawCount: cachedItems.length,
      fromCache: true,
      stale: false,
      fetchedAt: cached!.fetched_at,
      eventStartDate,
      eventEndDate,
    });
  }

  const live = await fetchFestivalWindowLive(
    locale,
    serviceKey,
    eventStartDate,
    eventEndDate,
  );
  if (live.ok) {
    await enrichFestivalWindowIntroFields(live.items, locale, serviceKey);
    await writeFestivalCache(cacheKey, { items: live.items });
    return jsonResponse({
      ok: true,
      action: "festivalWindow",
      items: live.items,
      rawCount: live.items.length,
      fromCache: false,
      stale: false,
      fetchedAt: new Date().toISOString(),
      eventStartDate,
      eventEndDate,
    });
  }

  if (cachedItems && cachedAge <= LIST_STALE_MS) {
    return jsonResponse({
      ok: true,
      action: "festivalWindow",
      items: cachedItems,
      rawCount: cachedItems.length,
      fromCache: true,
      stale: true,
      fetchedAt: cached!.fetched_at,
      eventStartDate,
      eventEndDate,
      message: live.message || "serving stale festival window",
    });
  }

  return jsonResponse({
    ok: false,
    action: "festivalWindow",
    items: [],
    rawCount: 0,
    fromCache: false,
    stale: false,
    message: live.message || "축제 목록을 불러오지 못했습니다.",
    eventStartDate,
    eventEndDate,
  });
}

async function handleFestivalDetail(
  body: Record<string, unknown>,
  serviceKey: string,
  locale: TourApiLocale,
): Promise<Response> {
  const force = body.force === true;
  const contentId = guardContentId(body.contentId);
  const contentTypeId =
    body.contentTypeId != null && String(body.contentTypeId).trim()
      ? guardContentTypeId(body.contentTypeId)
      : FESTIVAL_CONTENT_TYPE_ID;
  const cacheKey = `detail:${locale}:${contentId}`;
  const cached = await readFestivalCache(cacheKey);
  const cachedAge = ageMs(cached?.fetched_at);
  const cachedPayload = cached?.payload as {
    intro?: Record<string, unknown> | null;
    common?: Record<string, unknown> | null;
    info?: Record<string, unknown>[];
  } | null;

  if (
    !force &&
    cachedPayload &&
    cachedAge <= DETAIL_FRESH_MS &&
    (cachedPayload.intro || cachedPayload.common ||
      (Array.isArray(cachedPayload.info) && cachedPayload.info.length > 0))
  ) {
    let freshCommon = cachedPayload.common || null;
    if (introHomepageFlagOn() && freshCommon) {
      freshCommon = applyHomepagePolicyToItem(
        { ...freshCommon },
        contentId,
      );
    }
    return jsonResponse({
      ok: true,
      action: "festivalDetail",
      contentId,
      intro: cachedPayload.intro || null,
      common: freshCommon,
      info: Array.isArray(cachedPayload.info) ? cachedPayload.info : [],
      items: cachedPayload.intro ? [cachedPayload.intro] : [],
      rawCount: 1,
      fromCache: true,
      stale: false,
      fetchedAt: cached!.fetched_at,
    });
  }

  let introResult: Awaited<ReturnType<typeof callTourApi>> | null = null;
  let commonResult: Awaited<ReturnType<typeof callTourApi>> | null = null;
  let infoResult: Awaited<ReturnType<typeof callTourApi>> | null = null;
  let liveError = "";

  try {
    const [intro, common, info] = await Promise.all([
      callTourApi(
        locale,
        "detailIntro",
        { contentId, contentTypeId },
        serviceKey,
      ),
      callTourApi(locale, "detailCommon", { contentId }, serviceKey),
      callTourApi(
        locale,
        "detailInfo",
        {
          contentId,
          contentTypeId,
          numOfRows: "30",
          pageNo: "1",
        },
        serviceKey,
      ),
    ]);
    introResult = intro;
    commonResult = common;
    infoResult = info;
  } catch (err) {
    liveError = (err as Error)?.message || "upstream fetch failed";
  }

  const intro = introResult?.ok ? (introResult.items[0] || null) : null;
  const commonStored = commonResult?.ok ? (commonResult.items[0] || null) : null;
  const common = introHomepageFlagOn() && commonStored
    ? applyHomepagePolicyToItem({ ...commonStored }, contentId)
    : commonStored;
  const info = infoResult?.ok && Array.isArray(infoResult.items)
    ? infoResult.items
    : [];
  const anyOk = Boolean(intro || commonStored || info.length > 0);

  if (anyOk) {
    const payload = { intro, common: commonStored, info };
    await writeFestivalCache(cacheKey, payload);
    return jsonResponse({
      ok: true,
      action: "festivalDetail",
      contentId,
      intro,
      common,
      info,
      items: intro ? [intro] : [],
      rawCount: intro ? 1 : 0,
      fromCache: false,
      stale: false,
      fetchedAt: new Date().toISOString(),
    });
  }

  if (
    cachedPayload &&
    cachedAge <= DETAIL_STALE_MS &&
    (cachedPayload.intro || cachedPayload.common ||
      (Array.isArray(cachedPayload.info) && cachedPayload.info.length > 0))
  ) {
    const staleStored = cachedPayload.common || null;
    const staleCommon = introHomepageFlagOn() && staleStored
      ? applyHomepagePolicyToItem({ ...staleStored }, contentId)
      : staleStored;
    return jsonResponse({
      ok: true,
      action: "festivalDetail",
      contentId,
      intro: cachedPayload.intro || null,
      common: staleCommon,
      info: Array.isArray(cachedPayload.info) ? cachedPayload.info : [],
      items: cachedPayload.intro ? [cachedPayload.intro] : [],
      rawCount: 1,
      fromCache: true,
      stale: true,
      fetchedAt: cached!.fetched_at,
      message: liveError ||
        introResult?.message ||
        commonResult?.message ||
        infoResult?.message ||
        "serving stale festival detail",
    });
  }

  return jsonResponse({
    ok: false,
    action: "festivalDetail",
    contentId,
    intro: null,
    common: null,
    info: [],
    items: [],
    rawCount: 0,
    fromCache: false,
    stale: false,
    message: liveError ||
      introResult?.message ||
      commonResult?.message ||
      infoResult?.message ||
      "상세 정보를 불러오지 못했습니다.",
  });
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    if (req.method !== "POST") {
      return jsonResponse({ ok: false, error: "POST required" }, 405);
    }

    const body = (await req.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    if (!body || typeof body !== "object") {
      return jsonResponse({ ok: false, error: "Invalid JSON body" }, 400);
    }

    const action = body.action;
    const isCacheAction =
      typeof action === "string" && CACHE_ACTIONS.has(action);
    const locale = parseTourApiLocale(body.locale);
    const isWith = typeof action === "string" && isWithAction(action);
    const isUpstreamAction =
      typeof action === "string" && action in actionsForLocale(locale);

    if (!isCacheAction && !isUpstreamAction && !isWith) {
      return jsonResponse(
        {
          ok: false,
          error: `action must be one of: ${[
            ...Object.keys(actionsForLocale("ko")),
            ...Object.keys(WITH_ACTIONS),
            ...CACHE_ACTIONS,
          ].join(", ")}`,
        },
        400,
      );
    }

    const serviceKey = Deno.env.get("TOUR_API_SERVICE_KEY")?.trim();
    if (!serviceKey) {
      return jsonResponse(
        { ok: false, error: "TOUR_API_SERVICE_KEY is not configured" },
        500,
      );
    }

    if (action === "festivalWindow") {
      return await handleFestivalWindow(body, serviceKey, locale);
    }
    if (action === "festivalDetail") {
      return await handleFestivalDetail(body, serviceKey, locale);
    }

    const typedAction = action as Action;

    const query = buildUpstreamQuery(typedAction, body);

    if (typedAction === "locationBasedList") {
      const cacheKey = locationCacheKey(locale, query);
      const cached = readLocationCache(cacheKey);
      if (cached) {
        return jsonResponse({ ...cached, cached: true, locale });
      }
    }

    let result: Awaited<ReturnType<typeof callTourApi>>;
    try {
      result = await callTourApi(locale, typedAction, query, serviceKey);
    } catch (upstreamErr) {
      const raw = (upstreamErr as Error)?.message || "upstream fetch failed";
      const safe = redactServiceKey(raw, serviceKey);
      console.error("[tourapi-proxy] upstream", safe);
      const timedOut = /abort|timeout/i.test(raw);
      return jsonResponse({
        ok: false,
        action: typedAction,
        status: timedOut ? 504 : 502,
        message: timedOut
          ? `TourAPI upstream timeout (${UPSTREAM_TIMEOUT_MS}ms)`
          : safe,
        resultCode: null,
        resultMsg: null,
        items: [],
        rawCount: 0,
      });
    }

    if (!result.ok) {
      return jsonResponse({
        ok: false,
        action: typedAction,
        status: result.status,
        message: redactServiceKey(result.message, serviceKey),
        resultMsg: result.resultMsg == null
          ? null
          : redactServiceKey(result.resultMsg, serviceKey),
        resultCode: result.resultCode,
        items: [],
        rawCount: 0,
      });
    }

    let responseItems = result.items;
    if (introHomepageFlagOn() && typedAction === "detailCommon") {
      responseItems = result.items.map((row) => {
        const contentId = String(row.contentId ?? body.contentId ?? "").trim();
        if (!contentId) return row;
        return applyHomepagePolicyToItem({ ...row }, contentId);
      });
    }

    const okPayload = {
      ok: true as const,
      action: typedAction,
      locale,
      items: responseItems,
      rawCount: result.rawCount,
      resultCode: result.resultCode,
    };

    if (typedAction === "locationBasedList") {
      writeLocationCache(locationCacheKey(locale, query), okPayload);
    }

    return jsonResponse(okPayload);
  } catch (error) {
    const err = error as Error;
    const serviceKey = Deno.env.get("TOUR_API_SERVICE_KEY")?.trim() ?? "";
    const safe = redactServiceKey(err.message || "Unknown error", serviceKey);
    console.error("[tourapi-proxy]", safe);
    return jsonResponse(
      { ok: false, error: safe },
      200,
    );
  }
});
