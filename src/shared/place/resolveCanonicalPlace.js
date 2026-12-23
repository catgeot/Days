import { formatPlaceSlug } from './formatPlaceSlug.js';
import { CANONICAL_PLACE_LATIN_REDIRECTS } from './canonicalPlaceLatinRedirects.generated.js';

const HANGUL_RE = /[\uAC00-\uD7A3]/;
const LATIN_SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const KR_COUNTRY_RE =
  /^(한국|대한민국|korea|south\s*korea|republic of korea|kr)$/i;
const KP_COUNTRY_RE =
  /^(북한|조선|north\s*korea|dprk|kp|democratic people's republic of korea)$/i;

/** South Korea bbox — NK Kangwon sits north of this. */
const KR_LAT_MIN = 33.0;
const KR_LAT_MAX = 38.72;
const KR_LNG_MIN = 124.5;
const KR_LNG_MAX = 132.0;

const NK_KANGWON_LAT = 39.17;
const NK_KANGWON_LNG = 127.43;
const NK_KANGWON_MAX_KM = 80;

const GANGWON_PIN = {
  slug: 'gangwon',
  name: '강원',
  name_en: 'Gangwon',
  name_ko: '강원',
  country: '대한민국',
  country_en: 'South Korea',
  lat: 37.8228,
  lng: 128.1555,
};

const JEJU_NAMES = {
  slug: 'jeju',
  name: '제주',
  name_en: 'Jeju',
  name_ko: '제주',
};

const SEOGWIPO_NAMES = {
  slug: 'seogwipo',
  name: '서귀포',
  name_en: 'Seogwipo',
  name_ko: '서귀포',
};

const GANGWON_ALIAS_KEYS = new Set([
  'gangwon',
  'gangwondo',
  'gangwon-do',
  'gangwon-special-self-governing-province',
  '강원',
  '강원도',
  '강원특별자치도',
]);

const JEJU_ALIAS_KEYS = new Set([
  'jeju',
  'jejusi',
  'jeju-si',
  'jeju-do',
  'jejudo',
  '제주',
  '제주도',
  '제주시',
  '제주특별자치도',
]);

const SEOGWIPO_ALIAS_KEYS = new Set([
  'seogwipo',
  'seogwiposi',
  'seogwipo-si',
  '서귀포',
  '서귀포시',
]);

const JUNGGU_PIN = {
  slug: 'junggu',
  name: '중구',
  name_en: 'Jung-gu',
  name_ko: '중구',
};

const JUNGGU_ALIAS_KEYS = new Set([
  'seoul-jung-gu',
  'seouljunggu',
]);

const LATIN_ADMIN_SUFFIXES = [
  '-special-self-governing-province',
  '-si',
  '-gun',
  '-gu',
  '-do',
];

const HANGUL_ADMIN_SUFFIX_RE = /(특별자치도|특별자치시|광역시|특별시|시|군|구|도)$/u;

function compactKey(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, '');
}

function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function isNorthKoreaCountry(country, countryEn) {
  return KP_COUNTRY_RE.test(String(country || '').trim()) ||
    KP_COUNTRY_RE.test(String(countryEn || '').trim());
}

export function isSouthKoreaCountry(country, countryEn) {
  return KR_COUNTRY_RE.test(String(country || '').trim()) ||
    KR_COUNTRY_RE.test(String(countryEn || '').trim());
}

export function isSouthKoreaCoord(lat, lng) {
  const la = Number(lat);
  const ln = Number(lng);
  if (!Number.isFinite(la) || !Number.isFinite(ln)) return false;
  return la >= KR_LAT_MIN && la <= KR_LAT_MAX && ln >= KR_LNG_MIN && ln <= KR_LNG_MAX;
}

export function isNorthKoreaKangwonCoord(lat, lng) {
  const la = Number(lat);
  const ln = Number(lng);
  if (!Number.isFinite(la) || !Number.isFinite(ln)) return false;
  return haversineKm(la, ln, NK_KANGWON_LAT, NK_KANGWON_LNG) <= NK_KANGWON_MAX_KM;
}

/**
 * C-group guard: never fold NK / foreign homonyms into South Korea canons.
 * Missing country+coords still allows URL alias redirects (gangwon-do → gangwon).
 */
export function canApplyKoreaCanonicalAlias(ctx = {}) {
  if (isNorthKoreaCountry(ctx.country, ctx.country_en)) return false;
  if (isNorthKoreaKangwonCoord(ctx.lat, ctx.lng)) return false;
  const hasCountry = Boolean(String(ctx.country || ctx.country_en || '').trim());
  if (hasCountry && !isSouthKoreaCountry(ctx.country, ctx.country_en)) return false;
  const hasCoord = Number.isFinite(Number(ctx.lat)) && Number.isFinite(Number(ctx.lng));
  if (hasCoord && !isSouthKoreaCoord(ctx.lat, ctx.lng)) return false;
  return true;
}

function aliasKey(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  if (HANGUL_RE.test(raw)) return compactKey(raw);
  return formatPlaceSlug(raw) || compactKey(raw);
}

export function stripLatinAdminSuffix(slug) {
  const s = String(slug || '').trim().toLowerCase();
  if (!s) return '';
  for (const suffix of LATIN_ADMIN_SUFFIXES) {
    if (s.endsWith(suffix) && s.length > suffix.length + 1) {
      return s.slice(0, -suffix.length);
    }
  }
  return s;
}

export function latinLegacyCanonicalSlug(slug) {
  const key = String(slug || '').trim().toLowerCase();
  if (!key) return '';
  return String(CANONICAL_PLACE_LATIN_REDIRECTS[key] || '').trim().toLowerCase();
}

function stripHangulAdminSuffix(name) {
  const raw = String(name || '').trim().normalize('NFC');
  if (!raw || !HANGUL_RE.test(raw)) return raw;
  const stripped = raw.replace(HANGUL_ADMIN_SUFFIX_RE, '');
  return stripped.length >= 2 ? stripped : raw;
}

function representativeFromKey(key) {
  if (!key) return null;
  if (GANGWON_ALIAS_KEYS.has(key) || GANGWON_ALIAS_KEYS.has(compactKey(key))) {
    return { ...GANGWON_PIN };
  }
  if (JEJU_ALIAS_KEYS.has(key) || JEJU_ALIAS_KEYS.has(compactKey(key))) {
    return { ...JEJU_NAMES };
  }
  if (SEOGWIPO_ALIAS_KEYS.has(key) || SEOGWIPO_ALIAS_KEYS.has(compactKey(key))) {
    return { ...SEOGWIPO_NAMES };
  }
  if (JUNGGU_ALIAS_KEYS.has(key) || JUNGGU_ALIAS_KEYS.has(compactKey(key))) {
    return { ...JUNGGU_PIN };
  }
  return null;
}

function collectInputKeys(input) {
  if (input == null) return [];
  if (typeof input === 'string' || typeof input === 'number') {
    return [String(input)];
  }
  if (typeof input !== 'object') return [];
  return [
    input.slug,
    input.canonical_slug,
    input.place_id,
    input.placeId,
    input.name_en,
    input.name_ko,
    input.name,
    input.display_name,
  ].filter((v) => String(v ?? '').trim());
}

function readContext(input, extra = {}) {
  const obj = input && typeof input === 'object' ? input : {};
  return {
    country: extra.country ?? obj.country,
    country_en: extra.country_en ?? obj.country_en,
    lat: extra.lat ?? obj.lat,
    lng: extra.lng ?? obj.lng,
  };
}

function latinNameFromInput(input) {
  if (!input || typeof input !== 'object') {
    const raw = String(input ?? '').trim();
    return raw && !HANGUL_RE.test(raw) ? raw : '';
  }
  for (const key of ['name_en', 'name_preferred', 'name']) {
    const raw = String(input[key] || '').trim();
    if (raw && !HANGUL_RE.test(raw) && /[A-Za-z\u00C0-\u024F]/.test(raw)) {
      return raw.split(',')[0].trim();
    }
  }
  return '';
}

function hangulNameFromInput(input) {
  if (!input || typeof input !== 'object') {
    const raw = String(input ?? '').trim();
    return HANGUL_RE.test(raw) ? raw : '';
  }
  for (const key of ['name_ko', 'name', 'display_name']) {
    const raw = String(input[key] || '').trim();
    if (HANGUL_RE.test(raw)) return raw;
  }
  return '';
}

/**
 * Rule-only canonical slug + display names. Safe for Edge (no catalog JSON).
 * @param {string | object | null | undefined} input
 * @param {{ country?: string, country_en?: string, lat?: number, lng?: number }} [extra]
 */
export function resolveCanonicalPlace(input, extra = {}) {
  const ctx = readContext(input, extra);
  const keys = collectInputKeys(input);
  const koreaOk = canApplyKoreaCanonicalAlias(ctx);

  if (koreaOk) {
    for (const key of keys) {
      const hit = representativeFromKey(aliasKey(key)) || representativeFromKey(compactKey(key));
      if (hit) {
        return {
          ...hit,
          redirected: keys.some((k) => aliasKey(k) !== hit.slug && compactKey(k) !== hit.slug),
          source: 'representative',
        };
      }
    }
  }

  const latin = latinNameFromInput(input);
  let slug = '';
  if (typeof input === 'string' || typeof input === 'number') {
    const raw = String(input).trim();
    slug = HANGUL_RE.test(raw) ? '' : formatPlaceSlug(raw) || raw.toLowerCase();
  } else if (input && typeof input === 'object') {
    const existing = String(input.canonical_slug || input.slug || '').trim();
    if (existing && !HANGUL_RE.test(existing) && LATIN_SLUG_RE.test(existing.toLowerCase())) {
      slug = existing.toLowerCase();
    }
    if (!slug) slug = formatPlaceSlug(latin);
  }

  if (slug) {
    const latinLegacy = latinLegacyCanonicalSlug(slug);
    if (latinLegacy) slug = latinLegacy;
  }

  if (koreaOk && slug) {
    const representative = representativeFromKey(slug);
    if (representative) {
      return {
        ...representative,
        redirected: true,
        source: 'representative',
      };
    }
    const stripped = stripLatinAdminSuffix(slug);
    if (stripped && stripped !== slug) {
      const strippedRepresentative = representativeFromKey(stripped);
      if (strippedRepresentative) {
        return {
          ...strippedRepresentative,
          redirected: true,
          source: 'representative',
        };
      }
    }
  }

  const hangul = hangulNameFromInput(input);
  const hangulCore = koreaOk ? stripHangulAdminSuffix(hangul) : hangul;
  if (koreaOk && hangulCore) {
    const representative = representativeFromKey(compactKey(hangulCore));
    if (representative) {
      return {
        ...representative,
        redirected: true,
        source: 'representative',
      };
    }
  }

  const nameEn = latin || (typeof input === 'object' ? String(input?.name_en || '').trim() : '');
  const nameKo = hangulCore || hangul;
  return {
    slug,
    name: nameKo || nameEn || slug,
    name_en: nameEn,
    name_ko: nameKo,
    redirected: Boolean(
      slug &&
        keys.some((k) => {
          const formatted = formatPlaceSlug(k);
          return formatted && formatted !== slug;
        }),
    ),
    source: 'rule',
  };
}

export function canonicalPlaceSlug(input, extra = {}) {
  return String(resolveCanonicalPlace(input, extra).slug || '').trim().toLowerCase();
}

export function isLatinCanonicalPlaceSlug(slug) {
  const s = String(slug ?? '').trim().toLowerCase();
  return Boolean(s) && LATIN_SLUG_RE.test(s);
}

export function gangwonCanonicalPin() {
  return { ...GANGWON_PIN, uiPlace: true, source: 'canonical-region', type: 'temp-base' };
}

export { formatPlaceSlug };
