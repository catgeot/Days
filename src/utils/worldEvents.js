import worldEventsData from '../pages/Home/data/worldEvents.json' with { type: 'json' };
import travelSpotsList from '../pages/Home/data/travelSpots-list.json' with { type: 'json' };
import { resolveWorldEventHubRegionId } from '../pages/WorldEvents/worldEventHubRegions.js';
import {
  compareWorldEventsForHubList,
  compareWorldEventsForList,
  filterWorldEventsForHub,
} from '../shared/worldEventTimeline.js';
import { todayYmdKst } from '../shared/tripWindow.js';

/** @typedef {import('../../scripts/lib/world-event-schema.mjs').WorldEventOverride} WorldEvent */

const placeLabelBySlug = new Map();

for (const spot of travelSpotsList ?? []) {
  const slug = String(spot.slug || '').trim().toLowerCase();
  if (!slug) continue;
  placeLabelBySlug.set(slug, {
    name: spot.name || '',
    name_en: spot.name_en || '',
    country: spot.country || '',
    country_en: spot.country_en || '',
  });
}

const eventsById = new Map();
const eventsBySlug = new Map();

for (const event of worldEventsData.events ?? []) {
  const eventId = String(event.id || '').trim();
  if (eventId) {
    eventsById.set(eventId, event);
  }
  const slug = String(event.slug || '').trim().toLowerCase();
  if (!slug) continue;
  const list = eventsBySlug.get(slug) ?? [];
  list.push(event);
  eventsBySlug.set(slug, list);
}

for (const [slug, list] of eventsBySlug) {
  list.sort(compareWorldEventsForList);
  eventsBySlug.set(slug, list);
}

/**
 * @param {string | null | undefined} eventId
 * @returns {WorldEvent | null}
 */
export function getWorldEventById(eventId) {
  const key = String(eventId || '').trim();
  if (!key) return null;
  return eventsById.get(key) ?? null;
}

/**
 * @param {string | null | undefined} slug
 * @returns {WorldEvent[]}
 */
export function getWorldEventsForSlug(slug) {
  const key = String(slug || '').trim().toLowerCase();
  if (!key) return [];
  const list = eventsBySlug.get(key) ?? [];
  return filterWorldEventsForHub(list);
}

/**
 * @param {WorldEvent} event
 * @param {string} [locale]
 */
export function getWorldEventTitle(event, locale = 'ko') {
  if (!event) return '';
  if (locale === 'en' && event.titleEn) return event.titleEn;
  return event.title || event.titleEn || '';
}

/**
 * @param {string} [locale]
 */
function isEnLocale(locale) {
  return locale === 'en';
}

/**
 * @param {WorldEvent} event
 * @param {string} [locale]
 */
export function getWorldEventDetailOverview(event, locale = 'ko') {
  if (!event) return '';
  if (isEnLocale(locale)) {
    return event.detailOverviewEn ? String(event.detailOverviewEn).trim() : '';
  }
  return event.detailOverview ? String(event.detailOverview).trim() : '';
}

/**
 * @param {WorldEvent} event
 * @param {string} [locale]
 * @returns {string[]}
 */
export function getWorldEventHighlights(event, locale = 'ko') {
  if (!event) return [];
  if (isEnLocale(locale)) {
    if (!Array.isArray(event.highlightsEn) || event.highlightsEn.length === 0) return [];
    return event.highlightsEn.map((item) => String(item).trim()).filter(Boolean);
  }
  if (!Array.isArray(event.highlights)) return [];
  return event.highlights.map((item) => String(item).trim()).filter(Boolean);
}

/**
 * @param {WorldEvent} event
 * @param {string} [locale]
 */
export function getWorldEventRecurrenceNote(event, locale = 'ko') {
  if (!event) return '';
  if (isEnLocale(locale)) {
    return event.recurrenceNoteEn ? String(event.recurrenceNoteEn).trim() : '';
  }
  return event.recurrenceNote ? String(event.recurrenceNote).trim() : '';
}

/**
 * @param {WorldEvent} event
 * @param {string} [locale]
 */
export function getWorldEventBookingHints(event, locale = 'ko') {
  if (!event?.bookingHints || isEnLocale(locale)) return '';
  return String(event.bookingHints).trim();
}

/**
 * @param {WorldEvent} event
 * @param {string} [locale]
 */
export function getWorldEventStayAreaDoHere(area, locale = 'ko') {
  if (!area || typeof area !== 'object') return [];
  const list = isEnLocale(locale) ? area.doHereEn : area.doHere;
  if (!Array.isArray(list)) return [];
  return list.map((line) => String(line).trim()).filter(Boolean);
}

export function getWorldEventStayAreas(event, locale = 'ko') {
  if (!Array.isArray(event?.stayAreas)) return [];
  return event.stayAreas
    .map((area) => {
      if (isEnLocale(locale)) {
        const name = String(area.nameEn || '').trim();
        if (!name) return null;
        const note = area.noteEn != null ? String(area.noteEn).trim() : undefined;
        const doHere = getWorldEventStayAreaDoHere(area, locale);
        return {
          ...area,
          name,
          ...(note ? { note } : {}),
          ...(doHere.length ? { doHere } : {}),
        };
      }
      const name = String(area.name || '').trim();
      const note = area.note != null ? String(area.note).trim() : undefined;
      const doHere = getWorldEventStayAreaDoHere(area, locale);
      return {
        ...area,
        name,
        ...(note ? { note } : {}),
        ...(doHere.length ? { doHere } : {}),
      };
    })
    .filter(Boolean);
}

/**
 * @param {string} ymd
 * @param {string} [locale]
 */
export function formatWorldEventYmd(ymd, locale = 'ko') {
  const raw = String(ymd || '').trim();
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  if (!m) return raw;
  const date = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0, 0);
  if (Number.isNaN(date.getTime())) return raw;
  return date.toLocaleDateString(locale === 'en' ? 'en-US' : 'ko-KR', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

/**
 * @param {WorldEvent} event
 * @param {string} [locale]
 */
export function formatWorldEventDateRange(event, locale = 'ko') {
  if (!event) return '';
  const start = formatWorldEventYmd(event.startDate, locale);
  const end = formatWorldEventYmd(event.endDate, locale);
  if (!start) return '';
  if (!end || end === start) return start;
  return `${start} – ${end}`;
}

/** @returns {WorldEvent[]} */
export function getAllWorldEvents() {
  return [...(worldEventsData.events ?? [])].sort(compareWorldEventsForList);
}

/**
 * @param {string | null | undefined} slug
 * @param {string} [locale]
 */
export function getWorldEventPlaceLabel(slug, locale = 'ko') {
  const key = String(slug || '').trim().toLowerCase();
  const spot = placeLabelBySlug.get(key);
  if (!spot) return key;
  if (locale === 'en' && spot.name_en) return spot.name_en;
  return spot.name || spot.name_en || key;
}

/**
 * @param {string | null | undefined} slug
 * @param {string} [locale]
 */
export function getWorldEventPlaceMeta(slug, locale = 'ko') {
  const key = String(slug || '').trim().toLowerCase();
  const spot = placeLabelBySlug.get(key);
  if (!spot) {
    return { label: key, country: '' };
  }
  const country =
    locale === 'en' && spot.country_en ? spot.country_en : spot.country || '';
  return {
    label: getWorldEventPlaceLabel(key, locale),
    country,
  };
}

/**
 * MRT 숙소·항공 위젯용 location (slug → travelSpots-list).
 * @param {string | null | undefined} slug
 */
export function getWorldEventLocation(slug) {
  const key = String(slug || '').trim().toLowerCase();
  const spot = placeLabelBySlug.get(key);
  if (!spot) {
    return { slug: key, name: key, name_en: key, country: '' };
  }
  return {
    slug: key,
    name: spot.name || key,
    name_en: spot.name_en || spot.name || key,
    country: spot.country || '',
    country_en: spot.country_en || spot.country || '',
  };
}

/**
 * @param {WorldEvent} event
 * @returns {string | null}
 */
export function getWorldEventRegionId(event) {
  if (!event) return null;
  return resolveWorldEventHubRegionId(event.slug);
}

/**
 * @param {string | null | undefined} regionId — `all` or empty = 전체
 * @returns {WorldEvent[]}
 */
export function getWorldEventsForHubRegion(regionId, todayYmd = todayYmdKst()) {
  const events = [...filterWorldEventsForHub(worldEventsData.events ?? [], todayYmd)].sort((a, b) =>
    compareWorldEventsForHubList(a, b, todayYmd),
  );
  const key = String(regionId || '').trim();
  if (!key || key === 'all') return events;
  return events.filter((event) => getWorldEventRegionId(event) === key);
}
