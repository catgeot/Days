/**
 * 카테고리 면별 나라 목록 — 권역(지리) 배타 분할.
 *
 * SSOT 오매칭 방지:
 * - 카테고리 라벨(휴양·자연·도시·문화·모험) = 지구본 5면 **지리 권역 UX** (테마 여행지 필터 아님).
 * - `TRAVEL_SPOTS.primaryCategory` / 휴양지 테마로 면을 재배치하지 말 것.
 * - 각 나라는 정확히 한 면에만 (타 면 스캔 테일·중첩 금지).
 * - 모리셔스·세이셸 → nature(서인도양). adventure → 남아메리카(+주변).
 * - PC 면 안 소분류 칩: [`globeFaceSubregions.js`](./globeFaceSubregions.js) (대면 재정의 금지).
 */

import { GLOBE_CATEGORY_IDS, GLOBE_FACE_CENTER_BY_CATEGORY } from './globeCategoryFocus.js';
import {
  GLOBE_COUNTRY_CATALOG,
  getGlobeCountryById,
  resolveGlobeCountryIdFromLabel,
} from './globeCountryCatalog.js';
import { normalizeLngNear } from './globeLngUtils.js';
import { TRAVEL_SPOTS } from '../data/travelSpots.js';

/**
 * 면별 상단 우선 시드 — 해당 권역에서 먼저 보여줄 나라.
 * 시드에 올린 나라는 그 면에 고정(배타).
 */
export const GLOBE_FACE_PRIORITY = {
  /** 한국 중심 아시아·남태평양(+중앙·서아시아) */
  paradise: [
    'kr', 'jp', 'tw', 'cn', 'th', 'vn', 'ph', 'id', 'my', 'sg', 'kh', 'au', 'nz', 'mv', 'hi', 'um',
    'ae', 'ir', 'sa', 'qa', 'kw', 'bh', 'om', 'ye', 'iq', 'sy', 'lb', 'il', 'jo', 'ps',
    'kz', 'uz', 'tm', 'tj', 'kg', 'az', 'am', 'ge',
    'pk', 'af', 'bd', 'bt', 'tl', 'kp', 'pg', 'mh', 'tv',
  ],
  /** 아프리카·서인도양 — 모리셔스·세이셸은 지리상 여기(휴양 테마로 옮기지 말 것) */
  nature: [
    'ke', 'tz', 'za', 'eg', 'na', 'mg', 'et', 'zm', 'mu', 'sc', 'ma',
    'ng', 'gh', 'cd', 'dz', 'tn', 'ly', 'sd', 'ao', 'cm',
  ],
  /** 유럽·북극(그린란드·스발바르) */
  urban: [
    'no', 'fr', 'gb', 'eng', 'sct', 'wls', 'nir', 'it', 'es', 'de', 'nl', 'cz', 'pt', 'gr', 'ch', 'hr', 'is', 'tr', 'gl', 'sj',
    'ua', 'pl', 'ro', 'bg', 'rs', 'cy', 'ee', 'lv', 'lt', 'sk', 'md', 'by', 'al', 'mk', 'xk', 'ba', 'me',
  ],
  /** 북미·중미·카리브·알래스카 */
  culture: [
    'us', 'ca', 'mx', 'cu', 'cr', 'gt', 'pa', 'jm', 'bs', 'ak',
    'ht', 'do', 'tt', 'bb', 'gd', 'lc', 'vc', 'ag', 'kn', 'dm', 'bz', 'hn', 'sv', 'ni',
  ],
  /** 남아메리카(+주변) — 테마「모험지」목록이 아님 */
  adventure: ['br', 'pe', 'ar', 'cl', 'co', 'ec', 'bo', 'py', 'uy', 've', 'gy', 'sr'],
};

/** @deprecated 하위 호환 */
export const GLOBE_FACE_REGIONS = new Proxy(
  {},
  {
    get(_t, prop) {
      if (typeof prop !== 'string') return undefined;
      if (!GLOBE_CATEGORY_IDS.includes(prop)) return undefined;
      return getFaceRegionsForCategory(prop);
    },
    ownKeys() {
      return [...GLOBE_CATEGORY_IDS];
    },
    getOwnPropertyDescriptor(_t, prop) {
      if (typeof prop === 'string' && GLOBE_CATEGORY_IDS.includes(prop)) {
        return { enumerable: true, configurable: true, value: getFaceRegionsForCategory(prop) };
      }
      return undefined;
    },
  },
);

export const GLOBE_FACE_REGION_DEFAULT_ZOOM = 4.2;
export const GLOBE_FACE_REGION_FLY_MS = 1800;
export const GLOBE_FACE_REGION_MAX_ZOOM = 6.4;

/** fitBounds 전 bbox 확장 — 국가 전체 윤곽이 화면 안에 들어오도록 */
export const GLOBE_FACE_REGION_SILHOUETTE_MARGIN = 0.18;

/** estimateZoomForBbox 대비 추가 pullback (실루엣 가독) */
export const GLOBE_FACE_REGION_SILHOUETTE_ZOOM_PULLBACK = 0.5;

/** cameraForBounds padding — maxZoom 산출 시 동일 값으로 유효 뷰포트를 맞춘다 */
export const GLOBE_FACE_REGION_CAMERA_PADDING_MOBILE = {
  top: 80,
  bottom: 200,
  left: 100,
  right: 40,
};

export const GLOBE_FACE_REGION_CAMERA_PADDING_DESKTOP = {
  top: 80,
  bottom: 80,
  left: 220,
  right: 64,
};

/** Tailwind `md` — 이 폭 이하는 왼쪽 나라 목록·하단 칩 레이아웃 */
export const GLOBE_FACE_REGION_NARROW_MAX_PX = 767;

/** 강조 레이어 minzoom과 같다. 이보다 낮으면 선택 나라 채움이 그려지지 않는다. */
export const GLOBE_COUNTRY_FOCUS_MIN_ZOOM = 1;

export function shouldResolveCountryFocusFlyCamera(viewportWidth) {
  const width = Number(viewportWidth) || 0;
  return width > 0 && width <= GLOBE_FACE_REGION_NARROW_MAX_PX;
}

export function clampCountryFocusZoom(zoom) {
  const z = Number(zoom);
  if (!Number.isFinite(z)) return GLOBE_COUNTRY_FOCUS_MIN_ZOOM;
  return Math.max(GLOBE_COUNTRY_FOCUS_MIN_ZOOM, z);
}

/** 이 경위도 폭보다 작은 나라는 윤곽만으로는 선택이 안 보인다. */
export const GLOBE_COUNTRY_SELECTION_PIN_MAX_SPAN_DEG = 2.2;

export function countryFocusNeedsSelectionPin(region) {
  const bbox = region?.bbox;
  if (!Array.isArray(bbox) || bbox.length !== 4) return false;
  const [west, south, east, north] = bbox.map(Number);
  if (![west, south, east, north].every((n) => Number.isFinite(n))) return false;
  const span = Math.max(Math.abs(east - west), Math.abs(north - south));
  return span > 0 && span < GLOBE_COUNTRY_SELECTION_PIN_MAX_SPAN_DEG;
}

/**
 * 카메라 패딩은 뷰포트 폭(레이아웃) 기준. UA만 보면 390으로 줄인 데스크톱이
 * 왼쪽 220px 패딩을 써서 globe fit 줌이 아시아 배율에 남는다.
 * @param {{ width?: number, height?: number }} viewport
 */
export function resolveFaceRegionCameraPadding(viewport = {}) {
  const width = Number(viewport.width) || 0;
  const height = Number(viewport.height) || 0;
  const narrow = width > 0 && width <= GLOBE_FACE_REGION_NARROW_MAX_PX;
  const base = {
    ...(narrow ? GLOBE_FACE_REGION_CAMERA_PADDING_MOBILE : GLOBE_FACE_REGION_CAMERA_PADDING_DESKTOP),
  };
  if (width > 0) {
    const maxSum = Math.max(48, Math.floor(width * 0.62));
    const sum = base.left + base.right;
    if (sum > maxSum) {
      const scale = maxSum / sum;
      base.left = Math.round(base.left * scale);
      base.right = Math.round(base.right * scale);
    }
  }
  if (height > 0) {
    const maxSum = Math.max(48, Math.floor(height * 0.62));
    const sum = base.top + base.bottom;
    if (sum > maxSum) {
      const scale = maxSum / sum;
      base.top = Math.round(base.top * scale);
      base.bottom = Math.round(base.bottom * scale);
    }
  }
  return base;
}

/** Mapbox GL world size at zoom 0. */
const GLOBE_MERCATOR_WORLD_PX = 512;

function mercatorDegreesPerPixel(zoom, lat) {
  const world = GLOBE_MERCATOR_WORLD_PX * 2 ** zoom;
  const lng = 360 / world;
  const cos = Math.cos((lat * Math.PI) / 180);
  const latScale = lng / Math.max(Math.abs(cos), 0.2);
  return { lng, lat: latScale };
}

/**
 * 패딩이 만든 빈 칸의 가운데에 나라 중심이 오도록 카메라 중심을 옮긴다.
 * 왼쪽·아래 크롬이 크면 중심은 서쪽·남쪽으로 간다.
 */
export function shiftLngLatForChromePadding(lng, lat, zoom, padding = {}) {
  const left = Number(padding.left) || 0;
  const right = Number(padding.right) || 0;
  const top = Number(padding.top) || 0;
  const bottom = Number(padding.bottom) || 0;
  const shiftX = (left - right) / 2;
  const shiftY = (top - bottom) / 2;
  const scale = mercatorDegreesPerPixel(zoom, lat);
  const nextLat = lat + (shiftY * scale.lat);
  return {
    lng: lng - (shiftX * scale.lng),
    lat: Math.max(-85, Math.min(85, nextLat)),
  };
}

/** 브루나이 칩은 나라 윤곽 대신 보르네오 섬 전체가 보이게 */
const BRUNEI_BORNEO_BBOX = [106, -4, 121, 9];

function clampFramingLatitude(bbox) {
  if (!Array.isArray(bbox) || bbox.length !== 4) return bbox;
  return [bbox[0], Math.max(-85, bbox[1]), bbox[2], Math.min(85, bbox[3])];
}

/**
 * 390 나라 찾기용 범위. 14° 최소 박스는 대만·태국을 아시아 배율에 남긴다.
 * 큰 나라는 나라 전체, 브루나이는 보르네오, 그 외는 윤곽이 화면 너비의 약 2/5가 되는 여백.
 * @param {{ id?: string, iso?: string, bbox?: number[] }} region
 * @returns {[number, number, number, number] | null}
 */
export function resolveNarrowCountryFramingBounds(region) {
  if (region?.id === 'bn' || region?.iso === 'BN') {
    return clampFramingLatitude(expandBboxForSilhouette(BRUNEI_BORNEO_BBOX, 0.18));
  }
  const bbox = region?.bbox;
  if (!Array.isArray(bbox) || bbox.length !== 4) return null;
  const [west, south, east, north] = bbox;
  if (![west, south, east, north].every((n) => Number.isFinite(n))) return null;
  const lngSpan = Math.abs(east - west);
  const latSpan = Math.abs(north - south);
  let margin = 0.25;
  if (lngSpan > 100 || latSpan > 50) margin = 0.08;
  else if (lngSpan > 45 || latSpan > 30) margin = 0.16;
  return clampFramingLatitude(expandBboxForSilhouette(bbox, margin));
}

/**
 * globe `cameraForBounds`는 비대칭 패딩을 줌에만 반영하고 중심은 화면 한가운데에 둔다.
 * 왼쪽·아래 크롬만큼 중심을 옮기되, 저줌에서 경위도를 수십 도 밀면 나라가 림으로 빠진다.
 */
export function nudgeGlobeCenterForChrome(lng, lat, zoom, padding = {}) {
  const left = Number(padding.left) || 0;
  const right = Number(padding.right) || 0;
  const top = Number(padding.top) || 0;
  const bottom = Number(padding.bottom) || 0;
  const limb = zoom < 1.2 ? 1.35 : 1;
  const shiftX = Math.max(-48, Math.min(48, ((left - right) / 2) * limb));
  const shiftY = Math.max(-48, Math.min(48, ((top - bottom) / 2) * limb));
  const scale = mercatorDegreesPerPixel(zoom, lat);
  const dLng = Math.max(-22, Math.min(22, shiftX * scale.lng));
  const dLat = Math.max(-8, Math.min(8, shiftY * scale.lat));
  return {
    lng: lng - dLng,
    lat: Math.max(-85, Math.min(85, lat + dLat)),
  };
}

/**
 * 좁은 화면에서 globe `cameraForBounds` 줌이 실루엣 상한보다 낮으면
 * 그 상한으로 올린다. 1280은 상한에 닿으므로 카메라를 그대로 둔다.
 */
export function resolveCountryFocusFlyCamera({
  camera = null,
  bounds = null,
  maxZoom,
  padding = {},
  anchorLng = 0,
  viewport = null,
} = {}) {
  const cap = Number(maxZoom);
  const fittedZoom = Number(camera?.zoom);
  if (!Number.isFinite(cap)) return camera;
  if (Number.isFinite(fittedZoom) && fittedZoom >= cap - 0.2) return camera;
  if (!Array.isArray(bounds) || bounds.length !== 4) return camera;
  const [west, south, east, north] = bounds;
  if (![west, south, east, north].every((n) => Number.isFinite(n))) return camera;

  // estimateZoomForBbox never uses a viewport narrower than 320px, so the cap
  // is too tight on a 390 canvas. Undo that floor before flying.
  let zoom = cap;
  const padded = viewport ? resolveSilhouetteViewport(viewport, padding) : null;
  const paddedWidth = Number(padded?.width) || 0;
  if (paddedWidth > 0 && paddedWidth < 320) {
    zoom -= Math.log2(320 / paddedWidth);
  }
  if (Number.isFinite(fittedZoom)) zoom = Math.max(zoom, fittedZoom);
  zoom = Math.min(zoom, cap);

  const centerLng = (west + east) / 2;
  const centerLat = (south + north) / 2;
  const shifted = shiftLngLatForChromePadding(centerLng, centerLat, zoom, padding);
  return {
    center: [normalizeLngNear(Number(anchorLng) || 0, shifted.lng), shifted.lat],
    zoom: clampCountryFocusZoom(zoom),
    pitch: 0,
    bearing: 0,
  };
}

/**
 * fitBounds padding을 반영한 실루엣 줌 계산용 뷰포트.
 * @param {{ width?: number, height?: number }} viewport
 * @param {{ top?: number, bottom?: number, left?: number, right?: number }} padding
 */
export function resolveSilhouetteViewport(viewport = {}, padding = {}) {
  const width = Math.max(
    (Number(viewport.width) || 0) - (Number(padding.left) || 0) - (Number(padding.right) || 0),
    200,
  );
  const height = Math.max(
    (Number(viewport.height) || 0) - (Number(padding.top) || 0) - (Number(padding.bottom) || 0),
    200,
  );
  return { width, height };
}

/** @type {Map<string, { globe: number, count: number, maxPop: number }> | null} */
let spotCountryStatsCache = null;

/** @type {Map<string, string> | null} countryId → exclusive face */
let exclusiveFaceByCountryCache = null;

/**
 * 권역 앵커 — 휴양 면은 아시아·남태평양 추가 앵커.
 */
const FACE_REGION_ANCHORS = {
  paradise: [
    GLOBE_FACE_CENTER_BY_CATEGORY.paradise,
    { lat: 15.0, lng: 105.0 },
    { lat: 20.0, lng: 78.0 },
    { lat: -18.0, lng: 178.0 },
    { lat: -17.0, lng: -149.0 },
  ],
  nature: [
    GLOBE_FACE_CENTER_BY_CATEGORY.nature,
    { lat: -10.0, lng: 45.0 },
    { lat: 16.0, lng: -24.0 }, // 대서양 아프리카 측(카보베르데)
  ],
  urban: [
    GLOBE_FACE_CENTER_BY_CATEGORY.urban,
    { lat: 70.0, lng: -40.0 }, // 북극·그린란드
  ],
  culture: [
    GLOBE_FACE_CENTER_BY_CATEGORY.culture,
    { lat: 64.0, lng: -150.0 }, // 알래스카
  ],
  adventure: [GLOBE_FACE_CENTER_BY_CATEGORY.adventure],
};

function distanceToAnchor(lat, lng, anchor) {
  const dLat = lat - anchor.lat;
  const dLngAbs = Math.abs(lng - anchor.lng);
  const dLng = Math.min(dLngAbs, 360 - dLngAbs);
  return Math.hypot(dLat, dLng);
}

export function faceAffinityDistance(id, category) {
  const region = GLOBE_COUNTRY_CATALOG[id];
  const anchors = FACE_REGION_ANCHORS[category];
  if (!region || !anchors?.length) return 999;
  let best = Infinity;
  for (const anchor of anchors) {
    const d = distanceToAnchor(region.lat, region.lng, anchor);
    if (d < best) best = d;
  }
  return best;
}

function buildSpotCountryStats() {
  if (spotCountryStatsCache) return spotCountryStatsCache;
  const map = new Map();
  for (const spot of TRAVEL_SPOTS) {
    const id = resolveGlobeCountryIdFromLabel(spot.country);
    if (!id) continue;
    if (!map.has(id)) {
      map.set(id, { globe: 0, count: 0, maxPop: 0 });
    }
    const e = map.get(id);
    e.count += 1;
    if (spot.showOnGlobe) e.globe += 1;
    e.maxPop = Math.max(e.maxPop, Number(spot.popularity) || 0);
  }
  spotCountryStatsCache = map;
  return map;
}

/**
 * 배타 배정: 시드 고정 → 나머지 nearest-face.
 * 시드 간 id 중복이 있으면 앞선 면이 우선.
 */
function buildExclusiveFaceByCountry() {
  if (exclusiveFaceByCountryCache) return exclusiveFaceByCountryCache;
  const map = new Map();

  for (const cat of GLOBE_CATEGORY_IDS) {
    for (const id of GLOBE_FACE_PRIORITY[cat] || []) {
      if (!GLOBE_COUNTRY_CATALOG[id]) continue;
      if (!map.has(id)) map.set(id, cat);
    }
  }

  for (const id of Object.keys(GLOBE_COUNTRY_CATALOG)) {
    if (map.has(id)) continue;
    let best = GLOBE_CATEGORY_IDS[0];
    let bestDist = Infinity;
    for (const cat of GLOBE_CATEGORY_IDS) {
      const d = faceAffinityDistance(id, cat);
      if (d < bestDist) {
        bestDist = d;
        best = cat;
      }
    }
    map.set(id, best);
  }

  exclusiveFaceByCountryCache = map;
  return map;
}

function compareByAffinityThenPopularity(aId, bId, category, stats) {
  const aDist = faceAffinityDistance(aId, category);
  const bDist = faceAffinityDistance(bId, category);
  if (aDist !== bDist) return aDist - bDist;

  const a = stats.get(aId) || { globe: 0, count: 0, maxPop: 0 };
  const b = stats.get(bId) || { globe: 0, count: 0, maxPop: 0 };
  if (b.globe !== a.globe) return b.globe - a.globe;
  if (b.count !== a.count) return b.count - a.count;
  if (b.maxPop !== a.maxPop) return b.maxPop - a.maxPop;

  const aLabel = GLOBE_COUNTRY_CATALOG[aId]?.labelKo || aId;
  const bLabel = GLOBE_COUNTRY_CATALOG[bId]?.labelKo || bId;
  return aLabel.localeCompare(bLabel, 'ko');
}

export function estimateZoomForBbox(bbox, viewport = {}) {
  if (!Array.isArray(bbox) || bbox.length !== 4) return GLOBE_FACE_REGION_DEFAULT_ZOOM;
  const [west, south, east, north] = bbox;
  if (![west, south, east, north].every((n) => Number.isFinite(n))) {
    return GLOBE_FACE_REGION_DEFAULT_ZOOM;
  }
  const width = Math.max(Number(viewport.width) || 1200, 320);
  const height = Math.max(Number(viewport.height) || 800, 320);
  const lngSpan = Math.max(Math.abs(east - west), 0.05);
  const latSpan = Math.max(Math.abs(north - south), 0.05);
  const zoomX = Math.log2((360 * (width / 256)) / lngSpan);
  const zoomY = Math.log2((180 * (height / 256)) / latSpan);
  return Math.min(zoomX, zoomY) - 0.35;
}

/**
 * @param {[number, number, number, number]} bbox
 * @param {number} [margin]
 */
/** 나라 칩 «찾기»용 — 윤곽 주변 맥락(이웃·바다)이 보이도록 최소 범위 확장 */
export function resolveCountryFinderBbox(region) {
  const bbox = region?.bbox;
  if (!Array.isArray(bbox) || bbox.length !== 4) return bbox;
  const [west, south, east, north] = bbox;
  if (![west, south, east, north].every((n) => Number.isFinite(n))) return bbox;

  if (region.id === 'bn' || region.iso === 'BN') {
    return [106, -4, 121, 9];
  }

  const lngSpan = Math.max(Math.abs(east - west), 0.05);
  const latSpan = Math.max(Math.abs(north - south), 0.05);
  const minLngSpan = 14;
  const minLatSpan = 11;
  if (lngSpan >= minLngSpan && latSpan >= minLatSpan) return bbox;

  const centerLng = (west + east) / 2;
  const centerLat = (south + north) / 2;
  const halfLng = Math.max(lngSpan / 2, minLngSpan / 2);
  const halfLat = Math.max(latSpan / 2, minLatSpan / 2);
  return [centerLng - halfLng, centerLat - halfLat, centerLng + halfLng, centerLat + halfLat];
}

export function expandBboxForSilhouette(bbox, margin = GLOBE_FACE_REGION_SILHOUETTE_MARGIN) {
  if (!Array.isArray(bbox) || bbox.length !== 4) return bbox;
  const [west, south, east, north] = bbox;
  if (![west, south, east, north].every((n) => Number.isFinite(n))) return bbox;
  const lngSpan = Math.max(Math.abs(east - west), 0.05);
  const latSpan = Math.max(Math.abs(north - south), 0.05);
  return [
    west - lngSpan * margin,
    south - latSpan * margin,
    east + lngSpan * margin,
    north + latSpan * margin,
  ];
}

/**
 * bbox 크기에 따라 실루엣(전체 윤곽)용 maxZoom — tight fit으로 화면 밖으로 잘리는 것 방지.
 * @param {[number, number, number, number]} bbox
 */
export function resolveSilhouetteMaxZoom(bbox, viewport = {}) {
  if (!Array.isArray(bbox) || bbox.length !== 4) return GLOBE_FACE_REGION_MAX_ZOOM;
  const [west, south, east, north] = bbox;
  if (![west, south, east, north].every((n) => Number.isFinite(n))) {
    return GLOBE_FACE_REGION_MAX_ZOOM;
  }

  const lngSpan = Math.max(Math.abs(east - west), 0.05);
  const latSpan = Math.max(Math.abs(north - south), 0.05);
  const area = lngSpan * latSpan;
  const estimated = estimateZoomForBbox(bbox, viewport) - GLOBE_FACE_REGION_SILHOUETTE_ZOOM_PULLBACK;

  if (lngSpan > 40 || latSpan > 35 || area > 800) return Math.min(3.8, estimated);
  if (lngSpan > 18 || latSpan > 15 || area > 200) return Math.min(4.8, estimated);
  if (lngSpan > 8 || latSpan > 8 || area > 60) return Math.min(5.4, estimated);
  if (lngSpan > 3 || latSpan > 3 || area > 12) return Math.min(5.2, estimated);
  if (lngSpan > 1.5 || latSpan > 1.5 || area > 4) return Math.min(4.6, estimated);
  return Math.min(4.2, estimated);
}

export function resolveFaceRegionCameraBounds(region, viewport = {}, padding = null) {
  const countryBbox = region?.bbox;
  const hubBbox = region?.hubBbox;
  const countryFinder = Boolean(region?.iso);

  let rawBounds = null;
  if (countryFinder && Array.isArray(countryBbox) && countryBbox.length === 4) {
    rawBounds = resolveCountryFinderBbox(region);
  } else if (Array.isArray(hubBbox) && hubBbox.length === 4) {
    rawBounds = hubBbox;
  } else if (Array.isArray(countryBbox) && countryBbox.length === 4) {
    rawBounds = countryBbox;
  }

  if (!rawBounds) {
    return { bounds: null, maxZoom: GLOBE_FACE_REGION_MAX_ZOOM, usedHub: false };
  }

  const silhouetteViewport = padding
    ? resolveSilhouetteViewport(viewport, padding)
    : viewport;

  return {
    bounds: expandBboxForSilhouette(rawBounds),
    maxZoom: resolveSilhouetteMaxZoom(rawBounds, silhouetteViewport),
    usedHub: rawBounds === hubBbox,
  };
}

/**
 * 해당 면 권역 나라만 (배타). 시드 → 나머지 권역 순.
 * @param {string | null | undefined} category
 */
export function getFaceRegionsForCategory(category) {
  if (!category || !GLOBE_CATEGORY_IDS.includes(category)) return [];

  const stats = buildSpotCountryStats();
  const exclusive = buildExclusiveFaceByCountry();
  const seen = new Set();
  const out = [];

  const pushId = (id) => {
    if (!id || seen.has(id)) return;
    if (exclusive.get(id) !== category) return;
    const region = getGlobeCountryById(id);
    if (!region) return;
    seen.add(id);
    out.push(region);
  };

  for (const id of GLOBE_FACE_PRIORITY[category] || []) {
    pushId(id);
  }

  const rest = [];
  for (const [id, face] of exclusive) {
    if (face !== category || seen.has(id)) continue;
    rest.push(id);
  }
  rest.sort((a, b) => compareByAffinityThenPopularity(a, b, category, stats));
  for (const id of rest) pushId(id);

  return out;
}

/**
 * @param {string | null | undefined} category
 * @param {string | null | undefined} regionId
 */
export function getFaceRegionById(category, regionId) {
  if (!regionId) return null;
  const fromList = getFaceRegionsForCategory(category).find((r) => r.id === regionId);
  if (fromList) return fromList;
  return getGlobeCountryById(regionId);
}

/** 배타 배정 조회 (감사·테스트용) */
export function getExclusiveFaceForCountry(countryId) {
  if (!countryId) return null;
  return buildExclusiveFaceByCountry().get(countryId) || null;
}
