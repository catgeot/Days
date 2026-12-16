/**
 * 나라 칩 포커스 — Countries v1 육지 fill + Streets `admin` 분쟁 점선.
 * (satellite-streets · deep/neon). bbox·폴리곤 외곽선 미사용.
 * fill 유지 · 톤 다운은 fit 도착 줌 대비 상대(소국 고줌 fit도 도착 시 peak).
 * 해양 EEZ는 Mapbox에 없음.
 * ISO 3166-2(예: GB-SCT)는 Countries에 없어 로컬 GeoJSON fill·선 사용.
 */

// geoBoundaries GBR ADM1 · UK 구성국 (CC BY 4.0) · 글로브용 간소화
import ukSubdivisionGeoJSONByIso3166_2 from '../data/globeSubdivisionUk.json';
import {
  DEFAULT_SETTLE_ZOOM,
  DISPUTED_PEAK_OPACITY,
  FILL_PEAK_OPACITY,
  HALO_PEAK_OPACITY,
  LINE_PEAK_OPACITY,
  opacityExprFromSettle,
} from './globeRegionHighlightOpacity.js';
import { isGlobeMapStyleReady } from './globeMapStyleGuard.js';
import { raiseLayersToTopIfNeeded } from './globeMapLayerOrder.js';
import { FLIGHT_CINEMA_ARC_LAYER_IDS } from './globeFlightCinemaEngine.js';
import { countryFocusNeedsSelectionPin, shouldResolveCountryFocusFlyCamera } from './globeFaceRegions.js';

export const REGION_HIGHLIGHT_COUNTRIES_SOURCE_ID = 'gateo-region-highlight-countries';
export const REGION_HIGHLIGHT_FILL_ID = 'gateo-region-highlight-fill';
export const REGION_HIGHLIGHT_LINE_ID = 'gateo-region-highlight-line';
export const REGION_HIGHLIGHT_HALO_ID = 'gateo-region-highlight-halo';
export const REGION_HIGHLIGHT_DISPUTED_ID = 'gateo-region-highlight-disputed';
export const REGION_HIGHLIGHT_PIN_SOURCE_ID = 'gateo-region-highlight-pin';
export const REGION_HIGHLIGHT_PIN_ID = 'gateo-region-highlight-pin-circle';

export const REGION_HIGHLIGHT_SUBDIVISION_SOURCE_ID = 'gateo-region-highlight-subdivision';
export const REGION_HIGHLIGHT_SUBDIVISION_FILL_ID = 'gateo-region-highlight-subdivision-fill';
export const REGION_HIGHLIGHT_SUBDIVISION_LINE_ID = 'gateo-region-highlight-subdivision-line';
export const REGION_HIGHLIGHT_SUBDIVISION_HALO_ID = 'gateo-region-highlight-subdivision-halo';

/** @type {Record<string, { type: string, features: unknown[] }>} */
const SUBDIVISION_GEOJSON_BY_ISO3166_2 = ukSubdivisionGeoJSONByIso3166_2;

/** @deprecated outline → fill 전환 · 구 세션 잔여 제거용 */
export const REGION_HIGHLIGHT_OUTLINE_HALO_ID = 'gateo-region-highlight-outline-halo';
export const REGION_HIGHLIGHT_OUTLINE_LINE_ID = 'gateo-region-highlight-outline-line';

/** @deprecated bbox 폴백 제거 — 구 세션 잔여 정리용 */
export const REGION_HIGHLIGHT_FALLBACK_SOURCE_ID = 'gateo-region-highlight-fallback';
export const REGION_HIGHLIGHT_FALLBACK_LINE_ID = 'gateo-region-highlight-fallback-line';
export const REGION_HIGHLIGHT_FALLBACK_HALO_ID = 'gateo-region-highlight-fallback-halo';

export const REGION_HIGHLIGHT_SEA_SOURCE_ID = 'gateo-sea-basin-highlight';
export const REGION_HIGHLIGHT_SEA_LABEL_SOURCE_ID = 'gateo-sea-basin-label';
export const REGION_HIGHLIGHT_SEA_FILL_ID = 'gateo-sea-basin-highlight-fill';
export const REGION_HIGHLIGHT_SEA_LINE_ID = 'gateo-sea-basin-highlight-line';
export const REGION_HIGHLIGHT_SEA_HALO_ID = 'gateo-sea-basin-highlight-halo';
export const REGION_HIGHLIGHT_SEA_LABEL_ID = 'gateo-sea-basin-highlight-label';

export const REGION_HIGHLIGHT_LAYER_IDS = [
  REGION_HIGHLIGHT_FILL_ID,
  REGION_HIGHLIGHT_HALO_ID,
  REGION_HIGHLIGHT_LINE_ID,
  REGION_HIGHLIGHT_DISPUTED_ID,
  REGION_HIGHLIGHT_PIN_ID,
  REGION_HIGHLIGHT_SUBDIVISION_FILL_ID,
  REGION_HIGHLIGHT_SUBDIVISION_HALO_ID,
  REGION_HIGHLIGHT_SUBDIVISION_LINE_ID,
  REGION_HIGHLIGHT_SEA_FILL_ID,
  REGION_HIGHLIGHT_SEA_HALO_ID,
  REGION_HIGHLIGHT_SEA_LINE_ID,
  REGION_HIGHLIGHT_SEA_LABEL_ID,
];

const SEA_BASIN_HIGHLIGHT_LAYER_IDS = [
  REGION_HIGHLIGHT_SEA_FILL_ID,
  REGION_HIGHLIGHT_SEA_HALO_ID,
  REGION_HIGHLIGHT_SEA_LINE_ID,
  REGION_HIGHLIGHT_SEA_LABEL_ID,
];

const COUNTRY_HIGHLIGHT_LAYER_IDS = [
  REGION_HIGHLIGHT_FILL_ID,
  REGION_HIGHLIGHT_HALO_ID,
  REGION_HIGHLIGHT_LINE_ID,
  REGION_HIGHLIGHT_DISPUTED_ID,
];

const SUBDIVISION_HIGHLIGHT_LAYER_IDS = [
  REGION_HIGHLIGHT_SUBDIVISION_FILL_ID,
  REGION_HIGHLIGHT_SUBDIVISION_HALO_ID,
  REGION_HIGHLIGHT_SUBDIVISION_LINE_ID,
];

const LEGACY_LAYER_IDS = [
  REGION_HIGHLIGHT_OUTLINE_HALO_ID,
  REGION_HIGHLIGHT_OUTLINE_LINE_ID,
  REGION_HIGHLIGHT_FALLBACK_HALO_ID,
  REGION_HIGHLIGHT_FALLBACK_LINE_ID,
];

/**
 * fill = 딥 보라 · 국경선 = 최초 앰버(육지 admin 라인).
 * 선은 섬 윤곽 전부가 아니라 Streets admin0(육지 접경)만.
 */
const HIGHLIGHT_FILL = '#7c3aed';
const HIGHLIGHT_LINE = '#fbbf24';
const HIGHLIGHT_HALO = 'rgba(251, 191, 36, 0.5)';

/** 나라 포커스 — Map minZoom(1)과 맞춤. 1.8이면 RU 등 저줌 fit에서 fill 미렌더 */
const HIGHLIGHT_MIN_ZOOM = 1;
const HIGHLIGHT_MAX_ZOOM = 22;

export { countryFocusNeedsSelectionPin } from './globeFaceRegions.js';

function selectionPinPoint(region) {
  const lng = Number(region?.lng);
  const lat = Number(region?.lat);
  if (Number.isFinite(lng) && Number.isFinite(lat)) return { lng, lat };
  const bbox = region?.bbox;
  if (!Array.isArray(bbox) || bbox.length !== 4) return null;
  const [west, south, east, north] = bbox.map(Number);
  if (![west, south, east, north].every((n) => Number.isFinite(n))) return null;
  return { lng: (west + east) / 2, lat: (south + north) / 2 };
}

function ensureSelectionPinLayer(map) {
  if (!map.getSource(REGION_HIGHLIGHT_PIN_SOURCE_ID)) {
    try {
      map.addSource(REGION_HIGHLIGHT_PIN_SOURCE_ID, {
        type: 'geojson',
        data: pointToFeatureCollection(NaN, NaN),
      });
    } catch {
      return false;
    }
  }
  if (!map.getLayer(REGION_HIGHLIGHT_PIN_ID)) {
    try {
      map.addLayer({
        id: REGION_HIGHLIGHT_PIN_ID,
        type: 'circle',
        source: REGION_HIGHLIGHT_PIN_SOURCE_ID,
        layout: { visibility: 'none' },
        paint: {
          'circle-radius': 12,
          'circle-color': HIGHLIGHT_FILL,
          'circle-opacity': 0.92,
          'circle-stroke-width': 4,
          'circle-stroke-color': '#ddd6fe',
          'circle-stroke-opacity': 1,
        },
      });
    } catch {
      return false;
    }
  }
  return Boolean(map.getLayer(REGION_HIGHLIGHT_PIN_ID));
}

function syncSelectionPin(map, region) {
  if (!ensureSelectionPinLayer(map)) return;
  const width = map.getCanvas?.()?.clientWidth || map.getContainer?.()?.clientWidth || 0;
  const show = shouldResolveCountryFocusFlyCamera(width) && countryFocusNeedsSelectionPin(region);
  const point = show ? selectionPinPoint(region) : null;
  const source = map.getSource(REGION_HIGHLIGHT_PIN_SOURCE_ID);
  try {
    source?.setData(point
      ? pointToFeatureCollection(point.lng, point.lat, region?.labelKo || region?.iso || '')
      : pointToFeatureCollection(NaN, NaN));
  } catch {
    // ignore
  }
  setVisibility(map, REGION_HIGHLIGHT_PIN_ID, point ? 'visible' : 'none');
}

export function isRegionHighlightLayer(layerId = '') {
  const id = String(layerId);
  return id.startsWith('gateo-region-highlight') || id.startsWith('gateo-sea-basin-highlight');
}

function setVisibility(map, layerId, visibility) {
  if (!map?.getLayer?.(layerId)) return false;
  try {
    map.setLayoutProperty(layerId, 'visibility', visibility);
    return true;
  } catch {
    return false;
  }
}

function setLayerFilter(map, layerId, filter) {
  if (!map?.getLayer?.(layerId)) return false;
  try {
    map.setFilter(layerId, filter);
    return true;
  } catch {
    return false;
  }
}

function findCompositeSourceId(map) {
  try {
    const sources = map.getStyle()?.sources || {};
    if (sources.composite?.type === 'vector') return 'composite';
  } catch {
    // ignore
  }
  return null;
}

/** 선택 ISO — 단독 코드 또는 `KP-KR` 형태 공유 국경 */
function isoMatchExpr(iso) {
  const up = String(iso || '').toUpperCase();
  const low = up.toLowerCase();
  return [
    'any',
    ['==', ['get', 'iso_3166_1'], up],
    ['==', ['get', 'iso_3166_1'], low],
    ['in', up, ['to-string', ['coalesce', ['get', 'iso_3166_1'], '']]],
    ['in', low, ['to-string', ['coalesce', ['get', 'iso_3166_1'], '']]],
  ];
}

function worldviewFilter() {
  return [
    'any',
    ['!', ['has', 'worldview']],
    ['==', ['get', 'worldview'], 'all'],
    ['in', 'US', ['to-string', ['get', 'worldview']]],
    ['in', 'us', ['to-string', ['get', 'worldview']]],
  ];
}

function admin0IsoFilter(iso, { disputed = null } = {}) {
  const parts = [
    ['==', ['to-number', ['get', 'admin_level']], 0],
    isoMatchExpr(iso),
    worldviewFilter(),
  ];
  if (disputed === true) {
    parts.push(['==', ['to-string', ['get', 'disputed']], 'true']);
  } else if (disputed === false) {
    parts.push(['!=', ['to-string', ['get', 'disputed']], 'true']);
  }
  return ['all', ...parts];
}

/** Mapbox Countries v1 — 육지 폴리곤 (worldview + ISO) */
function countryFillFilter(iso) {
  const up = String(iso || '').toUpperCase();
  return [
    'all',
    ['==', ['get', 'disputed'], 'false'],
    worldviewFilter(),
    [
      'any',
      ['==', ['get', 'iso_3166_1'], up],
      ['==', ['get', 'iso_3166_1'], up.toLowerCase()],
    ],
  ];
}

function flightCinemaArcsVisible(map) {
  return FLIGHT_CINEMA_ARC_LAYER_IDS.some((layerId) => {
    try {
      return map.getLayoutProperty(layerId, 'visibility') === 'visible';
    } catch {
      return false;
    }
  });
}

function raiseHighlightLayers(map) {
  const ids = flightCinemaArcsVisible(map)
    ? [...REGION_HIGHLIGHT_LAYER_IDS, ...FLIGHT_CINEMA_ARC_LAYER_IDS]
    : REGION_HIGHLIGHT_LAYER_IDS;
  raiseLayersToTopIfNeeded(map, ids);
}

function removeLegacyLayers(map) {
  for (const layerId of LEGACY_LAYER_IDS) {
    if (!map.getLayer(layerId)) continue;
    try {
      map.removeLayer(layerId);
    } catch {
      // ignore
    }
  }
  if (map.getSource(REGION_HIGHLIGHT_FALLBACK_SOURCE_ID)) {
    try {
      map.removeSource(REGION_HIGHLIGHT_FALLBACK_SOURCE_ID);
    } catch {
      // ignore
    }
  }
}

function ensureCountriesSource(map) {
  if (map.getSource(REGION_HIGHLIGHT_COUNTRIES_SOURCE_ID)) return true;
  try {
    map.addSource(REGION_HIGHLIGHT_COUNTRIES_SOURCE_ID, {
      type: 'vector',
      url: 'mapbox://mapbox.country-boundaries-v1',
    });
    return Boolean(map.getSource(REGION_HIGHLIGHT_COUNTRIES_SOURCE_ID));
  } catch {
    return false;
  }
}

function addCountryFillLayer(map) {
  if (map.getLayer(REGION_HIGHLIGHT_FILL_ID)) return true;
  if (!ensureCountriesSource(map)) return false;
  try {
    map.addLayer({
      id: REGION_HIGHLIGHT_FILL_ID,
      type: 'fill',
      source: REGION_HIGHLIGHT_COUNTRIES_SOURCE_ID,
      'source-layer': 'country_boundaries',
      minzoom: HIGHLIGHT_MIN_ZOOM,
      maxzoom: HIGHLIGHT_MAX_ZOOM,
      filter: ['==', ['get', 'disputed'], 'false'],
      layout: { visibility: 'none' },
      paint: {
        'fill-color': HIGHLIGHT_FILL,
        'fill-opacity': opacityExprFromSettle(DEFAULT_SETTLE_ZOOM, FILL_PEAK_OPACITY),
      },
    });
    return Boolean(map.getLayer(REGION_HIGHLIGHT_FILL_ID));
  } catch {
    return false;
  }
}

function addAdminLineLayer(map, { id, compositeId, paint, layout = {} }) {
  if (map.getLayer(id)) return true;
  try {
    map.addLayer({
      id,
      type: 'line',
      source: compositeId,
      'source-layer': 'admin',
      minzoom: HIGHLIGHT_MIN_ZOOM,
      maxzoom: HIGHLIGHT_MAX_ZOOM,
      filter: ['==', ['to-number', ['get', 'admin_level']], 0],
      layout: {
        visibility: 'none',
        'line-join': 'round',
        'line-cap': 'round',
        ...layout,
      },
      paint,
    });
    return Boolean(map.getLayer(id));
  } catch {
    return false;
  }
}

export function regionHighlightLayersReady(map) {
  if (!isGlobeMapStyleReady(map)) return false;
  try {
    return Boolean(
      map.getLayer(REGION_HIGHLIGHT_FILL_ID) || map.getLayer(REGION_HIGHLIGHT_LINE_ID)
    );
  } catch {
    return false;
  }
}

export function setupRegionHighlightLayers(map) {
  if (!isGlobeMapStyleReady(map)) return false;

  try {
    removeLegacyLayers(map);
  } catch {
    // ignore
  }

  const fillOk = addCountryFillLayer(map);

  const compositeId = findCompositeSourceId(map);
  let haloOk = false;
  let lineOk = false;
  if (compositeId) {
    haloOk = addAdminLineLayer(map, {
      id: REGION_HIGHLIGHT_HALO_ID,
      compositeId,
      paint: {
        'line-color': HIGHLIGHT_HALO,
        'line-width': ['interpolate', ['linear'], ['zoom'], 2, 3.5, 5, 7, 8, 10],
        'line-opacity': opacityExprFromSettle(DEFAULT_SETTLE_ZOOM, HALO_PEAK_OPACITY),
        'line-blur': 1.1,
      },
    });

    lineOk = addAdminLineLayer(map, {
      id: REGION_HIGHLIGHT_LINE_ID,
      compositeId,
      paint: {
        'line-color': HIGHLIGHT_LINE,
        'line-width': ['interpolate', ['linear'], ['zoom'], 2, 1.4, 5, 2.6, 8, 3.4],
        'line-opacity': opacityExprFromSettle(DEFAULT_SETTLE_ZOOM, LINE_PEAK_OPACITY),
      },
    });

    addAdminLineLayer(map, {
      id: REGION_HIGHLIGHT_DISPUTED_ID,
      compositeId,
      paint: {
        'line-color': HIGHLIGHT_LINE,
        'line-width': ['interpolate', ['linear'], ['zoom'], 2, 1.2, 5, 2.2, 8, 3],
        'line-opacity': opacityExprFromSettle(DEFAULT_SETTLE_ZOOM, DISPUTED_PEAK_OPACITY),
        'line-dasharray': [1.5, 1.5],
      },
    });
  }

  if (!fillOk && !haloOk && !lineOk) return false;
  raiseHighlightLayers(map);
  return true;
}

function setStandardAdminBoundaries(map, enabled) {
  if (typeof map?.setConfigProperty !== 'function') return;
  try {
    map.setConfigProperty('basemap', 'showAdminBoundaries', Boolean(enabled));
  } catch {
    // Standard 외 스타일
  }
}

function hideHighlightLayers(map, layerIds) {
  for (const layerId of layerIds) {
    setVisibility(map, layerId, 'none');
  }
}

function ensureSubdivisionSource(map, featureCollection) {
  const existing = map.getSource(REGION_HIGHLIGHT_SUBDIVISION_SOURCE_ID);
  if (existing) {
    try {
      existing.setData(featureCollection);
      return true;
    } catch {
      return false;
    }
  }
  try {
    map.addSource(REGION_HIGHLIGHT_SUBDIVISION_SOURCE_ID, {
      type: 'geojson',
      data: featureCollection,
    });
    return Boolean(map.getSource(REGION_HIGHLIGHT_SUBDIVISION_SOURCE_ID));
  } catch {
    return false;
  }
}

function ensureSubdivisionLayers(map) {
  if (!map.getSource(REGION_HIGHLIGHT_SUBDIVISION_SOURCE_ID)) return false;

  if (!map.getLayer(REGION_HIGHLIGHT_SUBDIVISION_FILL_ID)) {
    try {
      map.addLayer({
        id: REGION_HIGHLIGHT_SUBDIVISION_FILL_ID,
        type: 'fill',
        source: REGION_HIGHLIGHT_SUBDIVISION_SOURCE_ID,
        minzoom: HIGHLIGHT_MIN_ZOOM,
        maxzoom: HIGHLIGHT_MAX_ZOOM,
        layout: { visibility: 'none' },
        paint: {
          'fill-color': HIGHLIGHT_FILL,
          'fill-opacity': opacityExprFromSettle(DEFAULT_SETTLE_ZOOM, FILL_PEAK_OPACITY),
        },
      });
    } catch {
      return false;
    }
  }

  if (!map.getLayer(REGION_HIGHLIGHT_SUBDIVISION_HALO_ID)) {
    try {
      map.addLayer({
        id: REGION_HIGHLIGHT_SUBDIVISION_HALO_ID,
        type: 'line',
        source: REGION_HIGHLIGHT_SUBDIVISION_SOURCE_ID,
        minzoom: HIGHLIGHT_MIN_ZOOM,
        maxzoom: HIGHLIGHT_MAX_ZOOM,
        layout: {
          visibility: 'none',
          'line-join': 'round',
          'line-cap': 'round',
        },
        paint: {
          'line-color': HIGHLIGHT_HALO,
          'line-width': ['interpolate', ['linear'], ['zoom'], 2, 3.5, 5, 7, 8, 10],
          'line-opacity': opacityExprFromSettle(DEFAULT_SETTLE_ZOOM, HALO_PEAK_OPACITY),
          'line-blur': 1.1,
        },
      });
    } catch {
      // continue — fill alone is usable
    }
  }

  if (!map.getLayer(REGION_HIGHLIGHT_SUBDIVISION_LINE_ID)) {
    try {
      map.addLayer({
        id: REGION_HIGHLIGHT_SUBDIVISION_LINE_ID,
        type: 'line',
        source: REGION_HIGHLIGHT_SUBDIVISION_SOURCE_ID,
        minzoom: HIGHLIGHT_MIN_ZOOM,
        maxzoom: HIGHLIGHT_MAX_ZOOM,
        layout: {
          visibility: 'none',
          'line-join': 'round',
          'line-cap': 'round',
        },
        paint: {
          'line-color': HIGHLIGHT_LINE,
          'line-width': ['interpolate', ['linear'], ['zoom'], 2, 1.4, 5, 2.6, 8, 3.4],
          'line-opacity': opacityExprFromSettle(DEFAULT_SETTLE_ZOOM, LINE_PEAK_OPACITY),
        },
      });
    } catch {
      // continue
    }
  }

  return Boolean(map.getLayer(REGION_HIGHLIGHT_SUBDIVISION_FILL_ID));
}

/**
 * @param {import('mapbox-gl').Map} map
 * @param {{ iso?: string, iso3166_2?: string, bbox?: number[], settleZoom?: number } | null} region
 */
export function setRegionHighlight(map, region) {
  if (!map) return;

  const iso = region?.iso ? String(region.iso).toUpperCase() : '';
  const iso3166_2 = region?.iso3166_2 ? String(region.iso3166_2).toUpperCase() : '';
  const subdivisionFc = iso3166_2
    ? SUBDIVISION_GEOJSON_BY_ISO3166_2[iso3166_2]
    : null;

  if (!iso && !subdivisionFc) {
    clearRegionHighlight(map);
    return;
  }

  const settleZoom = Number.isFinite(region?.settleZoom)
    ? region.settleZoom
    : DEFAULT_SETTLE_ZOOM;
  const fillOpacity = opacityExprFromSettle(settleZoom, FILL_PEAK_OPACITY);
  const lineOpacity = opacityExprFromSettle(settleZoom, LINE_PEAK_OPACITY);
  const haloOpacity = opacityExprFromSettle(settleZoom, HALO_PEAK_OPACITY);
  const disputedOpacity = opacityExprFromSettle(settleZoom, DISPUTED_PEAK_OPACITY);

  const ready = setupRegionHighlightLayers(map);

  if (subdivisionFc) {
    hideHighlightLayers(map, COUNTRY_HIGHLIGHT_LAYER_IDS);
    if (ensureSubdivisionSource(map, subdivisionFc) && ensureSubdivisionLayers(map)) {
      try {
        map.setPaintProperty(REGION_HIGHLIGHT_SUBDIVISION_FILL_ID, 'fill-opacity', fillOpacity);
        map.setPaintProperty(REGION_HIGHLIGHT_SUBDIVISION_HALO_ID, 'line-opacity', haloOpacity);
        map.setPaintProperty(REGION_HIGHLIGHT_SUBDIVISION_LINE_ID, 'line-opacity', lineOpacity);
      } catch {
        // ignore
      }
      for (const layerId of SUBDIVISION_HIGHLIGHT_LAYER_IDS) {
        setVisibility(map, layerId, 'visible');
      }
      syncSelectionPin(map, region);
      raiseHighlightLayers(map);
      return;
    }
  }

  hideHighlightLayers(map, SUBDIVISION_HIGHLIGHT_LAYER_IDS);

  const hasFill = Boolean(map.getLayer(REGION_HIGHLIGHT_FILL_ID));
  const hasAdmin = Boolean(
    map.getLayer(REGION_HIGHLIGHT_LINE_ID) || map.getLayer(REGION_HIGHLIGHT_HALO_ID)
  );

  if (ready && iso && (hasFill || hasAdmin)) {
    if (hasFill) {
      try {
        map.setPaintProperty(REGION_HIGHLIGHT_FILL_ID, 'fill-opacity', fillOpacity);
      } catch {
        // ignore
      }
      setLayerFilter(map, REGION_HIGHLIGHT_FILL_ID, countryFillFilter(iso));
      setVisibility(map, REGION_HIGHLIGHT_FILL_ID, 'visible');
    }

    // 앰버 국경: halo·solid는 비분쟁만(분쟁 halo는 IL 등 fill보다 큰 빈 외곽을 만듦). 분쟁은 dashed만.
    if (hasAdmin) {
      const solid = admin0IsoFilter(iso, { disputed: false });
      const disputed = admin0IsoFilter(iso, { disputed: true });

      try {
        map.setPaintProperty(REGION_HIGHLIGHT_HALO_ID, 'line-opacity', haloOpacity);
        map.setPaintProperty(REGION_HIGHLIGHT_LINE_ID, 'line-opacity', lineOpacity);
        map.setPaintProperty(REGION_HIGHLIGHT_DISPUTED_ID, 'line-opacity', disputedOpacity);
      } catch {
        // ignore
      }

      setLayerFilter(map, REGION_HIGHLIGHT_HALO_ID, solid);
      setLayerFilter(map, REGION_HIGHLIGHT_LINE_ID, solid);
      setLayerFilter(map, REGION_HIGHLIGHT_DISPUTED_ID, disputed);

      setVisibility(map, REGION_HIGHLIGHT_HALO_ID, 'visible');
      setVisibility(map, REGION_HIGHLIGHT_LINE_ID, 'visible');
      setVisibility(map, REGION_HIGHLIGHT_DISPUTED_ID, 'visible');
    }

    syncSelectionPin(map, region);
    raiseHighlightLayers(map);
    return;
  }

  // Mapbox Standard — 국가 단위 필터 불가, 행정경계 on만
  syncSelectionPin(map, region);
  setStandardAdminBoundaries(map, true);
}

export function clearRegionHighlight(map) {
  if (!map) return;
  for (const layerId of [...REGION_HIGHLIGHT_LAYER_IDS, ...LEGACY_LAYER_IDS]) {
    setVisibility(map, layerId, 'none');
  }
  setStandardAdminBoundaries(map, false);
}

/** @param {[number, number, number, number]} bbox [W,S,E,N] */
function bboxToFeatureCollection(bbox) {
  const [west, south, east, north] = bbox;
  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: {},
        geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [west, south],
              [east, south],
              [east, north],
              [west, north],
              [west, south],
            ],
          ],
        },
      },
    ],
  };
}

function pointToFeatureCollection(lng, lat, name = '') {
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) {
    return { type: 'FeatureCollection', features: [] };
  }
  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { name: String(name || '') },
        geometry: { type: 'Point', coordinates: [lng, lat] },
      },
    ],
  };
}

function resolveSeaBasinLabelPoint(basin) {
  const lng = Number(basin?.lng ?? basin?.center?.lng);
  const lat = Number(basin?.lat ?? basin?.center?.lat);
  if (Number.isFinite(lng) && Number.isFinite(lat)) {
    return { lng, lat };
  }
  const bbox = basin?.bbox;
  if (!Array.isArray(bbox) || bbox.length !== 4) return null;
  const [west, south, east, north] = bbox;
  if (![west, south, east, north].every((n) => Number.isFinite(n))) return null;
  return { lng: (west + east) / 2, lat: (south + north) / 2 };
}

function ensureSeaBasinHighlightLayers(map) {
  if (!map?.getStyle?.()) return false;

  const fc = bboxToFeatureCollection([0, 0, 0, 0]);
  const existing = map.getSource(REGION_HIGHLIGHT_SEA_SOURCE_ID);
  if (!existing) {
    try {
      map.addSource(REGION_HIGHLIGHT_SEA_SOURCE_ID, { type: 'geojson', data: fc });
    } catch {
      return false;
    }
  }

  if (!map.getLayer(REGION_HIGHLIGHT_SEA_FILL_ID)) {
    try {
      map.addLayer({
        id: REGION_HIGHLIGHT_SEA_FILL_ID,
        type: 'fill',
        source: REGION_HIGHLIGHT_SEA_SOURCE_ID,
        layout: { visibility: 'none' },
        paint: {
          'fill-color': '#0ea5e9',
          'fill-opacity': opacityExprFromSettle(DEFAULT_SETTLE_ZOOM, 0.22),
        },
      });
    } catch {
      // ignore
    }
  }

  if (!map.getLayer(REGION_HIGHLIGHT_SEA_HALO_ID)) {
    try {
      map.addLayer({
        id: REGION_HIGHLIGHT_SEA_HALO_ID,
        type: 'line',
        source: REGION_HIGHLIGHT_SEA_SOURCE_ID,
        layout: { visibility: 'none', 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': 'rgba(56, 189, 248, 0.55)',
          'line-width': ['interpolate', ['linear'], ['zoom'], 2, 3, 6, 8],
          'line-opacity': opacityExprFromSettle(DEFAULT_SETTLE_ZOOM, 0.55),
          'line-blur': 1.2,
        },
      });
    } catch {
      // ignore
    }
  }

  if (!map.getLayer(REGION_HIGHLIGHT_SEA_LINE_ID)) {
    try {
      map.addLayer({
        id: REGION_HIGHLIGHT_SEA_LINE_ID,
        type: 'line',
        source: REGION_HIGHLIGHT_SEA_SOURCE_ID,
        layout: { visibility: 'none', 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': '#7dd3fc',
          'line-width': ['interpolate', ['linear'], ['zoom'], 2, 1.2, 6, 2.4],
          'line-opacity': opacityExprFromSettle(DEFAULT_SETTLE_ZOOM, 0.85),
        },
      });
    } catch {
      // ignore
    }
  }

  const emptyLabel = pointToFeatureCollection(0, 0, '');
  if (!map.getSource(REGION_HIGHLIGHT_SEA_LABEL_SOURCE_ID)) {
    try {
      map.addSource(REGION_HIGHLIGHT_SEA_LABEL_SOURCE_ID, { type: 'geojson', data: emptyLabel });
    } catch {
      return false;
    }
  }

  if (!map.getLayer(REGION_HIGHLIGHT_SEA_LABEL_ID)) {
    try {
      map.addLayer({
        id: REGION_HIGHLIGHT_SEA_LABEL_ID,
        type: 'symbol',
        source: REGION_HIGHLIGHT_SEA_LABEL_SOURCE_ID,
        layout: {
          visibility: 'none',
          'text-field': ['get', 'name'],
          'text-font': ['DIN Pro Medium', 'Arial Unicode MS Regular'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 2, 11, 4, 13, 6, 15, 8, 16],
          'text-allow-overlap': true,
          'text-ignore-placement': true,
          'text-anchor': 'center',
        },
        paint: {
          'text-color': '#b8e4ff',
          'text-halo-color': 'rgba(2, 6, 23, 0.88)',
          'text-halo-width': 1.1,
          'text-opacity': [
            'interpolate',
            ['linear'],
            ['zoom'],
            2,
            0.72,
            4,
            0.82,
            6,
            0.78,
            8,
            0.62,
          ],
        },
      });
    } catch {
      // ignore
    }
  }

  return Boolean(map.getLayer(REGION_HIGHLIGHT_SEA_FILL_ID));
}

/**
 * 해역 bbox 하이라이트 (나라 ISO 없음).
 * @param {import('mapbox-gl').Map} map
 * @param {{ bbox?: number[], settleZoom?: number } | null} basin
 */
export function setSeaBasinHighlight(map, basin) {
  if (!map) return;
  const bbox = basin?.bbox;
  if (!Array.isArray(bbox) || bbox.length !== 4) {
    hideHighlightLayers(map, SEA_BASIN_HIGHLIGHT_LAYER_IDS);
    return;
  }

  hideHighlightLayers(map, [...COUNTRY_HIGHLIGHT_LAYER_IDS, ...SUBDIVISION_HIGHLIGHT_LAYER_IDS, REGION_HIGHLIGHT_PIN_ID]);
  setStandardAdminBoundaries(map, false);

  if (!ensureSeaBasinHighlightLayers(map)) return;

  const settleZoom = Number.isFinite(basin?.settleZoom) ? basin.settleZoom : DEFAULT_SETTLE_ZOOM;
  const fillOpacity = opacityExprFromSettle(settleZoom, 0.22);
  const lineOpacity = opacityExprFromSettle(settleZoom, 0.85);
  const haloOpacity = opacityExprFromSettle(settleZoom, 0.55);

  try {
    map.getSource(REGION_HIGHLIGHT_SEA_SOURCE_ID)?.setData(bboxToFeatureCollection(bbox));
    map.setPaintProperty(REGION_HIGHLIGHT_SEA_FILL_ID, 'fill-opacity', fillOpacity);
    map.setPaintProperty(REGION_HIGHLIGHT_SEA_LINE_ID, 'line-opacity', lineOpacity);
    map.setPaintProperty(REGION_HIGHLIGHT_SEA_HALO_ID, 'line-opacity', haloOpacity);
  } catch {
    // ignore
  }

  for (const layerId of SEA_BASIN_HIGHLIGHT_LAYER_IDS) {
    setVisibility(map, layerId, 'visible');
  }

  const labelPoint = resolveSeaBasinLabelPoint(basin);
  const labelName = basin?.labelKo || basin?.name || basin?.name_en || '';
  if (labelPoint && labelName) {
    try {
      map.getSource(REGION_HIGHLIGHT_SEA_LABEL_SOURCE_ID)?.setData(
        pointToFeatureCollection(labelPoint.lng, labelPoint.lat, labelName),
      );
    } catch {
      // ignore
    }
  } else {
    setVisibility(map, REGION_HIGHLIGHT_SEA_LABEL_ID, 'none');
  }

  raiseHighlightLayers(map);
}
