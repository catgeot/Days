/**
 * @deprecated Import `placeDirectionsUrl.js` (`buildDirectionsUrl`, `directionsInputFromLocation`).
 */
import {
  buildDirectionsUrl,
  buildGoogleDirectionsUrl,
  directionsInputFromLocation,
  hasDirectionsTarget,
  normalizeDirectionsTarget,
  resolveCoordsFromScalars,
  resolveReliablePlaceAddressFromLocation,
} from './placeDirectionsUrl.js';

export {
  buildDirectionsUrl,
  buildGoogleDirectionsUrl,
  buildGoogleDirectionsUrl as buildGoogleMapsDirectionsUrl,
  directionsInputFromLocation,
  hasDirectionsTarget,
  hasDirectionsTarget as hasGoogleMapsDirectionsTarget,
  normalizeDirectionsTarget,
  resolveCoordsFromScalars as resolveLocationCoords,
  resolveReliablePlaceAddressFromLocation as resolveReliablePlaceAddress,
};

export function buildGoogleMapsDirectionsUrlFromLocation(location) {
  return buildDirectionsUrl(directionsInputFromLocation(location));
}

/** @deprecated */ export function resolveGoogleMapsDirectionsTarget(location) {
  const t = directionsInputFromLocation(location);
  const coords =
    t.lat != null && t.lng != null ? { lat: t.lat, lng: t.lng } : null;
  return {
    coords,
    placeId: t.placeId,
    address: t.address,
    label: t.name,
  };
}