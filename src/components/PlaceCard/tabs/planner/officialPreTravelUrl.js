import { resolveCountryEntryIso } from '../../../../data/countryEntryIso.js';
import {
  getOfficialVisaLinksForIso2,
  OFFICIAL_VISA_LINKS,
} from '../../../../data/countryEntryExtra.js';
import { getOfficialPreTravelBookingHostSet } from './officialBookingHosts.js';

/** 재판매·광고·OTA — 하위 도메인 포함 차단(출발 전 예매 전용, 안전·비자 가드와 분리) */
const BLOCKED_PRE_TRAVEL_BOOKING_HOST_SUFFIXES = [
  'trip.com',
  'getyourguide.com',
  'viator.com',
  'klook.com',
  'tripadvisor.com',
  'booking.com',
  'agoda.com',
  'expedia.com',
  'safaribookings.com',
  'ostrovok.ru',
  'sevensummitstreks.com',
];

/** @type {Set<string> | null} */
let officialVisaLinkHosts = null;

function getOfficialVisaLinkHosts() {
  if (!officialVisaLinkHosts) {
    officialVisaLinkHosts = new Set();
    for (const item of OFFICIAL_VISA_LINKS) {
      try {
        officialVisaLinkHosts.add(new URL(item.url).hostname.toLowerCase());
      } catch {
        // skip malformed SSOT entries
      }
    }
  }
  return officialVisaLinkHosts;
}

/**
 * @param {string | null | undefined} hostname
 */
export function isOfficialGovernmentHostname(hostname) {
  const host = String(hostname || '').toLowerCase().replace(/\.$/, '');
  if (!host) return false;
  if (host === 'travel-europe.europa.eu' || host.endsWith('.europa.eu')) return true;

  const parts = host.split('.');
  if (parts.length === 0) return false;

  const officialSecondLevel = new Set(['gov', 'go', 'govt', 'gouv', 'gob', 'gv']);
  const tld = parts[parts.length - 1];
  if (tld === 'gov') return true;

  if (
    parts.length >= 3
    && /^[a-z]{2}$/.test(tld)
    && officialSecondLevel.has(parts[parts.length - 2])
  ) {
    return true;
  }
  return false;
}

/**
 * @param {string} hostname
 */
function isBlockedPreTravelBookingHostname(hostname) {
  const host = String(hostname || '').toLowerCase().replace(/\.$/, '');
  if (!host) return true;
  for (const suffix of BLOCKED_PRE_TRAVEL_BOOKING_HOST_SUFFIXES) {
    const needle = suffix.toLowerCase();
    if (host === needle || host.endsWith(`.${needle}`)) return true;
  }
  return false;
}

/**
 * 출발 전 준비 항목 전용 — https, OTA 차단 우선, 정부·비자 SSOT, 검수 예매 호스트.
 * @param {string | null | undefined} rawUrl
 * @returns {string | null}
 */
export function resolveSafePreTravelBookingHref(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return null;
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:') return null;
  const host = parsed.hostname.toLowerCase();
  if (isBlockedPreTravelBookingHostname(host)) return null;
  if (isOfficialGovernmentHostname(host) || getOfficialVisaLinkHosts().has(host)) {
    return parsed.href;
  }
  if (getOfficialPreTravelBookingHostSet().has(host)) {
    return parsed.href;
  }
  return null;
}

/**
 * pre_travel·비자 체크리스트용 — https + 공식 정부/기관 또는 OFFICIAL_VISA_LINKS 호스트만 허용.
 * @param {string | null | undefined} rawUrl
 * @returns {string | null}
 */
export function resolveSafeOfficialPreTravelHref(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return null;
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:') return null;
  const host = parsed.hostname.toLowerCase();
  if (isOfficialGovernmentHostname(host) || getOfficialVisaLinkHosts().has(host)) {
    return parsed.href;
  }
  return null;
}

/**
 * @param {{ slug?: string | null, country?: string | null, countryEn?: string | null }} input
 * @returns {string | null}
 */
export function resolveOfficialVisaDestinationIso2({ slug, country, countryEn } = {}) {
  const resolution = resolveCountryEntryIso({ slug, country, countryEn });
  if (!resolution?.iso2) return null;
  return resolution.iso2;
}

/**
 * 목적지 국가(·특별행정구·속령) ISO2 기준 공식 비자 링크.
 * @param {{
 *   searchTarget?: string,
 *   advice?: string,
 *   slug?: string | null,
 *   country?: string | null,
 *   countryEn?: string | null,
 * }} params
 */
export function getOfficialVisaLinkItems({
  searchTarget: _searchTarget = '',
  advice: _advice = '',
  slug,
  country,
  countryEn,
} = {}) {
  const destinationIso2 = resolveOfficialVisaDestinationIso2({ slug, country, countryEn });
  return getOfficialVisaLinksForIso2(destinationIso2);
}