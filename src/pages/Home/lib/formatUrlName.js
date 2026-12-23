import { TRAVEL_SPOTS } from '../data/travelSpots.js';
import { mergeCanonicalTravelSpot } from '../../../utils/travelSpotResolve.js';
import {
  isDomesticKoreaLocation,
  isDomesticKoreaLocationForTourApi,
} from '../../../utils/tourApiMatch.js';
import { uiPlacePoiCollidesWithCatalogParam } from './explorePlaceSlugGuard.js';
import { resolveCityAttractionHub } from './cityAttractionHubs.js';
import { resolveUniqueKoreaScenicPlaceSlugForContentId } from './placeScenicGateway.js';
import { isReloadSafePlaceSlug } from './uiPlaceReloadSafeSlug.js';
import { formatPlaceSlug } from '../../../shared/place/formatPlaceSlug.js';
import { canonicalPlaceSlug } from './resolveCanonicalPlace.js';

/** slug·name_en용 — 한글/CJK만 있으면 false (레소토·에스와티니 라벨 등) */
export function isUrlSafeEnglishLabel(value) {
  const s = String(value || '').trim();
  if (!s) return false;
  if (/[\uAC00-\uD7A3\u3040-\u30ff\u3400-\u9fff]/.test(s)) return false;
  return /[A-Za-z\u00C0-\u024F]/.test(s);
}

export const formatUrlName = (nameEn) => formatPlaceSlug(nameEn);

/** uiPlace URL용 영문 라벨 — name_en → country_en → (영문일 때만) name */
export function pickUrlSafeEnglishName(loc) {
  if (!loc || typeof loc !== 'object') return '';
  for (const key of ['name_en', 'country_en', 'name']) {
    const v = sanitizeTourContentIdEnglishFallback(loc[key]);
    if (isUrlSafeEnglishLabel(v)) return v;
  }
  return '';
}

export function isEphemeralSlug(slug) {
  if (!slug || typeof slug !== 'string') return true;
  const s = slug.trim();
  return (
    !s ||
    /^\d+$/.test(s) ||
    s.startsWith('search-') ||
    s.startsWith('loc-') ||
    s.startsWith('city-') ||
    s.startsWith('label-')
  );
}

/** 무니 플래너·퀵리플라이용 — TRAVEL_SPOTS에 있는 slug만 */
export function resolveCatalogPlaceSlug(slug) {
  const s = String(slug ?? '').trim().toLowerCase();
  if (!s || isEphemeralSlug(s)) return null;
  return TRAVEL_SPOTS.find((x) => String(x.slug).toLowerCase() === s)?.slug ?? null;
}

/** TourAPI contentId — 장소별 고유 /place/tour-{id} (공유·새로고침 SSOT) */
export function koreaTourContentPlaceParam(contentId) {
  const id = String(contentId ?? '').trim();
  if (!/^\d{1,32}$/.test(id)) return '';
  return `tour-${id}`;
}

const TOUR_CONTENT_ID_EN_FALLBACK_RE = /^Tour\s+\d{1,32}$/i;

/** slug→영문 추론·name_en — TourAPI contentId 자리표시(Tour 126444)는 영문명 아님 */
export function isTourContentIdEnglishFallback(value) {
  const text = String(value ?? '').trim();
  return Boolean(text && TOUR_CONTENT_ID_EN_FALLBACK_RE.test(text));
}

export function sanitizeTourContentIdEnglishFallback(value) {
  return isTourContentIdEnglishFallback(value) ? '' : String(value ?? '').trim();
}

function compactPlaceToken(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '');
}

function isDomesticPoiPin(loc) {
  if (!loc || typeof loc !== 'object') return false;
  const poiLike =
    loc.uiPlace === true ||
    loc.poiAttraction === true ||
    loc.badge === '명소' ||
    String(loc.kind || '').toLowerCase() === 'poi' ||
    String(loc.kind || '').toLowerCase() === 'attraction';
  if (!poiLike) return false;
  return isDomesticKoreaLocation(loc) || isDomesticKoreaLocationForTourApi(loc);
}

/** 한글 slug가 이 핀의 이름이고, 그 이름이 시·군 허브 자신이 아닐 때 */
function hangulSlugIsOwnPoiName(loc, slug) {
  const key = compactPlaceToken(slug);
  if (!key || !/[\uAC00-\uD7A3]/.test(String(slug || ''))) return false;
  const own = [loc?.name, loc?.name_ko].some((name) => compactPlaceToken(name) === key);
  if (!own) return false;
  const hub = resolveCityAttractionHub(key);
  if (hub && compactPlaceToken(hub.name) === key) return false;
  return true;
}

/**
 * 브라우저 `/place/:slug` 세그먼트가 `tour-{contentId}`일 때만 scenic placeSlug canonical.
 * 탐색·허브 핀의 getPlaceUrlParam( placeUrlSlug ) 은 변경하지 않는다.
 * @param {object | null | undefined} loc
 * @param {string | null | undefined} pathSlug — URL :slug 세그먼트
 */
export function resolvePlaceUrlParamForPath(loc, pathSlug) {
  const pathKey = String(pathSlug ?? '').trim().toLowerCase();
  const tourMatch = pathKey.match(/^tour-(\d{1,32})$/);
  if (!tourMatch) return getPlaceUrlParam(loc);

  const scenicCanonicalSlug = resolveUniqueKoreaScenicPlaceSlugForContentId(tourMatch[1]);
  if (scenicCanonicalSlug && !uiPlacePoiCollidesWithCatalogParam(loc, scenicCanonicalSlug)) {
    return scenicCanonicalSlug;
  }
  return pathKey || getPlaceUrlParam(loc);
}

/**
 * 미등록 uiPlace 라틴 slug(`chuncheon-si` 등)는 전체 로드 때 엣지·클라 모두 404다.
 * 좌표 런타임 URL로 바꿔 외부 링크 뒤로가기·새로고침이 핀을 복구하게 한다.
 */
function stabilizeUiPlaceUrlParam(loc, param) {
  const raw = String(param ?? '').trim();
  if (!raw || !loc || typeof loc !== 'object' || loc.uiPlace !== true) return raw;
  const source = String(loc.source ?? '').trim().toLowerCase();
  if (source === 'hub' || source === 'ssot' || source === 'tourapi') return raw;
  const lat = Number(loc.lat);
  const lng = Number(loc.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return raw;
  if (isReloadSafePlaceSlug(raw)) return raw;
  return `search-${lat}-${lng}`;
}

/**
 * `/place/...` 라우팅용. SSOT slug(canonical) 우선 — 숫자 id(700)·지오코딩 보조지명(ruul) URL 통일.
 */
function canonicalizeResolvedParam(loc, param) {
  const raw = String(param ?? '').trim();
  if (!raw || isEphemeralSlug(raw) || raw.startsWith('tour-')) return raw;
  const ctx = {
    country: loc?.country,
    country_en: loc?.country_en,
    lat: loc?.lat,
    lng: loc?.lng,
  };
  if (/[\uAC00-\uD7A3]/.test(raw)) {
    const fromHangul = canonicalPlaceSlug(raw, ctx);
    if (fromHangul && fromHangul !== raw.toLowerCase() && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(fromHangul)) {
      return fromHangul;
    }
    return raw;
  }
  const canon = canonicalPlaceSlug(loc && typeof loc === 'object' ? { ...loc, slug: raw } : raw, ctx);
  return canon || raw;
}

export function getPlaceUrlParam(loc) {
  const param = canonicalizeResolvedParam(loc, resolvePlaceUrlParam(loc));
  const merged = loc && typeof loc === 'object' ? mergeCanonicalTravelSpot(loc) : loc;
  return stabilizeUiPlaceUrlParam(merged, param);
}

function resolvePlaceUrlParam(loc) {
  if (!loc) return '';

  const merged = typeof loc === 'object' ? mergeCanonicalTravelSpot(loc) : loc;
  const source = String(merged.source ?? '').trim().toLowerCase();

  const tourContentParam = koreaTourContentPlaceParam(merged.contentId);
  if (tourContentParam && source === 'tourapi') {
    return tourContentParam;
  }

  const catalogSlug = resolveCatalogPlaceSlug(merged.slug || merged.canonical_slug);
  if (catalogSlug && source !== 'tourapi' && !uiPlacePoiCollidesWithCatalogParam(merged, catalogSlug)) {
    return catalogSlug;
  }

  const slug = merged.canonical_slug || merged.slug;
  if (slug && typeof slug === 'string' && !isEphemeralSlug(slug) && (source === 'hub' || source === 'ssot')) {
    return slug;
  }

  if (tourContentParam && source === 'tourapi') {
    return tourContentParam;
  }

  const lat = Number(merged.lat);
  const lng = Number(merged.lng);

  if (slug && typeof slug === 'string' && !isEphemeralSlug(slug)) {
    if (/[\uAC00-\uD7A3]/.test(slug)) {
      if (
        isDomesticPoiPin(merged) &&
        hangulSlugIsOwnPoiName(merged, slug) &&
        !uiPlacePoiCollidesWithCatalogParam(merged, slug)
      ) {
        return slug;
      }
      if (merged.uiPlace && Number.isFinite(lat) && Number.isFinite(lng)) {
        return `search-${lat}-${lng}`;
      }
    } else if (!uiPlacePoiCollidesWithCatalogParam(merged, slug)) {
      return slug;
    }
  }

  const id = merged.id != null ? String(merged.id) : '';
  if (/^\d+$/.test(id)) {
    const spot = TRAVEL_SPOTS.find((s) => String(s.id) === id);
    if (spot?.slug) return spot.slug;
    const fromName = formatUrlName(spot?.name_en || spot?.name);
    if (fromName) return fromName;
  }

  if (id.startsWith('search-') || id.startsWith('loc-') || id.startsWith('tour-')) {
    return id;
  }

  let nameSlug = formatUrlName(pickUrlSafeEnglishName(merged) || merged.name_en || merged.name);
  if (isDomesticKoreaLocation(merged) && (nameSlug === 'south-korea' || nameSlug === 'korea')) {
    nameSlug = '';
  }
  if (nameSlug && !uiPlacePoiCollidesWithCatalogParam(merged, nameSlug)) {
    return nameSlug;
  }

  if (merged.uiPlace && Number.isFinite(lat) && Number.isFinite(lng)) {
    return `search-${lat}-${lng}`;
  }

  return slug || id || merged.name || '';
}
