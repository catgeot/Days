import { citiesData } from '../data/citiesData.js';
import { isDomesticKoreaLocation } from '../../../utils/tourApiMatch.js';
import { resolveCityAttractionHub } from './cityAttractionHubs.js';

const HANGUL_RE = /[\u3131-\u318e\uac00-\ud7a3]/;

function normalizeToken(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, '');
}

function normalizeCountryToken(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '');
}

function countryTokensMatch(a, b) {
  const left = normalizeCountryToken(a);
  const right = normalizeCountryToken(b);
  return Boolean(left && right && left === right);
}

/**
 * Hub 도시 pin(/place/:hubId) — 명소 parentCity 제외 · 국내 hub는 Tour 폴백 유지.
 */
export function isOverseasHubCityPlace(location) {
  if (!location || typeof location !== 'object') return false;
  if (location.parentCity) return false;
  if (!location.uiPlace) return false;
  if (isDomesticKoreaLocation(location)) return false;

  const hubId = String(location.hubId || '').trim().toLowerCase();
  const slug = String(location.slug || '').trim().toLowerCase();
  if (hubId) {
    if (slug && slug !== hubId) return false;
    const hub = resolveCityAttractionHub(hubId);
    if (!hub) return false;
    return true;
  }

  return Boolean(hubId || (slug && resolveCityAttractionHub(slug)));
}

function slugAlignsWithCity(slug, hubId, citySlug) {
  const s = String(slug || '').trim().toLowerCase();
  const h = String(hubId || '').trim().toLowerCase();
  const c = String(citySlug || '').trim().toLowerCase();
  if (!c) return false;
  if (s === c || h === c) return true;
  if (s && c !== s && (s.startsWith(`${c}-`) || s.startsWith(`${c}_`))) return false;
  if (h && c !== h && (h.startsWith(`${c}-`) || h.startsWith(`${c}_`))) return false;
  return false;
}

/**
 * hub pin ↔ citiesData — slug 우선 · 동명이인은 country 일치만.
 * @returns {object|null} citiesData row
 */
export function findCitiesDataRowForHubLocation(location) {
  if (!location) return null;
  const slug = String(location.slug || '').trim().toLowerCase();
  const hubId = String(location.hubId || '').trim().toLowerCase();
  const rows = citiesData || [];

  const slugKey = slug || hubId;
  if (slugKey) {
    const bySlug = rows.filter((row) => String(row?.slug || '').toLowerCase() === slugKey);
    if (bySlug.length === 1) return bySlug[0];
    if (bySlug.length > 1) {
      const country = location.country;
      const countryEn = location.country_en;
      const hit = bySlug.find(
        (row) =>
          countryTokensMatch(row.country, country) ||
          countryTokensMatch(row.country_en, country) ||
          countryTokensMatch(row.country, countryEn) ||
          countryTokensMatch(row.country_en, countryEn),
      );
      return hit || null;
    }
  }

  const cityId = String(location.id || '').trim();
  const cityIdMatch = cityId.match(/^city-(-?\d+(?:\.\d+)?)-(-?\d+(?:\.\d+)?)$/);
  if (cityIdMatch) {
    const lat = Number(cityIdMatch[1]);
    const lng = Number(cityIdMatch[2]);
    const byCoords = rows.filter(
      (row) => Math.abs(Number(row.lat) - lat) < 0.02 && Math.abs(Number(row.lng) - lng) < 0.02,
    );
    if (byCoords.length === 1) return byCoords[0];
    if (byCoords.length > 1) {
      const hit = byCoords.find(
        (row) =>
          countryTokensMatch(row.country, location.country) ||
          countryTokensMatch(row.country_en, location.country_en),
      );
      return hit || null;
    }
  }

  const nameKo = String(location.name || location.name_ko || '').trim();
  const nameEn = normalizeToken(location.name_en || '');
  const nameMatches = rows.filter((row) => {
    if (nameKo && row.name === nameKo) return true;
    const rowEn = normalizeToken(row.name_en || '');
    return Boolean(nameEn && rowEn && nameEn === rowEn);
  });
  if (!nameMatches.length) return null;

  const disambiguate = (candidates) => {
    if (candidates.length === 1) {
      const only = candidates[0];
      if (!slugAlignsWithCity(slug, hubId, only.slug)) return null;
      return only;
    }
    const country = location.country;
    const countryEn = location.country_en;
    const withCountry = candidates.filter(
      (row) =>
        countryTokensMatch(row.country, country) ||
        countryTokensMatch(row.country_en, country) ||
        countryTokensMatch(row.country, countryEn) ||
        countryTokensMatch(row.country_en, countryEn),
    );
    if (withCountry.length === 1) return withCountry[0];
    return null;
  };

  return disambiguate(nameMatches);
}

export function getCitiesDataGalleryIntroText(cityRow, locale = 'ko') {
  if (!cityRow) return '';
  const lng = String(locale || 'ko').slice(0, 2);
  if (lng === 'en') {
    const en = String(cityRow.desc_en || '').trim();
    if (!en || HANGUL_RE.test(en)) return '';
    return en;
  }
  const ko = String(cityRow.desc || '').trim();
  return ko;
}

/**
 * DB miss 후 해외 hub 도시용 citiesData intro (없으면 '').
 */
export function resolveCitiesDataGalleryIntroForHub(location, locale = 'ko') {
  if (!isOverseasHubCityPlace(location)) return '';
  const row = findCitiesDataRowForHubLocation(location);
  return getCitiesDataGalleryIntroText(row, locale);
}