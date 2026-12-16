/** English UI: Korean search-result headings become English. Korean UI keeps the source title. */
export function localizeExploreResultTitle(title, query, t, language) {
  const raw = String(title || '').trim();
  const lang = String(language || '').toLowerCase();
  if (!lang.startsWith('en') || !/[가-힣]/.test(raw)) return raw;
  const q = String(query || '').trim();
  if (/도시와 명소|도시·명소/.test(raw)) {
    return t('home.explore.resultPickCitySpot', { query: q });
  }
  if (/지역을 선택/.test(raw)) {
    return t('home.explore.resultPickRegion', { query: q });
  }
  if (/어울리는 여행지/.test(raw)) {
    return t('home.explore.resultMatchingTrips', { query: q });
  }
  if (/원하는 장소/.test(raw) || /검색 결과/.test(raw)) {
    return t('home.explore.resultPickPlace', { query: q });
  }
  return t('home.explore.disambiguationTitle');
}
