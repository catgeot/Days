/**
 * Tour query / English subtitle guard.
 * A village or airport city that shares a name with a famous city
 * (San Jose, Cambridge, Alexandria, …) must not be sent to GetYourGuide as
 * that bare name. Explicit places (Tinian, Romblon) and coord/country homes
 * decide the query, the subtitle, and an empty-or-parent fallback.
 * The activities.frame map then drops catalog queries whose live results
 * are off-topic fuzzy fills.
 */
import { resolveGygFrameGuard } from './gygActivitiesFrameGuard.js';
import { lookupNearbyEntry } from './gygNearbyFallback.js';

const PLACEHOLDER_COUNTRY = new Set([
  '',
  'explore',
  'global',
  'ocean',
  'searching',
  '바다',
  '대륙',
]);

/** Famous city the bare GYG query would hit, plus the other places that share the name. */
const HOMONYM_CITIES = [
  {
    id: 'san-jose',
    names: ['san jose'],
    homes: [
      { countries: ['united states', 'usa', 'us', '미국'], lat: 37.3382, lng: -121.8863, km: 80, query: null, tokens: ['san jose'] },
      { countries: ['costa rica', '코스타리카'], lat: 9.9281, lng: -84.0907, km: 40, query: 'San Jose Costa Rica', tokens: ['san jose costa rica', 'costa rica', '코스타리카'] },
    ],
  },
  {
    id: 'victoria',
    names: ['victoria'],
    homes: [
      { countries: ['canada', '캐나다'], lat: 48.4284, lng: -123.3656, km: 40, query: null, tokens: ['victoria'] },
      { countries: ['australia', '호주'], lat: -37.8136, lng: 144.9631, km: 280, query: null, tokens: ['victoria'] },
      { countries: ['seychelles', '세이셸', '세이쉘'], lat: -4.6191, lng: 55.4513, km: 30, query: 'Victoria Seychelles', tokens: ['victoria seychelles', 'seychelles', '세이셸'] },
    ],
  },
  {
    id: 'santa-cruz',
    names: ['santa cruz'],
    homes: [
      { countries: ['united states', 'usa', 'us', '미국'], lat: 36.9741, lng: -122.0308, km: 40, query: null, tokens: ['santa cruz'] },
      { countries: ['spain', '스페인'], lat: 28.4636, lng: -16.2518, km: 40, query: 'Santa Cruz de Tenerife', tokens: ['tenerife', 'santa cruz de tenerife', '테네리페'] },
      { countries: ['bolivia', '볼리비아'], lat: -17.8146, lng: -63.1561, km: 50, query: 'Santa Cruz Bolivia', tokens: ['santa cruz bolivia', 'bolivia', '볼리비아'] },
    ],
  },
  {
    id: 'paris',
    names: ['paris'],
    homes: [
      { countries: ['france', '프랑스'], lat: 48.8566, lng: 2.3522, km: 40, query: null, tokens: ['paris', '파리'] },
    ],
  },
  {
    id: 'cambridge',
    names: ['cambridge'],
    homes: [
      { countries: ['united kingdom', 'uk', 'england', '영국'], lat: 52.2053, lng: 0.1218, km: 40, query: null, tokens: ['cambridge'] },
      { countries: ['united states', 'usa', 'us', '미국'], lat: 42.3736, lng: -71.1097, km: 25, query: 'Boston Cambridge', tokens: ['boston cambridge', 'cambridge', 'massachusetts', '보스턴', 'boston', 'harvard'] },
    ],
  },
  {
    id: 'georgetown',
    names: ['georgetown'],
    homes: [
      { countries: ['guyana', '가이아나'], lat: 6.8013, lng: -58.1551, km: 30, query: null, tokens: ['georgetown'] },
      { countries: ['malaysia', '말레이시아'], lat: 5.4141, lng: 100.3292, km: 20, query: 'Georgetown Penang', tokens: ['georgetown penang', 'penang', '페낭'] },
      { countries: ['cayman islands', '케이맨 제도', '케이맨제도'], lat: 19.2866, lng: -81.3674, km: 20, query: 'Georgetown Cayman', tokens: ['georgetown cayman', 'cayman', '케이맨'] },
    ],
  },
  {
    id: 'kingston',
    names: ['kingston'],
    homes: [
      { countries: ['jamaica', '자메이카'], lat: 17.9714, lng: -76.7936, km: 40, query: null, tokens: ['kingston'] },
      { countries: ['australia', '호주'], lat: -42.976, lng: 147.308, km: 30, query: 'Kingston Tasmania', tokens: ['kingston tasmania', 'tasmania', 'hobart', '태즈메이니아', '호바트'] },
    ],
  },
  {
    id: 'portland',
    names: ['portland'],
    homes: [
      { countries: ['united states', 'usa', 'us', '미국'], lat: 45.5152, lng: -122.6784, km: 40, query: null, tokens: ['portland'] },
      { countries: ['united states', 'usa', 'us', '미국'], lat: 43.6591, lng: -70.2568, km: 30, query: 'Portland Maine', tokens: ['portland maine', 'maine'] },
    ],
  },
  {
    id: 'alexandria',
    names: ['alexandria'],
    homes: [
      { countries: ['egypt', '이집트'], lat: 31.2001, lng: 29.9187, km: 40, query: null, tokens: ['alexandria'] },
      {
        countries: ['united states', 'usa', 'us', '미국'],
        lat: 38.8048,
        lng: -77.0469,
        km: 25,
        query: 'Alexandria VA',
        tokens: ['alexandria', 'virginia', '버지니아', 'washington', 'national mall'],
        directFallback: true,
        fallback: { query: 'National Mall', labelKo: '워싱턴 DC', labelEn: 'Washington DC' },
      },
    ],
  },
  {
    id: 'cordoba',
    names: ['cordoba'],
    homes: [
      { countries: ['spain', '스페인'], lat: 37.8882, lng: -4.7794, km: 40, query: null, tokens: ['cordoba', 'córdoba'] },
      { countries: ['argentina', '아르헨티나'], lat: -31.4201, lng: -64.1888, km: 40, query: 'Cordoba Argentina', tokens: ['cordoba argentina', 'argentina', '아르헨티나'] },
    ],
  },
  {
    id: 'valencia',
    names: ['valencia'],
    homes: [
      { countries: ['spain', '스페인'], lat: 39.4699, lng: -0.3763, km: 40, query: null, tokens: ['valencia'] },
      { countries: ['venezuela', '베네수엘라'], lat: 10.1579, lng: -67.9972, km: 40, query: 'Valencia Venezuela', tokens: ['valencia venezuela', 'venezuela', '베네수엘라'] },
    ],
  },
  {
    id: 'santiago',
    names: ['santiago'],
    homes: [
      { countries: ['chile', '칠레'], lat: -33.4489, lng: -70.6693, km: 50, query: null, tokens: ['santiago'] },
      { countries: ['spain', '스페인'], lat: 42.8782, lng: -8.5448, km: 40, query: 'Santiago de Compostela', tokens: ['santiago de compostela', 'compostela', '콤포스텔라'] },
    ],
  },
  {
    id: 'richmond',
    names: ['richmond'],
    homes: [
      { countries: ['united states', 'usa', 'us', '미국'], lat: 37.5407, lng: -77.436, km: 40, query: null, tokens: ['richmond'] },
      { countries: ['united kingdom', 'uk', 'england', '영국'], lat: 51.4613, lng: -0.3037, km: 20, query: 'Richmond London', tokens: ['richmond london', 'richmond upon thames'] },
    ],
  },
];

const TINIAN = { lat: 15.0, lng: 145.63, km: 80 };
const ROMBLON = { lat: 12.58, lng: 122.27, km: 80 };

function norm(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .normalize('NFC')
    .replace(/[()（）]/g, ' ')
    .replace(/[^a-z0-9가-힣\s-]+/g, ' ')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function splitParen(value) {
  const raw = String(value ?? '').trim();
  const match = raw.match(/^(.+?)\s*\(([^)]+)\)\s*$/);
  if (!match) return { head: raw, inner: '' };
  return { head: match[1].trim(), inner: match[2].trim() };
}

function titleCase(value) {
  return String(value ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function coordsOf(location) {
  const lat = Number(location?.lat);
  const lng = Number(location?.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return { lat, lng };
}

function kmBetween(a, b) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

function countryKeys(location) {
  return [location?.country, location?.country_en, location?.country_code]
    .map(norm)
    .filter((key) => key && !PLACEHOLDER_COUNTRY.has(key));
}

function identityKeys(location) {
  return [
    location?.slug,
    location?.place_id,
    location?.placeId,
    location?.canonical_slug,
    location?.name,
    location?.name_ko,
    location?.name_en,
    location?.curation_data?.locationEn,
  ]
    .map(norm)
    .filter((key) => key.length >= 2);
}

function homonymByName(value) {
  const head = norm(splitParen(value).head);
  if (!head) return null;
  return HOMONYM_CITIES.find((city) => city.names.includes(head)) || null;
}

function matchingHome(city, location) {
  const coords = coordsOf(location);
  if (coords) {
    let best = null;
    for (const home of city.homes) {
      const distance = kmBetween(coords, home);
      if (distance <= home.km && (!best || distance < best.distance)) {
        best = { home, distance };
      }
    }
    if (best) return best.home;
  }
  const keys = countryKeys(location);
  if (!keys.length) return null;
  const byCountry = city.homes.filter((home) =>
    home.countries.some((country) => keys.includes(norm(country))),
  );
  if (byCountry.length === 1) return byCountry[0];
  if (byCountry.length > 1 && !coords) {
    const defaults = byCountry.filter((home) => !home.query);
    if (defaults.length === 1) return defaults[0];
  }
  return null;
}

function hasMismatchEvidence(location) {
  if (coordsOf(location)) return true;
  return countryKeys(location).length > 0;
}

function matchesTinian(location) {
  const keys = identityKeys(location);
  if (keys.some((key) => key === 'tinian' || key === '티니안' || key === 'san jose tinian')) {
    return true;
  }
  const english = location?.name_en || location?.curation_data?.locationEn || '';
  const parsed = splitParen(english);
  const head = norm(parsed.head);
  const inner = norm(parsed.inner);
  const coords = coordsOf(location);
  const nearIsland = Boolean(coords && kmBetween(coords, TINIAN) <= TINIAN.km);
  const nmi = countryKeys(location).some((key) =>
    key === 'northern mariana islands' || key === '북마리아나 제도' || key === 'mp' || key === 'us mp',
  );
  if (head === 'san jose' && (inner === 'tinian' || nearIsland || nmi)) return true;
  return false;
}

function matchesRomblon(location) {
  const keys = identityKeys(location);
  const english = location?.name_en || location?.curation_data?.locationEn || '';
  const head = norm(splitParen(english).head);
  const name = norm(location?.name || location?.name_ko || '');
  const named =
    keys.some((key) => key === 'romblon' || key === '롬블론') ||
    head === 'romblon' ||
    name === 'romblon' ||
    name === '롬블론';
  if (!named) return false;
  // Village pin: reverse-geocoded San Jose, including saved cards that have no coords.
  if (head === 'san jose') return true;
  const coords = coordsOf(location);
  return Boolean(coords && kmBetween(coords, ROMBLON) <= ROMBLON.km);
}

function planFromHome(home) {
  if (home?.directFallback && home.fallback?.query) {
    return {
      displayEn: null,
      replaceDisplay: false,
      query: home.query || home.fallback.query,
      matchTokens: home.tokens || [norm(home.fallback.query)],
      fallback: home.fallback,
      blockBare: false,
      directFallback: true,
      liveEmpty: false,
    };
  }
  if (!home?.query) return null;
  return {
    displayEn: null,
    replaceDisplay: false,
    query: home.query,
    matchTokens: home.tokens || [norm(home.query)],
    fallback: null,
    blockBare: false,
    directFallback: false,
    liveEmpty: false,
  };
}

/**
 * @param {object | null | undefined} location
 * @returns {{
 *   displayEn: string | null,
 *   replaceDisplay: boolean,
 *   query: string | null,
 *   matchTokens: string[],
 *   fallback: { query: string, labelKo: string, labelEn: string } | null,
 *   blockBare: boolean,
 *   directFallback: boolean,
 *   liveEmpty: boolean,
 * } | null}
 */
export function resolveTourPlaceQuery(location) {
  if (!location || typeof location !== 'object') return null;

  if (matchesTinian(location)) {
    // Widget q=Tinian, q=Saipan, and q=Northern Mariana Islands all return
    // unrelated places (Tiananmen, Fansipan, Seychelles). No parent iframe.
    return {
      displayEn: 'Tinian',
      replaceDisplay: true,
      query: 'Tinian',
      matchTokens: ['tinian', '티니안'],
      fallback: null,
      blockBare: false,
      directFallback: false,
      liveEmpty: true,
    };
  }

  if (matchesRomblon(location)) {
    return {
      displayEn: 'Romblon',
      replaceDisplay: true,
      query: 'Romblon',
      matchTokens: ['romblon', '롬블론'],
      fallback: {
        query: 'Philippines',
        labelKo: '필리핀',
        labelEn: 'Philippines',
      },
      blockBare: false,
      directFallback: true,
      liveEmpty: false,
    };
  }

  const english = String(location?.name_en || location?.curation_data?.locationEn || location?.name || '').trim();
  const city = homonymByName(english);
  if (!city) return null;

  const home = matchingHome(city, location);
  if (home) return planFromHome(home);

  if (!hasMismatchEvidence(location) && !splitParen(english).inner) return null;

  const inner = splitParen(english).inner;
  if (inner && !homonymByName(inner)) {
    const label = titleCase(inner);
    return {
      displayEn: label,
      replaceDisplay: true,
      query: label,
      matchTokens: [norm(inner)],
      fallback: null,
      blockBare: false,
      directFallback: false,
      liveEmpty: false,
    };
  }

  return {
    displayEn: null,
    replaceDisplay: false,
    query: null,
    matchTokens: [],
    fallback: null,
    blockBare: true,
    directFallback: false,
    liveEmpty: false,
  };
}

function productBlob(product) {
  if (typeof product === 'string') return product;
  if (!product || typeof product !== 'object') return '';
  return [
    product.title,
    product.name,
    product.itemName,
    product.location,
    product.city,
    product.country,
    product.country_en,
  ]
    .filter(Boolean)
    .join(' ');
}

function textHits(blob, tokens) {
  const hay = norm(blob);
  if (!hay) return false;
  return (tokens || []).some((token) => {
    const needle = norm(token);
    return needle.length >= 3 && hay.includes(needle);
  });
}

/**
 * Keep products that name this place. Unrelated homonym hits are dropped.
 * When nothing matches and the place has a parent region, switch the query
 * instead of rendering the wrong city's list.
 * @param {object | null | undefined} location
 * @param {Array<string | object> | null | undefined} products
 * @param {string | null | undefined} [passedQuery]
 */
function liveListing(plan, displayEn) {
  if (plan?.liveEmpty) {
    return { status: 'empty', query: null, products: [], label: null, displayEn };
  }
  if (plan?.directFallback && plan.fallback?.query) {
    return {
      status: 'fallback',
      query: plan.fallback.query,
      products: null,
      label: plan.fallback,
      displayEn,
    };
  }
  return null;
}

function nearbyListing(location, query, displayEn, nearbyMap) {
  const entry = lookupNearbyEntry(location, query, nearbyMap);
  const candidates = (entry?.candidates || []).filter((row) => row?.q);
  if (!candidates.length) return null;
  const first = candidates[0];
  return {
    status: 'nearby',
    query: first.q,
    products: null,
    label: { labelKo: first.name || first.q, labelEn: first.nameEn || first.q },
    candidates: candidates.map((row) => ({
      query: row.q,
      labelKo: row.name || row.q,
      labelEn: row.nameEn || row.q,
      km: row.km,
      reason: row.reason,
    })),
    displayEn,
  };
}

/** Live iframe: homonym plan, then the activities.frame allow/fallback map. */
export function selectTourListing(location, products, passedQuery, frameMap, nearbyMap) {
  const plan = resolveTourPlaceQuery(location);
  const passed = String(passedQuery || '').trim() || null;
  const plannedQuery = String(plan?.query || '').trim() || null;
  const query = passed || plannedQuery;
  const displayEn = plan?.replaceDisplay ? plan.displayEn : null;

  if (!Array.isArray(products)) {
    if (plan?.liveEmpty) {
      const nearby = nearbyListing(location, plannedQuery || query, displayEn, nearbyMap);
      if (nearby) return nearby;
      return { status: 'empty', query: null, products: [], label: null, displayEn };
    }
    const live = liveListing(plan, displayEn);
    if (live) return live;
    if (plan?.blockBare || !query) {
      if (!plan?.blockBare) {
        const nearby = nearbyListing(
          location,
          plannedQuery || location?.name_en || location?.name,
          displayEn,
          nearbyMap,
        );
        if (nearby) return nearby;
      }
      return { status: 'empty', query: null, products: [], label: null, displayEn };
    }
    const framed = resolveGygFrameGuard(location, query, frameMap);
    if (framed?.kind === 'empty') {
      const nearby = nearbyListing(location, query, displayEn, nearbyMap);
      if (nearby) return nearby;
      return { status: 'empty', query: null, products: [], label: null, displayEn };
    }
    if (framed?.kind === 'fallback') {
      return {
        status: 'fallback',
        query: framed.query,
        products: null,
        label: { labelKo: framed.labelKo, labelEn: framed.labelEn },
        displayEn,
      };
    }
    if (framed?.kind === 'primary' && framed.query) {
      return { status: 'primary', query: framed.query, products: null, label: null, displayEn };
    }
    return { status: 'primary', query, products: null, label: null, displayEn };
  }

  if (plan?.blockBare) {
    return { status: 'empty', query: null, products: [], label: null, displayEn };
  }

  const tokens = plan?.matchTokens?.length
    ? plan.matchTokens
    : [query, location?.name, location?.name_en, location?.country_en].filter(Boolean);
  const matched = products.filter((product) => textHits(productBlob(product), tokens));
  if (matched.length) {
    const kept = plan?.query && (plan.liveEmpty || plan.directFallback || plan.replaceDisplay)
      ? plan.query
      : query;
    return { status: 'primary', query: kept, products: matched, label: null, displayEn };
  }

  if (plan?.directFallback && plan.fallback?.query) {
    return {
      status: 'fallback',
      query: plan.fallback.query,
      products: [],
      label: plan.fallback,
      displayEn,
    };
  }

  return { status: 'empty', query: null, products: [], label: null, displayEn };
}

export function homonymAuditRow(location) {
  const raw = String(location?.name_en || '').trim();
  const head = norm(splitParen(raw).head);
  const city = HOMONYM_CITIES.find((row) => row.names.includes(head));
  const plan = resolveTourPlaceQuery(location);
  const query = plan?.liveEmpty
    ? ''
    : plan?.directFallback
      ? (plan.fallback?.query || '')
      : plan?.blockBare
        ? ''
        : plan?.query || raw;
  let risk = 'none';
  if (city) {
    const home = matchingHome(city, location);
    const bare = norm(query) === head;
    if (plan?.liveEmpty || plan?.directFallback || plan?.blockBare) risk = 'fixed';
    else if (plan?.query && norm(plan.query) !== head) risk = 'fixed';
    else if (!home && bare) risk = 'high';
    else if (home?.query && bare) risk = 'high';
    else risk = 'ok';
  }
  return {
    id: String(location?.slug || location?.placeId || location?.id || ''),
    name: String(location?.name || ''),
    raw,
    query,
    risk,
    fixed: risk === 'fixed',
  };
}
