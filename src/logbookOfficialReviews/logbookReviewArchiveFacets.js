import { countPersonaLabels, sortPersonaLabelsForDropdown } from './editorialReviewIndex.js';
import { logbookReviewPlaceCountry } from './groupLogbookOfficialReviews.js';
import { normalizePersonaLabel } from '../utils/placeReviewEditorial.js';

/**
 * Reviewer chips and region options from the loaded rows.
 * Each facet ignores its own selection so the other filter still composes.
 * @param {Array<Record<string, unknown>>} rows
 * @param {{ countryKey?: string, reviewer?: string }} [active]
 */
export function buildLogbookReviewArchiveFacets(rows, active = {}) {
  const list = Array.isArray(rows) ? rows : [];
  const country = String(active.countryKey || '').trim().toLowerCase();
  const persona = normalizePersonaLabel(active.reviewer);

  const countryScoped = country
    ? list.filter((row) => logbookReviewPlaceCountry(row?.place_slug).key === country)
    : list;
  const reviewerScoped = persona
    ? list.filter((row) => normalizePersonaLabel(row?.persona_label) === persona)
    : list;

  const personaCounts = countPersonaLabels(countryScoped);
  delete personaCounts['(empty)'];
  const reviewers = sortPersonaLabelsForDropdown(Object.keys(personaCounts))
    .map((label) => ({ label, count: personaCounts[label] || 0 }))
    .filter((item) => item.count > 0);

  const regionMap = new Map();
  for (const row of reviewerScoped) {
    const place = logbookReviewPlaceCountry(row?.place_slug);
    if (!place.key) continue;
    const prev = regionMap.get(place.key);
    if (prev) prev.count += 1;
    else {
      regionMap.set(place.key, {
        key: place.key,
        labelKo: place.labelKo,
        labelEn: place.labelEn,
        count: 1,
      });
    }
  }

  const regions = [...regionMap.values()]
    .filter((region) => region.count > 0)
    .sort(
      (a, b) => b.count - a.count || String(a.labelKo || '').localeCompare(String(b.labelKo || ''), 'ko'),
    );

  return { reviewers, regions };
}

/** @param {{ labelKo?: string, labelEn?: string }} region @param {string} lang */
export function logbookReviewRegionLabel(region, lang) {
  if (!region) return '';
  if (String(lang || '').startsWith('en')) return region.labelEn || region.labelKo || '';
  return region.labelKo || region.labelEn || '';
}
