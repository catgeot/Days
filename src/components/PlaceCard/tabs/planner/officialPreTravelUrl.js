import { resolveCountryEntryIso } from '../../../../data/countryEntryIso.js';
import { OFFICIAL_VISA_LINKS } from './constants.js';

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
 * @param {string[]} itemIso2List
 * @param {string} destinationIso2
 */
function officialLinkMatchesDestinationIso2(itemIso2List, destinationIso2) {
  return itemIso2List.includes(destinationIso2);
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
  if (!destinationIso2) {
    return [];
  }

  const foundOfficialLinks = [];

  for (const item of OFFICIAL_VISA_LINKS) {
    const isoList = Array.isArray(item.iso2) ? item.iso2 : [];
    if (!officialLinkMatchesDestinationIso2(isoList, destinationIso2)) {
      continue;
    }
    foundOfficialLinks.push(item);
  }

  return Array.from(new Map(foundOfficialLinks.map((entry) => [entry.label, entry])).values());
}