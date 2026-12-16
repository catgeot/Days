#!/usr/bin/env node
/**
 * 나라 칩 포커스 — 실루엣(전체 윤곽) 줌 정책.
 * Usage: node scripts/smoke-globe-country-silhouette-zoom.mjs
 */
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

async function load(rel) {
  return import(pathToFileURL(join(root, rel)).href);
}

const {
  expandBboxForSilhouette,
  resolveSilhouetteMaxZoom,
  resolveFaceRegionCameraBounds,
  resolveSilhouetteViewport,
  resolveFaceRegionCameraPadding,
  resolveCountryFocusFlyCamera,
  resolveNarrowCountryFramingBounds,
  nudgeGlobeCenterForChrome,
  shiftLngLatForChromePadding,
  shouldResolveCountryFocusFlyCamera,
  clampCountryFocusZoom,
  countryFocusNeedsSelectionPin,
  GLOBE_FACE_REGION_MAX_ZOOM,
  GLOBE_FACE_REGION_CAMERA_PADDING_MOBILE,
  GLOBE_FACE_REGION_CAMERA_PADDING_DESKTOP,
} = await load('src/pages/Home/lib/globeFaceRegions.js');
const { getGlobeCountryById } = await load('src/pages/Home/lib/globeCountryCatalog.js');

let failed = 0;

function assert(cond, msg) {
  if (!cond) {
    console.error(`FAIL: ${msg}`);
    failed += 1;
  } else {
    console.log(`OK: ${msg}`);
  }
}

const viewport = { width: 1200, height: 800 };

{
  const kr = getGlobeCountryById('kr');
  const { bounds, maxZoom } = resolveFaceRegionCameraBounds(kr, viewport);
  assert(bounds && bounds !== kr.bbox, 'KR bounds expanded for silhouette margin');
  assert(maxZoom < GLOBE_FACE_REGION_MAX_ZOOM, `KR maxZoom ${maxZoom} < legacy cap ${GLOBE_FACE_REGION_MAX_ZOOM}`);
  assert(maxZoom <= 5.4, `KR maxZoom ${maxZoom} keeps peninsula outline visible`);
}

{
  const jp = getGlobeCountryById('jp');
  const { maxZoom } = resolveFaceRegionCameraBounds(jp, viewport);
  assert(maxZoom <= 4.8, `JP maxZoom ${maxZoom} fits archipelago silhouette`);
}

{
  const ru = getGlobeCountryById('ru');
  const { bounds, maxZoom, usedHub } = resolveFaceRegionCameraBounds(ru, viewport);
  assert(!usedHub, 'RU country finder uses full-country bbox (not hub)');
  assert(maxZoom <= 3.8, `RU maxZoom ${maxZoom} for continental span`);
  assert(bounds[0] < ru.bbox[0] + 0.01, 'RU bounds expanded west for silhouette');
}

{
  const sg = getGlobeCountryById('sg');
  const maxZoom = resolveSilhouetteMaxZoom(sg.bbox, viewport);
  assert(maxZoom <= GLOBE_FACE_REGION_MAX_ZOOM, 'SG tiny state capped at global max');
  assert(maxZoom >= 4, `SG maxZoom ${maxZoom} still readable`);
}

{
  const bn = getGlobeCountryById('bn');
  const { bounds, maxZoom } = resolveFaceRegionCameraBounds(bn, viewport);
  assert(bounds[0] < bn.bbox[0] && bounds[2] > bn.bbox[2], 'BN finder bbox shows Borneo context');
  assert(maxZoom <= 5.2, `BN maxZoom ${maxZoom} keeps neighborhood visible`);
}

{
  const tw = getGlobeCountryById('tw');
  const { maxZoom } = resolveFaceRegionCameraBounds(tw, viewport);
  assert(maxZoom <= 5.2, `TW maxZoom ${maxZoom} not over-zoomed`);
}

{
  const expanded = expandBboxForSilhouette([0, 0, 10, 10], 0.2);
  assert(expanded[0] === -2 && expanded[2] === 12, 'expandBboxForSilhouette 20% margin');
}

{
  const vpMobile = { width: 390, height: 844 };
  const kr = getGlobeCountryById('kr');
  const withoutPad = resolveFaceRegionCameraBounds(kr, vpMobile);
  const withPad = resolveFaceRegionCameraBounds(kr, vpMobile, GLOBE_FACE_REGION_CAMERA_PADDING_MOBILE);
  assert(
    withPad.maxZoom < withoutPad.maxZoom,
    `mobile KR maxZoom ${withPad.maxZoom} < unpadded ${withoutPad.maxZoom}`,
  );
  assert(
    withPad.maxZoom <= 4.8,
    `mobile KR padded maxZoom ${withPad.maxZoom} keeps peninsula silhouette visible`,
  );
}

{
  const vpMobile = { width: 390, height: 844 };
  const jp = getGlobeCountryById('jp');
  const { maxZoom } = resolveFaceRegionCameraBounds(jp, vpMobile, GLOBE_FACE_REGION_CAMERA_PADDING_MOBILE);
  assert(maxZoom <= 4.5, `mobile JP padded maxZoom ${maxZoom} fits archipelago silhouette`);
}

{
  const eff = resolveSilhouetteViewport(
    { width: 390, height: 844 },
    GLOBE_FACE_REGION_CAMERA_PADDING_MOBILE,
  );
  assert(eff.width === 250 && eff.height === 564, 'resolveSilhouetteViewport subtracts mobile padding');
}

{
  const narrow = resolveFaceRegionCameraPadding({ width: 390, height: 844 });
  const wide = resolveFaceRegionCameraPadding({ width: 1280, height: 800 });
  assert(narrow.left === GLOBE_FACE_REGION_CAMERA_PADDING_MOBILE.left, '390 uses mobile chrome padding');
  assert(narrow.bottom === GLOBE_FACE_REGION_CAMERA_PADDING_MOBILE.bottom, '390 keeps bottom chrome padding');
  assert(wide.left === GLOBE_FACE_REGION_CAMERA_PADDING_DESKTOP.left, '1280 keeps desktop rail padding');
}

{
  const pad = GLOBE_FACE_REGION_CAMERA_PADDING_MOBILE;
  const shifted = shiftLngLatForChromePadding(101.5, 13.1, 3.8, pad);
  assert(shifted.lng < 101.5, 'left chrome shifts camera west so the country sits right of center');
  assert(shifted.lat < 13.1, 'bottom chrome shifts camera south so the country sits above center');
}

{
  const tw = getGlobeCountryById('tw');
  const vp = { width: 390, height: 844 };
  const pad = resolveFaceRegionCameraPadding(vp);
  const { bounds, maxZoom } = resolveFaceRegionCameraBounds(tw, vp, pad);
  const framing = resolveNarrowCountryFramingBounds(tw);
  const framingSpan = framing[2] - framing[0];
  const finderSpan = bounds[2] - bounds[0];
  assert(framingSpan > 3 && framingSpan < 8, `390 TW framing span ${framingSpan} is the island, not the Asia finder`);
  assert(framingSpan < finderSpan, '390 TW framing is tighter than the 14° finder box');
  const fitZoom = Math.log2((250 * 360) / (512 * framingSpan));
  assert(fitZoom > 4.2, `390 TW framing implies zoom ${fitZoom}, above the Asia overview`);

  const bn = resolveNarrowCountryFramingBounds(getGlobeCountryById('bn'));
  assert(bn[0] <= 106 && bn[2] >= 121 && bn[1] <= -4 && bn[3] >= 9, '390 BN framing shows all of Borneo');
  const ru = resolveNarrowCountryFramingBounds(getGlobeCountryById('ru'));
  assert(ru[0] <= 27 && ru[2] >= 180 && ru[1] <= 41.2 && ru[3] >= 81.9, '390 RU framing covers the whole country');
  assert(ru[3] <= 86, '390 RU framing stays off the pole');
  const cn = resolveNarrowCountryFramingBounds(getGlobeCountryById('cn'));
  assert(cn[0] <= 73.5 && cn[2] >= 134.8 && cn[1] <= 18.2 && cn[3] >= 53.6, '390 CN framing covers the whole country');

  const high = nudgeGlobeCenterForChrome(120.7, 23.6, 5.3, pad);
  assert(Math.abs(high.lng - 120.7) < 1, `high-zoom nudge stays local (${high.lng})`);
  const low = nudgeGlobeCenterForChrome(103.5, 64.2, 0.46, pad);
  assert(low.lng < 103.5 - 12 && low.lng > 103.5 - 22, `low-zoom nudge shifts Russia west (${low.lng})`);
  assert(low.lat < 64.2 && low.lat > 64.2 - 8.1, `low-zoom latitude nudge stays capped (${low.lat})`);

  const desktop = resolveCountryFocusFlyCamera({
    camera: { center: [120.7, 23.7], zoom: maxZoom, pitch: 0, bearing: 0 },
    bounds,
    maxZoom,
    padding: pad,
    anchorLng: 126.9,
    viewport: { width: 1280, height: 800 },
  });
  assert(desktop.zoom === maxZoom && desktop.center[0] === 120.7, 'zoom already at cap is left unchanged');

  assert(shouldResolveCountryFocusFlyCamera(390) === true, '390 may resolve the narrow country fly camera');
  assert(shouldResolveCountryFocusFlyCamera(767) === true, '767 may resolve the narrow country fly camera');
  assert(shouldResolveCountryFocusFlyCamera(768) === false, '768 does not resolve the narrow country fly camera');
  assert(shouldResolveCountryFocusFlyCamera(1280) === false, '1280 does not resolve the narrow country fly camera');
  assert(clampCountryFocusZoom(0.46) === 1, 'country focus zoom never drops below 1');
  assert(clampCountryFocusZoom(0.78) === 1, 'china undershoot is clamped to 1');
  assert(clampCountryFocusZoom(3.42) === 3.42, 'in-range zoom is unchanged');

  assert(countryFocusNeedsSelectionPin(getGlobeCountryById('bn')) === true, 'Brunei gets a selection pin');
  assert(countryFocusNeedsSelectionPin(getGlobeCountryById('tw')) === false, 'Taiwan keeps the outline without a pin');
  assert(countryFocusNeedsSelectionPin(getGlobeCountryById('th')) === false, 'Thailand keeps the outline without a pin');
  assert(countryFocusNeedsSelectionPin(getGlobeCountryById('cn')) === false, 'China keeps the outline without a pin');
  assert(countryFocusNeedsSelectionPin(getGlobeCountryById('ru')) === false, 'Russia keeps the outline without a pin');
}

if (failed > 0) {
  console.error(`\n${failed} assertion(s) failed`);
  process.exit(1);
}

console.log('\nAll silhouette zoom checks passed');
