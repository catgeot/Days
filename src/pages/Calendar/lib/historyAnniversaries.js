import data from '../data/historyAnniversaries2027.json' with { type: 'json' };
import travelSpotsList from '../../Home/data/travelSpots-list.json' with { type: 'json' };

const placeBySlug = new Map(
  (travelSpotsList ?? []).map((spot) => [String(spot.slug || '').toLowerCase(), spot]),
);

/** @typedef {typeof data.items[0]} HistoryAnniversary */

const byId = new Map(data.items.map((item) => [item.id, item]));
const byDate = new Map();

for (const item of data.items) {
  const list = byDate.get(item.date) ?? [];
  list.push(item);
  byDate.set(item.date, list);
}

export function getHistoryAnniversaries() {
  return data.items;
}

/** @param {string} id */
export function getHistoryAnniversaryById(id) {
  return byId.get(id) ?? null;
}

const byBlogSlug = new Map(
  data.items
    .filter((item) => item.blogSlug)
    .map((item) => [String(item.blogSlug).toLowerCase(), item]),
);

/** @param {string | null | undefined} key id or blogSlug */
export function getHistoryAnniversaryByItemKey(key) {
  const raw = String(key || '').trim();
  if (!raw) return null;
  const byIdHit = byId.get(raw);
  if (byIdHit) return byIdHit;
  return byBlogSlug.get(raw.toLowerCase()) ?? null;
}

/** @param {string} isoDate */
export function getHistoryAnniversariesOnDate(isoDate) {
  return byDate.get(isoDate) ?? [];
}

/**
 * @param {HistoryAnniversary} item
 * @param {string} [locale]
 */
export function anniversaryDisplayTitle(item, locale = 'ko') {
  if (!item) return '';
  return locale === 'en' && item.titleEn ? item.titleEn : item.title;
}

/**
 * @param {HistoryAnniversary} item
 * @param {string} [locale]
 */
export function anniversaryPlaceLinkLabel(item, locale = 'ko') {
  const spot = placeBySlug.get(String(item.placeSlug || '').toLowerCase());
  if (spot) {
    const name = locale === 'en' && spot.name_en ? spot.name_en : spot.name;
    if (name) {
      return locale === 'en' ? `View ${name} travel spot` : `${name} 여행지 보기`;
    }
  }
  if (locale === 'en') return 'View travel spot';
  return `${item.city || item.country} 여행지 보기`;
}

/**
 * @param {HistoryAnniversary} item
 * @param {string} [locale]
 */
export function anniversaryLocationLine(item, locale = 'ko') {
  if (locale === 'en') {
    const spot = placeBySlug.get(String(item.placeSlug || '').toLowerCase());
    const country = spot?.country_en || item.country;
    const city = spot?.name_en || item.city;
    return [country, city].filter(Boolean).join(' · ');
  }
  return [item.country, item.city].filter(Boolean).join(' · ');
}

export { data as historyAnniversariesMeta };