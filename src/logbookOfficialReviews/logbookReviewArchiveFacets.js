import { countPersonaLabels, sortPersonaLabelsForDropdown } from './editorialReviewIndex.js';
import {
  LOGBOOK_REVIEW_FILTER_MAJOR,
  filterLogbookOfficialReviewRows,
  canonicalLogbookReviewCountryKey,
  logbookReviewPlaceCountry,
} from './groupLogbookOfficialReviews.js';
import { normalizePersonaLabel } from '../utils/placeReviewEditorial.js';

/**
 * Facet counts for the archive chips.
 * Each number omits its own dimension and keeps the other active filters,
 * so the chip predicts the rows that click will show.
 * Major chips follow reviewer + country only — choosing 전체/국내/해외 clears the city.
 * A selected reviewer or country stays visible at 0.
 *
 * @param {Array<Record<string, unknown>>} rows
 * @param {{ major?: string, citySlug?: string, countryKey?: string, reviewer?: string }} [active]
 */
export function buildLogbookReviewArchiveFacets(rows, active = {}) {
  const list = Array.isArray(rows) ? rows : [];
  const major = String(active.major || LOGBOOK_REVIEW_FILTER_MAJOR.ALL);
  const citySlug = String(active.citySlug || '').trim().toLowerCase();
  const countryKey = canonicalLogbookReviewCountryKey(active.countryKey);
  const reviewer = normalizePersonaLabel(active.reviewer);

  const reviewerRows = filterLogbookOfficialReviewRows(
    list,
    major,
    citySlug || null,
    null,
    countryKey || null,
  );
  const personaCounts = countPersonaLabels(reviewerRows);
  const reviewerLabels = new Set(
    Object.entries(personaCounts)
      .filter(([label, count]) => label && label !== '(empty)' && count > 0)
      .map(([label]) => label),
  );
  if (reviewer) reviewerLabels.add(reviewer);
  const reviewers = sortPersonaLabelsForDropdown([...reviewerLabels]).map((label) => ({
    label,
    count: personaCounts[label] || 0,
  }));

  const countryMeta = new Map();
  for (const row of list) {
    const place = logbookReviewPlaceCountry(row?.place_slug);
    if (place.key && !countryMeta.has(place.key)) countryMeta.set(place.key, place);
  }
  const countryRows = filterLogbookOfficialReviewRows(
    list,
    major,
    citySlug || null,
    reviewer || null,
    null,
  );
  const countryCounts = new Map();
  for (const row of countryRows) {
    const place = logbookReviewPlaceCountry(row?.place_slug);
    if (!place.key) continue;
    countryCounts.set(place.key, (countryCounts.get(place.key) || 0) + 1);
  }
  if (countryKey && !countryCounts.has(countryKey)) countryCounts.set(countryKey, 0);
  const regions = [...countryCounts.entries()]
    .filter(([key, count]) => count > 0 || key === countryKey)
    .map(([key, count]) => {
      const meta = countryMeta.get(key);
      return {
        key,
        labelKo: meta?.labelKo || key,
        labelEn: meta?.labelEn || key,
        count,
      };
    })
    .sort((a, b) => b.count - a.count || a.labelKo.localeCompare(b.labelKo, 'ko'));

  const reviewerAndCountry = filterLogbookOfficialReviewRows(
    list,
    LOGBOOK_REVIEW_FILTER_MAJOR.ALL,
    null,
    reviewer || null,
    countryKey || null,
  );
  const majorCounts = {
    all: reviewerAndCountry.length,
    domestic: filterLogbookOfficialReviewRows(
      reviewerAndCountry,
      LOGBOOK_REVIEW_FILTER_MAJOR.DOMESTIC,
      null,
      null,
      null,
    ).length,
    overseas: filterLogbookOfficialReviewRows(
      reviewerAndCountry,
      LOGBOOK_REVIEW_FILTER_MAJOR.OVERSEAS,
      null,
      null,
      null,
    ).length,
  };

  return { reviewers, regions, majorCounts };
}

/** Hide 전체/국내/해외 chips that have no rows. Keep the one that is selected. */
export function logbookReviewScopeChipsToShow(chips, activeId) {
  const active = String(activeId || '');
  return (Array.isArray(chips) ? chips : []).filter(
    (chip) => Number(chip?.count) > 0 || chip?.id === active,
  );
}

/** @param {{ labelKo?: string, labelEn?: string }} region @param {string} lang */
export function logbookReviewRegionLabel(region, lang) {
  if (!region) return '';
  if (String(lang || '').startsWith('en')) return region.labelEn || region.labelKo || '';
  return region.labelKo || region.labelEn || '';
}
