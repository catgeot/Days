/**
 * MOONi 한 턴의 목적지 slug·표시명.
 * 이름만 있는 권역 재바인딩(강원)에서 이전 카탈로그 slug(삿포로)로 떨어지지 않게 한다.
 */

/**
 * @param {{
 *   catalogPlacePinned?: boolean,
 *   placeBound?: { slug?: string | null, name?: string | null } | null,
 *   lookupTripBinding?: { slug?: string | null, name?: string | null } | null,
 *   accessRoute?: boolean,
 *   ferryRoute?: boolean,
 *   effectiveBound?: { slug?: string | null, name?: string | null } | null,
 *   resolution?: { slug?: string | null, name?: string | null } | null,
 *   sessionBound?: { slug?: string | null, name?: string | null } | null,
 *   destForPrompt?: string,
 *   resolveSlugFromDestination?: (destination: string | null) => string | null,
 * }} input
 * @returns {string | null}
 */
export function resolveMooniTurnCatalogSlug(input = {}) {
  const catalogPlacePinned = Boolean(input.catalogPlacePinned);
  const placeBound = input.placeBound ?? null;
  const lookupTripBinding = input.lookupTripBinding ?? null;
  if (catalogPlacePinned && placeBound?.slug) return placeBound.slug;
  if (!catalogPlacePinned && lookupTripBinding) {
    return lookupTripBinding.slug || null;
  }
  if (placeBound?.slug) return placeBound.slug;
  // Name-only region (강원, slug null) must not inherit a previous catalog slug.
  if (placeBound?.name && !placeBound.slug) return null;
  if ((input.accessRoute || input.ferryRoute) && input.effectiveBound?.slug) {
    return input.effectiveBound.slug;
  }
  if (input.resolution?.slug) return input.resolution.slug;
  if (input.sessionBound?.name && !input.sessionBound.slug) return null;
  if (input.sessionBound?.slug) return input.sessionBound.slug;
  const dest = input.destForPrompt === 'MOONi' ? null : input.destForPrompt;
  if (typeof input.resolveSlugFromDestination === 'function') {
    return input.resolveSlugFromDestination(dest || null);
  }
  return null;
}

/**
 * @param {{
 *   catalogPlacePinned?: boolean,
 *   placeBound?: { name?: string | null } | null,
 *   lookupTripBinding?: { name?: string | null } | null,
 *   destForPrompt?: string,
 *   resolution?: { name?: string | null } | null,
 *   effectiveBound?: { name?: string | null } | null,
 *   sessionDest?: string,
 * }} input
 * @returns {string}
 */
export function resolveMooniTurnDestinationName(input = {}) {
  const catalogPlacePinned = Boolean(input.catalogPlacePinned);
  const placeBound = input.placeBound ?? null;
  const lookupTripBinding = input.lookupTripBinding ?? null;
  if (catalogPlacePinned && placeBound?.name) return String(placeBound.name);
  if (!catalogPlacePinned && lookupTripBinding?.name) {
    return String(lookupTripBinding.name);
  }
  if (placeBound?.name) return String(placeBound.name);
  const destForPrompt = String(input.destForPrompt || '');
  if (destForPrompt === 'MOONi') {
    return String(input.resolution?.name || input.effectiveBound?.name || '');
  }
  return destForPrompt || String(input.sessionDest || '');
}

/**
 * @param {{
 *   accessRoute?: boolean,
 *   ferryRoute?: boolean,
 *   explicitDeparture?: boolean,
 *   festivalContext?: boolean,
 *   effectiveBound?: { slug?: string | null, name?: string | null } | null,
 *   catalogPlacePinned?: boolean,
 *   resolution?: { confidence?: string, slug?: string | null, name?: string | null, source?: string | null } | null,
 * }} input
 * @returns {{ slug: string | null, name: string } | null}
 */
export function resolveMooniTurnChipDestination(input = {}) {
  const effectiveBound = input.effectiveBound ?? null;
  if (
    (input.accessRoute ||
      input.ferryRoute ||
      (input.explicitDeparture && input.festivalContext)) &&
    effectiveBound?.name
  ) {
    return { slug: effectiveBound.slug || null, name: effectiveBound.name };
  }
  const resolution = input.resolution ?? null;
  if (
    !input.catalogPlacePinned &&
    resolution?.confidence === 'high' &&
    resolution.name &&
    resolution.source === 'lookup'
  ) {
    return { slug: resolution.slug || null, name: resolution.name };
  }
  return null;
}
