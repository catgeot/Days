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
 * OFFICIAL_VISA_LINKS 키워드 매칭 (getMultiLinks visa 분기와 동일).
 * @param {{ searchTarget?: string, advice?: string }} params
 */
export function getOfficialVisaLinkItems({ searchTarget = '', advice = '' } = {}) {
  const foundOfficialLinks = [];
  const target = String(searchTarget).toLowerCase();
  const adviceTarget = String(advice || '').toLowerCase();

  for (const item of OFFICIAL_VISA_LINKS) {
    if (
      item.label.includes('K-ETA')
      && !(target.includes('한국') || target.includes('대한민국') || target.includes('서울'))
    ) {
      continue;
    }

    const visaTypeKeyword = item.keywords[0].toLowerCase();
    const locationKeywords = item.keywords.slice(1).map((kw) => kw.toLowerCase());

    const isLocationMatched = item.keywords.some((kw) => {
      const kwLower = kw.toLowerCase();
      if (!target.includes(kwLower)) return false;
      if (kwLower === '인도' && target.includes('인도네시아')) return false;
      return true;
    });

    const isAdviceMatched = adviceTarget.includes(visaTypeKeyword)
      && locationKeywords.some((kw) => {
        const kwLower = kw.toLowerCase();
        if (!adviceTarget.includes(kwLower)) return false;
        if (kwLower === '인도' && adviceTarget.includes('인도네시아')) return false;
        return true;
      });

    if (isLocationMatched || isAdviceMatched) {
      foundOfficialLinks.push(item);
    }
  }

  return Array.from(new Map(foundOfficialLinks.map((entry) => [entry.label, entry])).values());
}