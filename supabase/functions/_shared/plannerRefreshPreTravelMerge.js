function asGuideObject(value) {
  if (!value) return null;
  if (typeof value === 'string') {
    try {
      return asGuideObject(JSON.parse(value));
    } catch {
      return null;
    }
  }
  if (Array.isArray(value)) {
    if (value.length === 1 && value[0] && typeof value[0] === 'object') return value[0];
    return null;
  }
  if (typeof value === 'object') {
    if (value['0'] && typeof value['0'] === 'object' && !value.categories) {
      return {
        ...value['0'],
        primary_arrival_airports_iata:
          value.primary_arrival_airports_iata ?? value['0'].primary_arrival_airports_iata,
      };
    }
    return value;
  }
  return null;
}

function preTravelList(guide) {
  const obj = asGuideObject(guide);
  const items = obj?.categories?.pre_travel;
  if (!Array.isArray(items)) return [];
  return items;
}

function hasPreTravelItems(guide) {
  return preTravelList(guide).length > 0;
}

function isPreTravelEmpty(guide) {
  const obj = asGuideObject(guide);
  if (!obj?.categories || typeof obj.categories !== 'object') return true;
  const items = obj.categories.pre_travel;
  if (items == null) return true;
  if (!Array.isArray(items)) return true;
  return items.length === 0;
}

/**
 * Rule C: keep previous categories.pre_travel when the new guide has none but the old row did.
 *
 * @returns {{ guide: Record<string, unknown>, preTravelMerged: boolean }}
 */
export function mergePlannerPreTravelFromPrevious(nextGuide, previousGuide) {
  const next = asGuideObject(nextGuide);
  if (!next || typeof next !== 'object') {
    return { guide: nextGuide, preTravelMerged: false };
  }
  if (!isPreTravelEmpty(next)) {
    return { guide: next, preTravelMerged: false };
  }
  if (!hasPreTravelItems(previousGuide)) {
    return { guide: next, preTravelMerged: false };
  }

  const prevItems = preTravelList(previousGuide);
  const categories =
    next.categories && typeof next.categories === 'object' && !Array.isArray(next.categories)
      ? { ...next.categories }
      : {};
  return {
    guide: {
      ...next,
      categories: {
        ...categories,
        pre_travel: JSON.parse(JSON.stringify(prevItems)),
      },
    },
    preTravelMerged: true,
  };
}