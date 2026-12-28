/** Gateo rollout flags — `VITE_GATEO_*` env, value `'1'` enables. Default off in prod.
 *  `VITE_GATEO_SITE_SEARCH` is `'1'` on production (live site search + explore festival hits ship on merge).
 *  Exception: `VITE_GATEO_LIGHTBOX_HISTORY` defaults on for the place gallery.
 *  Set `0` to disable that step only. Festival lightbox history stays on (#531).
 */

import { readStaticViteEnv } from './readStaticViteEnv.js';

export const GATEO_ENV_FLAG_NAMES = {
  POI_COUNTY_SLUG_SEARCH: 'VITE_GATEO_POI_COUNTY_SLUG_SEARCH',
  PLACE_CROSSLINK: 'VITE_GATEO_PLACE_CROSSLINK',
  SITE_SEARCH: 'VITE_GATEO_SITE_SEARCH',
  /** Regional “all site assets” bundles under search (PR-A+). Requires SITE_SEARCH. Default off. */
  SITE_SEARCH_ALL_ASSETS: 'VITE_GATEO_SITE_SEARCH_ALL_ASSETS',
  FESTIVAL_DATE_CHIP: 'VITE_GATEO_FESTIVAL_DATE_CHIP',
  LOGBOOK_REVIEW_HUB: 'VITE_GATEO_LOGBOOK_REVIEW_HUB',
  LOGBOOK_REVIEW_FILTER: 'VITE_GATEO_LOGBOOK_REVIEW_FILTER',
  REVIEW_DEEPLINK: 'VITE_GATEO_REVIEW_DEEPLINK',
  PHOTO_CREDIT: 'VITE_GATEO_PHOTO_CREDIT',
  LIGHTBOX_HISTORY: 'VITE_GATEO_LIGHTBOX_HISTORY',
  LOCAL_INFO_ROLLOUT: 'VITE_GATEO_LOCAL_INFO_ROLLOUT',
  FESTIVAL_ROAD: 'VITE_GATEO_FESTIVAL_ROAD',
  NEARBY_CARDS: 'VITE_GATEO_NEARBY_CARDS',
  KOGL_REELS: 'VITE_GATEO_KOGL_REELS',
  SCENIC_PLACE_LINKS: 'VITE_GATEO_SCENIC_PLACE_LINKS',
  PLACE_WORLD_EVENTS_TAB: 'VITE_GATEO_PLACE_WORLD_EVENTS_TAB',
  /** Explore Enter panel matches autocomplete groups (hub exact). Default on; `0`/`false`/`off` disables. */
  EXPLORE_SEARCH_SUBMIT_PARITY: 'VITE_GATEO_EXPLORE_SEARCH_SUBMIT_PARITY',
  /** Desktop (lg+) — move gallery #facts/#stories into left overview scroll. Default off. */
  PLACE_DESKTOP_LEFT_INFO: 'VITE_GATEO_PLACE_DESKTOP_LEFT_INFO',
  /** Gallery overview — TourAPI / place_chat_intro hydrate when hub desc is synthetic. Default on. */
  PLACE_GALLERY_OVERVIEW_FALLBACK: 'VITE_GATEO_PLACE_GALLERY_OVERVIEW_FALLBACK',
  /** MOONi scoped last-chat + verified festival list replies. Default on; `0`/`false`/`off` disables. */
  MOONI_SCOPED_FESTIVAL: 'VITE_GATEO_MOONI_SCOPED_FESTIVAL',
  /** Festival «가는 법» city input. Default on. Only `"0"` restores the old chip row. */
  MOONI_ORIGIN_INPUT: 'VITE_GATEO_MOONI_ORIGIN_INPUT',
  /** Explore choseong suggestions. Default on. Only `"0"` keeps the pre-choseong matcher. */
  EXPLORE_CHOSEONG: 'VITE_GATEO_EXPLORE_CHOSEONG',
  /** Explore page v2 (step 2+). Default off. Monthly picks row is code default ON and ignores this flag. */
  EXPLORE_V2: 'VITE_GATEO_EXPLORE_V2',
  /** SSOT 실문장 desc도 place_chat_intro로 요약 칸 표시. 기본 off. */
  PLACE_INTRO_OVER_SSOT: 'VITE_GATEO_PLACE_INTRO_OVER_SSOT',
  /** Globe home 「지금 볼 거리」 card. Default on; `"0"`/`false`/`off` disables. */
  HOME_WATCH_CARD: 'VITE_GATEO_HOME_WATCH_CARD',
  /** Last home-watch slot becomes a /reels poster. Default off. */
  SELF_REELS: 'VITE_GATEO_SELF_REELS',
  /** /social card list. Default off. `?social_links=1` previews the same screen. */
  SOCIAL_LINKS: 'VITE_GATEO_SOCIAL_LINKS',
  /** Full-screen /social reels player. Default off. `?social_reels=1` previews it. */
  SOCIAL_REELS: 'VITE_GATEO_SOCIAL_REELS',
  /** Reel heart likes. Default off. `?social_likes=1` previews it (with the reels player). */
  SOCIAL_LIKES: 'VITE_GATEO_SOCIAL_LIKES',
  /** Home watch card month title, next-month text switch, and lower placement. Default off. */
  HOME_MONTHLY_SWITCH: 'VITE_GATEO_HOME_MONTHLY_SWITCH',
  /** Explore monthly row — in-row month text switch (replaces dual sections). Default on; `0`/`false`/`off` disables. */
  EXPLORE_MONTHLY_PICKER: 'VITE_GATEO_EXPLORE_MONTHLY_PICKER',
  /** Overseas airport → lodging pickup row (MyRealTrip / Trip.com). Default off. */
  AIRPORT_PICKUP_LINKS: 'VITE_GATEO_AIRPORT_PICKUP_LINKS',
  /** Home globe fly-to intro. Default off. `?globe_intro=1` previews it. */
  GLOBE_INTRO: 'VITE_GATEO_GLOBE_INTRO',
  /** Place card / gallery / review — Google Maps directions CTA. Default off. `?place_directions=1` previews. */
  PLACE_DIRECTIONS: 'VITE_GATEO_PLACE_DIRECTIONS',
  /**
   * Place card «다녀온 이야기» horizontal review cards.
   * Vite bakes `1` for Vercel production/preview unless `0`/`false`/`off`.
   * Local/e2e: set `VITE_GATEO_PLACE_REVIEW_CARDS=1` or rely on default off.
   */
  PLACE_REVIEW_CARDS: 'VITE_GATEO_PLACE_REVIEW_CARDS',
  /**
   * LogBook «내 기록» replaces the feed/mine tab row.
   * Default off. Vite bakes `1` only for Vercel Preview (`VERCEL_ENV=preview`)
   * or a non-production `VITE_GATEO_LOGBOOK_MY_RECORDS=1` (local/e2e).
   */
  LOGBOOK_MY_RECORDS: 'VITE_GATEO_LOGBOOK_MY_RECORDS',
  /**
   * Home «축제 · 행사 · 명승 · 리뷰» expanded sitemap menu (5 groups).
   * Default off. Vite bakes `1` only for Vercel Preview or non-production `VITE_GATEO_SITEMAP_MENU=1`.
   */
  SITEMAP_MENU: 'VITE_GATEO_SITEMAP_MENU',
  /**
   * Session trip window (stay dates/guests) across reload and place navigation.
   * Default off. Vite bakes `1` only for Vercel Preview or non-production `VITE_GATEO_TRIP_WINDOW_PERSIST=1`.
   */
  TRIP_WINDOW_PERSIST: 'VITE_GATEO_TRIP_WINDOW_PERSIST',
  /**
   * Place card / planner / summary partner `booking_click` GA4 (extends festival event).
   * Default off. Vite bakes `1` only for Vercel Preview or non-production `VITE_GATEO_PLACE_BOOKING_CLICK=1`.
   */
  PLACE_BOOKING_CLICK: 'VITE_GATEO_PLACE_BOOKING_CLICK',
  /** «같이 갈 사람에게 보내기» on festival detail and place pages. Default off. */
  SHARE_TO_FRIEND: 'VITE_GATEO_SHARE_TO_FRIEND',
  /**
   * Place page floating toolbar (share · logbook · distance · home · ⋯).
   * Vite bakes `1` for Vercel production/preview unless `0`/`false`/`off`.
   * Local/e2e: set `VITE_GATEO_FLOATING_TOOLBAR=1` or rely on default off.
   */
  FLOATING_TOOLBAR: 'VITE_GATEO_FLOATING_TOOLBAR',
  /**
   * Place gallery home order, booking core, and «예약 ↓».
   * Vite bakes `1` for Vercel production/preview unless `0`/`false`/`off`.
   * Local/e2e: set `VITE_GATEO_PLACE_ONEPAGE=1` or rely on default off.
   */
  PLACE_ONEPAGE: 'VITE_GATEO_PLACE_ONEPAGE',
  /**
   * Explore typo line («가미코치로 찾으셨나요?») via one search_intent call.
   * Default off. Set `VITE_GATEO_SEARCH_TYPO_SUGGEST=1` for preview/e2e.
   */
  SEARCH_TYPO_SUGGEST: 'VITE_GATEO_SEARCH_TYPO_SUGGEST',
};

/**
 * Static `import.meta.env.NAME` reads. Dynamic key access makes Vite inline the
 * whole env object (including Vercel `VITE_VERCEL_*`).
 * `?? globalThis.__VITE_ENV__` stays call-time so node tests can toggle flags.
 */
const GATEO_VITE_ENV_READERS = {
  VITE_GATEO_POI_COUNTY_SLUG_SEARCH: () => import.meta.env.VITE_GATEO_POI_COUNTY_SLUG_SEARCH,
  VITE_GATEO_PLACE_CROSSLINK: () => import.meta.env.VITE_GATEO_PLACE_CROSSLINK,
  VITE_GATEO_SITE_SEARCH: () => import.meta.env.VITE_GATEO_SITE_SEARCH,
  VITE_GATEO_SITE_SEARCH_ALL_ASSETS: () => import.meta.env.VITE_GATEO_SITE_SEARCH_ALL_ASSETS,
  VITE_GATEO_FESTIVAL_DATE_CHIP: () => import.meta.env.VITE_GATEO_FESTIVAL_DATE_CHIP,
  VITE_GATEO_LOGBOOK_REVIEW_HUB: () => import.meta.env.VITE_GATEO_LOGBOOK_REVIEW_HUB,
  VITE_GATEO_LOGBOOK_REVIEW_FILTER: () => import.meta.env.VITE_GATEO_LOGBOOK_REVIEW_FILTER,
  VITE_GATEO_REVIEW_DEEPLINK: () => import.meta.env.VITE_GATEO_REVIEW_DEEPLINK,
  VITE_GATEO_PHOTO_CREDIT: () => import.meta.env.VITE_GATEO_PHOTO_CREDIT,
  VITE_GATEO_LIGHTBOX_HISTORY: () => import.meta.env.VITE_GATEO_LIGHTBOX_HISTORY,
  VITE_GATEO_LOCAL_INFO_ROLLOUT: () => import.meta.env.VITE_GATEO_LOCAL_INFO_ROLLOUT,
  VITE_GATEO_FESTIVAL_ROAD: () => import.meta.env.VITE_GATEO_FESTIVAL_ROAD,
  VITE_GATEO_NEARBY_CARDS: () => import.meta.env.VITE_GATEO_NEARBY_CARDS,
  VITE_GATEO_KOGL_REELS: () => import.meta.env.VITE_GATEO_KOGL_REELS,
  VITE_GATEO_SCENIC_PLACE_LINKS: () => import.meta.env.VITE_GATEO_SCENIC_PLACE_LINKS,
  VITE_GATEO_PLACE_WORLD_EVENTS_TAB: () => import.meta.env.VITE_GATEO_PLACE_WORLD_EVENTS_TAB,
  VITE_GATEO_EXPLORE_SEARCH_SUBMIT_PARITY: () => import.meta.env.VITE_GATEO_EXPLORE_SEARCH_SUBMIT_PARITY,
  VITE_GATEO_PLACE_DESKTOP_LEFT_INFO: () => import.meta.env.VITE_GATEO_PLACE_DESKTOP_LEFT_INFO,
  VITE_GATEO_PLACE_GALLERY_OVERVIEW_FALLBACK: () => import.meta.env.VITE_GATEO_PLACE_GALLERY_OVERVIEW_FALLBACK,
  VITE_GATEO_MOONI_SCOPED_FESTIVAL: () => import.meta.env.VITE_GATEO_MOONI_SCOPED_FESTIVAL,
  VITE_GATEO_MOONI_ORIGIN_INPUT: () => import.meta.env.VITE_GATEO_MOONI_ORIGIN_INPUT,
  VITE_GATEO_EXPLORE_CHOSEONG: () => import.meta.env.VITE_GATEO_EXPLORE_CHOSEONG,
  VITE_GATEO_EXPLORE_V2: () => import.meta.env.VITE_GATEO_EXPLORE_V2,
  VITE_GATEO_PLACE_INTRO_OVER_SSOT: () => import.meta.env.VITE_GATEO_PLACE_INTRO_OVER_SSOT,
  VITE_GATEO_HOME_WATCH_CARD: () => import.meta.env.VITE_GATEO_HOME_WATCH_CARD,
  VITE_GATEO_SELF_REELS: () => import.meta.env.VITE_GATEO_SELF_REELS,
  VITE_GATEO_SOCIAL_LINKS: () => import.meta.env.VITE_GATEO_SOCIAL_LINKS,
  VITE_GATEO_SOCIAL_REELS: () => import.meta.env.VITE_GATEO_SOCIAL_REELS,
  VITE_GATEO_SOCIAL_LIKES: () => import.meta.env.VITE_GATEO_SOCIAL_LIKES,
  VITE_GATEO_HOME_MONTHLY_SWITCH: () => import.meta.env.VITE_GATEO_HOME_MONTHLY_SWITCH,
  VITE_GATEO_EXPLORE_MONTHLY_PICKER: () => import.meta.env.VITE_GATEO_EXPLORE_MONTHLY_PICKER,
  VITE_GATEO_AIRPORT_PICKUP_LINKS: () => import.meta.env.VITE_GATEO_AIRPORT_PICKUP_LINKS,
  VITE_GATEO_GLOBE_INTRO: () => import.meta.env.VITE_GATEO_GLOBE_INTRO,
  VITE_GATEO_PLACE_DIRECTIONS: () => import.meta.env.VITE_GATEO_PLACE_DIRECTIONS,
  VITE_GATEO_PLACE_REVIEW_CARDS: () => import.meta.env.VITE_GATEO_PLACE_REVIEW_CARDS,
  VITE_GATEO_LOGBOOK_MY_RECORDS: () => import.meta.env.VITE_GATEO_LOGBOOK_MY_RECORDS,
  VITE_GATEO_SITEMAP_MENU: () => import.meta.env.VITE_GATEO_SITEMAP_MENU,
  VITE_GATEO_TRIP_WINDOW_PERSIST: () => import.meta.env.VITE_GATEO_TRIP_WINDOW_PERSIST,
  VITE_GATEO_PLACE_BOOKING_CLICK: () => import.meta.env.VITE_GATEO_PLACE_BOOKING_CLICK,
  VITE_GATEO_SHARE_TO_FRIEND: () => import.meta.env.VITE_GATEO_SHARE_TO_FRIEND,
  VITE_GATEO_FLOATING_TOOLBAR: () => import.meta.env.VITE_GATEO_FLOATING_TOOLBAR,
  VITE_GATEO_PLACE_ONEPAGE: () => import.meta.env.VITE_GATEO_PLACE_ONEPAGE,
  VITE_GATEO_SEARCH_TYPO_SUGGEST: () => import.meta.env.VITE_GATEO_SEARCH_TYPO_SUGGEST,
};

/** @param {string} name */
function readRawGateoEnv(name) {
  const read = GATEO_VITE_ENV_READERS[name];
  const fromMeta = read ? readStaticViteEnv(read) : undefined;
  return fromMeta ?? globalThis.__VITE_ENV__?.[name];
}

/** @param {string} name */
export function readGateoEnvFlag(name) {
  const raw = readRawGateoEnv(name);
  const normalized = String(raw ?? '').trim().toLowerCase();
  if (!normalized || normalized === '0' || normalized === 'false' || normalized === 'off') {
    return false;
  }
  return normalized === '1' || normalized === 'true' || normalized === 'yes';
}

export function isGateoPoiCountySlugSearchFixEnabled() {
  return readGateoEnvFlag(GATEO_ENV_FLAG_NAMES.POI_COUNTY_SLUG_SEARCH);
}

export function isGateoPlaceCrosslinkEnabled() {
  return readGateoEnvFlag(GATEO_ENV_FLAG_NAMES.PLACE_CROSSLINK);
}

export function isGateoSiteSearchEnabled() {
  return readGateoEnvFlag(GATEO_ENV_FLAG_NAMES.SITE_SEARCH);
}

export function isGateoSiteSearchAllAssetsEnabled() {
  return readGateoEnvFlag(GATEO_ENV_FLAG_NAMES.SITE_SEARCH_ALL_ASSETS);
}

export function isGateoFestivalDateChipEnabled() {
  return readGateoEnvFlag(GATEO_ENV_FLAG_NAMES.FESTIVAL_DATE_CHIP);
}

export function isGateoLogbookReviewHubEnabled() {
  return readGateoEnvFlag(GATEO_ENV_FLAG_NAMES.LOGBOOK_REVIEW_HUB);
}

export function isGateoLogbookReviewFilterEnabled() {
  return readGateoEnvFlag(GATEO_ENV_FLAG_NAMES.LOGBOOK_REVIEW_FILTER);
}

export function isGateoReviewDeeplinkEnabled() {
  return readGateoEnvFlag(GATEO_ENV_FLAG_NAMES.REVIEW_DEEPLINK);
}

export function isGateoPhotoCreditEnabled() {
  return readGateoEnvFlag(GATEO_ENV_FLAG_NAMES.PHOTO_CREDIT);
}

/** Place gallery. Unset defaults on. `0`, `false`, and `off` disable the step. */
export function isGateoLightboxHistoryEnabled() {
  const name = GATEO_ENV_FLAG_NAMES.LIGHTBOX_HISTORY;
  const raw = readRawGateoEnv(name);
  if (raw == null || String(raw).trim() === '') return true;
  const value = String(raw).trim().toLowerCase();
  return value !== '0' && value !== 'false' && value !== 'off';
}

/** Festival passes `always` so flag `0` cannot drop the sheet's lightbox step (#531). */
export function resolveLightboxHistoryEnabled(always = false) {
  return always === true || isGateoLightboxHistoryEnabled();
}

/** Extra local-info places. Cairo stays on when this is off. */
export function isGateoLocalInfoRolloutEnabled() {
  // Unset defaults on; `0`/`false`/`off` kill switch.
  const name = GATEO_ENV_FLAG_NAMES.LOCAL_INFO_ROLLOUT;
  const raw = readRawGateoEnv(name);
  if (raw == null || String(raw).trim() === '') return true;
  const value = String(raw).trim().toLowerCase();
  return value !== '0' && value !== 'false' && value !== 'off';
}

/** Festival road draft inside festival detail. Default off. */
export function isGateoFestivalRoadEnabled() {
  return readGateoEnvFlag(GATEO_ENV_FLAG_NAMES.FESTIVAL_ROAD);
}

/** Festival nearby sights/food 2-column cards. Default on; `0` / `false` / `off` disables. */
export function isGateoNearbyCardsEnabled() {
  // Unset defaults on; `0`/`false`/`off` kill switch.
  const name = GATEO_ENV_FLAG_NAMES.NEARBY_CARDS;
  const raw = readRawGateoEnv(name);
  if (raw == null || String(raw).trim() === '') return true;
  const value = String(raw).trim().toLowerCase();
  return value !== '0' && value !== 'false' && value !== 'off';
}

/** Globe home KOGL reels section. Default off. */
export function isGateoKoglReelsEnabled() {
  return readGateoEnvFlag(GATEO_ENV_FLAG_NAMES.KOGL_REELS);
}

/** Scenic modal place-card CTA, hub regional grid, SSOT scenic gallery fallback. Unset defaults on; `0`/`false`/`off` disables. */
export function isGateoScenicPlaceLinksEnabled() {
  const name = GATEO_ENV_FLAG_NAMES.SCENIC_PLACE_LINKS;
  const raw = readRawGateoEnv(name);
  if (raw == null || String(raw).trim() === '') return true;
  const value = String(raw).trim().toLowerCase();
  return value !== '0' && value !== 'false' && value !== 'off';
}

/** PlaceCard / home summary — dedicated 「세계 행사」 tab instead of inline accordion. Default off. */
export function isGateoPlaceWorldEventsTabEnabled() {
  return readGateoEnvFlag(GATEO_ENV_FLAG_NAMES.PLACE_WORLD_EVENTS_TAB);
}

/** Hub-exact Enter + autocomplete normalize. Unset defaults on; `0`/`false`/`off` kill switch. */
export function isGateoExploreSearchSubmitParityEnabled() {
  const name = GATEO_ENV_FLAG_NAMES.EXPLORE_SEARCH_SUBMIT_PARITY;
  const raw = readRawGateoEnv(name);
  if (raw == null || String(raw).trim() === '') return true;
  const value = String(raw).trim().toLowerCase();
  if (value === '0' || value === 'false' || value === 'off') return false;
  return true;
}

/** /place/* desktop two-column — facts/stories in left overview panel (lg+). Default off. */
export function isGateoPlaceDesktopLeftInfoEnabled() {
  return readGateoEnvFlag(GATEO_ENV_FLAG_NAMES.PLACE_DESKTOP_LEFT_INFO);
}

/** Synthetic hub desc → Tour / place_chat_intro for gallery overview. Unset defaults on. */
export function isGateoPlaceGalleryOverviewFallbackEnabled() {
  const name = GATEO_ENV_FLAG_NAMES.PLACE_GALLERY_OVERVIEW_FALLBACK;
  const raw = readRawGateoEnv(name);
  if (raw == null || String(raw).trim() === '') return true;
  const value = String(raw).trim().toLowerCase();
  return value !== '0' && value !== 'false' && value !== 'off';
}

/** MOONi conversation scope keys + verified-festival reply polish. Unset defaults on. */
/** Explore v2 rollout. Default off; `'1'` enables preview UI. */
export function isGateoExploreV2Enabled() {
  return readGateoEnvFlag(GATEO_ENV_FLAG_NAMES.EXPLORE_V2);
}

/** travelSpots 실문장도 무니 intro로 요약 칸 교체. 기본 off. */
export function isGateoPlaceIntroOverSsotEnabled() {
  return readGateoEnvFlag(GATEO_ENV_FLAG_NAMES.PLACE_INTRO_OVER_SSOT);
}

export const HOME_WATCH_CARD_QUERY_PARAM = 'home_watch_card';

/** @param {string | null | undefined} search */
export function isHomeWatchCardQueryEnabled(search) {
  try {
    const value = new URLSearchParams(String(search || '').replace(/^\?/, '')).get(
      HOME_WATCH_CARD_QUERY_PARAM,
    );
    const normalized = String(value || '').trim().toLowerCase();
    return normalized === '1' || normalized === 'true' || normalized === 'yes';
  } catch {
    return false;
  }
}

/** @param {string | null | undefined} search */
export function isHomeWatchCardQueryDisabled(search) {
  try {
    const value = new URLSearchParams(String(search || '').replace(/^\?/, '')).get(
      HOME_WATCH_CARD_QUERY_PARAM,
    );
    const normalized = String(value || '').trim().toLowerCase();
    return normalized === '0' || normalized === 'false' || normalized === 'off';
  } catch {
    return false;
  }
}

function isHomeWatchCardEnvExplicitOff() {
  const name = GATEO_ENV_FLAG_NAMES.HOME_WATCH_CARD;
  const raw = readRawGateoEnv(name);
  const normalized = String(raw ?? '').trim().toLowerCase();
  return normalized === '0' || normalized === 'false' || normalized === 'off';
}

/** Globe home watch card. Default on. Env `"0"` disables; `?home_watch_card=0` hides when default on. */
export function isGateoHomeWatchCardEnabled() {
  if (isHomeWatchCardEnvExplicitOff()) {
    if (typeof window !== 'undefined') {
      try {
        if (isHomeWatchCardQueryEnabled(window.location.search)) return true;
      } catch {
        /* ignore */
      }
    }
    return false;
  }
  if (readGateoEnvFlag(GATEO_ENV_FLAG_NAMES.HOME_WATCH_CARD)) return true;
  if (typeof window !== 'undefined') {
    try {
      if (isHomeWatchCardQueryDisabled(window.location.search)) return false;
    } catch {
      /* ignore */
    }
  }
  return true;
}

/** Self-hosted reels poster on the home watch card. Default off. */
export function isGateoSelfReelsEnabled() {
  return readGateoEnvFlag(GATEO_ENV_FLAG_NAMES.SELF_REELS);
}

export const SOCIAL_LINKS_QUERY_PARAM = 'social_links';

/** @param {string | null | undefined} search */
export function isSocialLinksQueryEnabled(search) {
  try {
    const value = new URLSearchParams(String(search || '').replace(/^\?/, '')).get(
      SOCIAL_LINKS_QUERY_PARAM,
    );
    const normalized = String(value || '').trim().toLowerCase();
    return normalized === '1' || normalized === 'true' || normalized === 'yes';
  } catch {
    return false;
  }
}

/** Card page. Default off. Env `'1'` or `?social_links=1` turns it on. */
export function isGateoSocialLinksEnabled(search) {
  if (readGateoEnvFlag(GATEO_ENV_FLAG_NAMES.SOCIAL_LINKS)) return true;
  const source =
    search != null
      ? search
      : typeof window !== 'undefined'
        ? window.location.search
        : '';
  return isSocialLinksQueryEnabled(source);
}

export const SOCIAL_REELS_QUERY_PARAM = 'social_reels';

/** @param {string | null | undefined} search */
export function isSocialReelsQueryEnabled(search) {
  try {
    const value = new URLSearchParams(String(search || '').replace(/^\?/, '')).get(
      SOCIAL_REELS_QUERY_PARAM,
    );
    const normalized = String(value || '').trim().toLowerCase();
    return normalized === '1' || normalized === 'true' || normalized === 'yes';
  } catch {
    return false;
  }
}

/** On-site reels player. Default off. Env `'1'` or `?social_reels=1` turns it on. */
export function isGateoSocialReelsEnabled(search) {
  if (readGateoEnvFlag(GATEO_ENV_FLAG_NAMES.SOCIAL_REELS)) return true;
  const source =
    search != null
      ? search
      : typeof window !== 'undefined'
        ? window.location.search
        : '';
  return isSocialReelsQueryEnabled(source);
}

export const SOCIAL_LIKES_QUERY_PARAM = 'social_likes';

/** @param {string | null | undefined} search */
export function isSocialLikesQueryEnabled(search) {
  try {
    const value = new URLSearchParams(String(search || '').replace(/^\?/, '')).get(
      SOCIAL_LIKES_QUERY_PARAM,
    );
    const normalized = String(value || '').trim().toLowerCase();
    return normalized === '1' || normalized === 'true' || normalized === 'yes';
  } catch {
    return false;
  }
}

/** Reel likes. Default off. Env `'1'` or `?social_likes=1` turns the heart on. */
export function isGateoSocialLikesEnabled(search) {
  if (readGateoEnvFlag(GATEO_ENV_FLAG_NAMES.SOCIAL_LIKES)) return true;
  const source =
    search != null
      ? search
      : typeof window !== 'undefined'
        ? window.location.search
        : '';
  return isSocialLikesQueryEnabled(source);
}

export const HOME_MONTHLY_SWITCH_QUERY_PARAM = 'home_monthly_switch';

/** @param {string | null | undefined} search */
export function isHomeMonthlySwitchQueryEnabled(search) {
  try {
    const value = new URLSearchParams(String(search || '').replace(/^\?/, '')).get(
      HOME_MONTHLY_SWITCH_QUERY_PARAM,
    );
    const normalized = String(value || '').trim().toLowerCase();
    return normalized === '1' || normalized === 'true' || normalized === 'yes';
  } catch {
    return false;
  }
}

/** Month title, text switch, horizontal tiles, lower card. Default off. Query `1` previews it. */
export function isGateoHomeMonthlySwitchEnabled(search) {
  if (readGateoEnvFlag(GATEO_ENV_FLAG_NAMES.HOME_MONTHLY_SWITCH)) return true;
  const source =
    search != null
      ? search
      : typeof window !== 'undefined'
        ? window.location.search
        : '';
  return isHomeMonthlySwitchQueryEnabled(source);
}

export const EXPLORE_MONTHLY_PICKER_QUERY_PARAM = 'monthly_picker';

/** @param {string | null | undefined} search */
export function isExploreMonthlyPickerQueryEnabled(search) {
  try {
    const value = new URLSearchParams(String(search || '').replace(/^\?/, '')).get(
      EXPLORE_MONTHLY_PICKER_QUERY_PARAM,
    );
    const normalized = String(value || '').trim().toLowerCase();
    return normalized === '1' || normalized === 'true' || normalized === 'yes';
  } catch {
    return false;
  }
}

/** @param {string | null | undefined} search */
export function isExploreMonthlyPickerQueryDisabled(search) {
  try {
    const value = new URLSearchParams(String(search || '').replace(/^\?/, '')).get(
      EXPLORE_MONTHLY_PICKER_QUERY_PARAM,
    );
    const normalized = String(value || '').trim().toLowerCase();
    return normalized === '0' || normalized === 'false' || normalized === 'off';
  } catch {
    return false;
  }
}

function isExploreMonthlyPickerEnvExplicitOff() {
  const name = GATEO_ENV_FLAG_NAMES.EXPLORE_MONTHLY_PICKER;
  const raw = readRawGateoEnv(name);
  const normalized = String(raw ?? '').trim().toLowerCase();
  return normalized === '0' || normalized === 'false' || normalized === 'off';
}

/** Explore /explore monthly text picker. Default on. `?monthly_picker=0` or env `0` disables; env off + `?monthly_picker=1` previews. */
export function isGateoExploreMonthlyPickerEnabled(search) {
  const source =
    search != null
      ? search
      : typeof window !== 'undefined'
        ? window.location.search
        : '';
  if (isExploreMonthlyPickerEnvExplicitOff()) {
    return isExploreMonthlyPickerQueryEnabled(source);
  }
  if (readGateoEnvFlag(GATEO_ENV_FLAG_NAMES.EXPLORE_MONTHLY_PICKER)) return true;
  if (isExploreMonthlyPickerQueryDisabled(source)) return false;
  return true;
}

/** Airport pickup booking row on overseas arrival → lodging legs. Default off. */
export function isGateoAirportPickupLinksEnabled() {
  return readGateoEnvFlag(GATEO_ENV_FLAG_NAMES.AIRPORT_PICKUP_LINKS);
}

/** Home globe fly-in intro. Default off. Preview query lives in globeFlytoIntroGate. */
export function isGateoGlobeIntroEnabled() {
  return readGateoEnvFlag(GATEO_ENV_FLAG_NAMES.GLOBE_INTRO);
}

export const PLACE_DIRECTIONS_QUERY_PARAM = 'place_directions';

/** @param {string | null | undefined} search */
export function isPlaceDirectionsQueryEnabled(search) {
  try {
    const value = new URLSearchParams(String(search || '').replace(/^\?/, '')).get(
      PLACE_DIRECTIONS_QUERY_PARAM,
    );
    const normalized = String(value || '').trim().toLowerCase();
    return normalized === '1' || normalized === 'true' || normalized === 'yes';
  } catch {
    return false;
  }
}

/** Horizontal «다녀온 이야기» cards. Default off. Preview builds bake the flag on. */
export function isGateoPlaceReviewCardsEnabled() {
  return readGateoEnvFlag(GATEO_ENV_FLAG_NAMES.PLACE_REVIEW_CARDS);
}

/** LogBook «내 기록» merge. Default off. Preview builds bake the flag on. */
export function isGateoLogbookMyRecordsEnabled() {
  return readGateoEnvFlag(GATEO_ENV_FLAG_NAMES.LOGBOOK_MY_RECORDS);
}

/** Home sitemap quick links. Default off. Preview builds bake the flag on. */
export function isGateoSitemapMenuEnabled() {
  return readGateoEnvFlag(GATEO_ENV_FLAG_NAMES.SITEMAP_MENU);
}

/** Stay/flight booking condition session store. Default off. Preview builds bake the flag on. */
export function isGateoTripWindowPersistEnabled() {
  return readGateoEnvFlag(GATEO_ENV_FLAG_NAMES.TRIP_WINDOW_PERSIST);
}

/** Place partner outbound `booking_click`. Default off. Preview builds bake the flag on. */
export function isGateoPlaceBookingClickEnabled() {
  return readGateoEnvFlag(GATEO_ENV_FLAG_NAMES.PLACE_BOOKING_CLICK);
}

/** Share-to-friend button. Default off. Only `VITE_GATEO_SHARE_TO_FRIEND=1` enables it. */
export function isGateoShareToFriendEnabled() {
  return readGateoEnvFlag(GATEO_ENV_FLAG_NAMES.SHARE_TO_FRIEND);
}

/** Place floating toolbar. Vercel production/preview default on; local/e2e off unless `=1`. */
export function isGateoFloatingToolbarEnabled() {
  return readGateoEnvFlag(GATEO_ENV_FLAG_NAMES.FLOATING_TOOLBAR);
}

/** Place onepage gallery home. Vercel production/preview default on; local/e2e off unless `=1`. */
export function isGateoPlaceOnepageEnabled() {
  return readGateoEnvFlag(GATEO_ENV_FLAG_NAMES.PLACE_ONEPAGE);
}

/** Explore typo suggestion line. Default off. Only `VITE_GATEO_SEARCH_TYPO_SUGGEST=1` enables it. */
export function isSearchTypoSuggestEnabled() {
  return readGateoEnvFlag(GATEO_ENV_FLAG_NAMES.SEARCH_TYPO_SUGGEST);
}

/** Google Maps directions CTA on place surfaces. Default off. Env `'1'` or `?place_directions=1` enables. */
export function isGateoPlaceDirectionsEnabled(search) {
  if (readGateoEnvFlag(GATEO_ENV_FLAG_NAMES.PLACE_DIRECTIONS)) return true;
  const source =
    search != null
      ? search
      : typeof window !== 'undefined'
        ? window.location.search
        : '';
  return isPlaceDirectionsQueryEnabled(source);
}

/** Festival departure-city field. Unset is on. The string `"0"` is the only off switch. */
export function isGateoMooniOriginInputEnabled() {
  const name = GATEO_ENV_FLAG_NAMES.MOONI_ORIGIN_INPUT;
  const raw = readRawGateoEnv(name);
  return String(raw ?? '').trim() !== '0';
}

/** Explore choseong search. Unset is on. The string `"0"` is the only off switch. */
export function isGateoExploreChoseongEnabled() {
  const raw = readStaticViteEnv(() => import.meta.env.VITE_GATEO_EXPLORE_CHOSEONG);
  return String(raw ?? '').trim() !== '0';
}

export function isGateoMooniScopedFestivalEnabled() {
  const name = GATEO_ENV_FLAG_NAMES.MOONI_SCOPED_FESTIVAL;
  let meta;
  let metaThrew = false;
  try {
    meta = import.meta.env.VITE_GATEO_MOONI_SCOPED_FESTIVAL;
  } catch {
    metaThrew = true;
  }
  const globalEnv = globalThis.__VITE_ENV__;
  const hasGlobal = !!globalEnv && Object.prototype.hasOwnProperty.call(globalEnv, name);
  // Vite substitutes a missing static key with `undefined`. A set value is a string, including ''.
  // The node harness rewrites `import.meta.env` onto `__VITE_ENV__` (throw if that object was deleted).
  const hasMeta = !metaThrew && meta !== undefined;
  if (!hasMeta && !hasGlobal) return true;
  const raw = hasMeta ? meta : globalEnv[name];
  const value = String(raw ?? '').trim().toLowerCase();
  if (value === '1' || value === 'true' || value === 'on') return true;
  if (value === '' || value === '0' || value === 'false' || value === 'off') return false;
  return false;
}
