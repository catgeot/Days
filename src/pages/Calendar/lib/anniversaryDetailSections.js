/** @typedef {import('./historyAnniversaries.js').HistoryAnniversary} HistoryAnniversary */

/**
 * @param {string} locale
 */
function isKoreanLocale(locale) {
  return locale === 'ko' || locale === 'ko-KR';
}

/**
 * Body text for one anniversary detail section. Non-Korean locales use English-only
 * fields — never Korean paragraph fallback.
 *
 * @param {HistoryAnniversary} item
 * @param {'historical' | 'meaning' | 'korea'} sectionId
 * @param {string} locale
 */
export function anniversaryDetailSectionBody(item, sectionId, locale) {
  if (!item) return '';
  if (isKoreanLocale(locale)) {
    if (sectionId === 'historical') return item.historicalBackground ?? '';
    if (sectionId === 'meaning') return item.todaysMeaning ?? '';
    if (sectionId === 'korea') return item.koreaReflection ?? '';
    return '';
  }
  if (sectionId === 'historical') return item.summaryEn ?? '';
  return '';
}

/**
 * Hide the whole section (heading included) when there is no displayable body.
 *
 * @param {string} body
 * @param {string} _locale
 */
export function shouldRenderAnniversaryDetailSection(body, _locale) {
  return String(body ?? '').trim().length > 0;
}

/**
 * @param {HistoryAnniversary} item
 * @param {string} locale
 * @param {{ historical: string, meaning: string, korea: string }} labels
 */
export function buildAnniversaryDetailSections(item, locale, labels) {
  const defs = [
    {
      id: 'historical',
      title: labels.historical,
      testId: 'anniversary-section-historical',
    },
    {
      id: 'meaning',
      title: labels.meaning,
      testId: 'anniversary-section-meaning',
    },
    {
      id: 'korea',
      title: labels.korea,
      testId: 'anniversary-section-korea',
    },
  ];

  return defs
    .map((section) => {
      const body = anniversaryDetailSectionBody(item, section.id, locale);
      return { ...section, body };
    })
    .filter((section) => shouldRenderAnniversaryDetailSection(section.body, locale));
}