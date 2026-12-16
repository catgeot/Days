import { isDomesticKoreaLocation } from '../../../utils/tourApiMatch.js';
import { fetchDomesticTourOverviewForLocation } from '../../../utils/tourKeywordPick.js';
import { shouldUsePlaceGalleryReadonlyOverview } from './placeDescText.js';
import {
  discardPlaceChatIntroLocalForLocation,
  fetchPlaceChatIntroSummaryForLocation,
  isPlaceChatIntroReadableForLocation,
} from './placeChatIntro.js';
import { resolveCitiesDataGalleryIntroForHub } from './hubCitiesDataGalleryIntro.js';

/** @type {Map<string, string>} */
const overviewMemory = new Map();
/** @type {Map<string, Promise<string>>} */
const overviewInflight = new Map();

function overviewCacheKey(location, lng = 'ko') {
  const locale = String(lng || 'ko').slice(0, 2);
  return [
    locale,
    String(location?.slug || '').trim().toLowerCase(),
    String(location?.name || '').trim(),
    String(location?.id || '').trim(),
  ].join('|');
}

export function resetPlaceGalleryOverviewCacheForTests() {
  overviewMemory.clear();
  overviewInflight.clear();
}

/** @type {Set<(location: object, lng?: string) => void>} */
const introSavedListeners = new Set();

export function onPlaceChatIntroSaved(listener) {
  introSavedListeners.add(listener);
  return () => introSavedListeners.delete(listener);
}

export function invalidatePlaceGalleryOverviewCache(location, lng = 'ko') {
  if (!location) return;
  overviewMemory.delete(overviewCacheKey(location, lng));
}

export function notifyPlaceChatIntroSaved(location, lng = 'ko') {
  if (!location) return;
  invalidatePlaceGalleryOverviewCache(location, lng);
  invalidatePlaceGalleryOverviewCache(location, lng === 'en' ? 'ko' : 'en');
  for (const listener of introSavedListeners) {
    try {
      listener(location, lng);
    } catch {
      // subscriber
    }
  }
}

/**
 * 갤러리 overview — **읽기 전용**: place_chat_intro 조회 → Tour detailCommon.
 * AI·DB intro persist 없음.
 * @param {object} location
 * @param {{ lng?: string, readIntro?: typeof fetchPlaceChatIntroSummaryForLocation, readTour?: typeof fetchDomesticTourOverviewForLocation }} [options]
 * @returns {Promise<string>}
 */
export async function hydratePlaceGalleryOverview(location, options = {}) {
  const {
    lng = 'ko',
    readIntro = fetchPlaceChatIntroSummaryForLocation,
    readTour = fetchDomesticTourOverviewForLocation,
  } = options;
  if (!location) return '';

  const locale = String(lng || 'ko').slice(0, 2);
  const readonly = shouldUsePlaceGalleryReadonlyOverview(location);

  const key = overviewCacheKey(location, lng);
  if (overviewMemory.has(key)) {
    return overviewMemory.get(key) || '';
  }

  const existing = overviewInflight.get(key);
  if (existing) return existing;

  const promise = (async () => {
    try {
      const testCfg =
        typeof globalThis !== 'undefined' ? globalThis.__GAT205_TEST_OVERVIEW__ : null;
      if (testCfg && Number(testCfg.delayMs) > 0) {
        await new Promise((resolve) => {
          setTimeout(resolve, Number(testCfg.delayMs));
        });
      }
      if (testCfg && String(testCfg.text || '').trim()) {
        const text = String(testCfg.text).trim();
        overviewMemory.set(key, text);
        return text;
      }

      const cachedIntro = await readIntro(location, lng);
      if (cachedIntro && isPlaceChatIntroReadableForLocation(location, cachedIntro, lng)) {
        overviewMemory.set(key, cachedIntro);
        return cachedIntro;
      }
      if (cachedIntro) {
        discardPlaceChatIntroLocalForLocation(location, lng);
      }

      if (readonly && isDomesticKoreaLocation(location)) {
        const tourOverview = await readTour(location);
        if (tourOverview) {
          overviewMemory.set(key, tourOverview);
          return tourOverview;
        }
      }

      if (readonly) {
        const citiesIntro = resolveCitiesDataGalleryIntroForHub(location, locale);
        if (citiesIntro) {
          overviewMemory.set(key, citiesIntro);
          return citiesIntro;
        }
      }

      overviewMemory.set(key, '');
      return '';
    } finally {
      overviewInflight.delete(key);
    }
  })();

  overviewInflight.set(key, promise);
  return promise;
}
