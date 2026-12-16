import { isAppLocale, normalizeAppLocale } from '../../../i18n/constants.js';

export const EXPLORE_ENTRY_PATH = '/explore';

/**
 * Home → /explore 진입 시 locale 쿼리를 유지한다.
 * place assign 왕복 뒤 history `/explore` 복귀에서 언어가 바뀌지 않게 한다.
 */
export function buildExploreEntryTo(search = '', locale = 'ko') {
  const params = new URLSearchParams(String(search || '').replace(/^\?/, ''));
  const urlLang = params.get('lang');
  const effective = isAppLocale(urlLang) ? urlLang : normalizeAppLocale(locale);

  if (effective === 'en') {
    return { pathname: EXPLORE_ENTRY_PATH, search: '?lang=en' };
  }

  if (effective === 'ko' && (urlLang === 'ko' || !urlLang)) {
    return { pathname: EXPLORE_ENTRY_PATH, search: '?lang=ko' };
  }

  return EXPLORE_ENTRY_PATH;
}