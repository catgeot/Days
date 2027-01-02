import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { splitPlaceOverview } from '../../src/components/PlaceCard/common/placeOverviewText.js';
import {
  getPlaceOverviewDescForDisplay,
  getLocalizedPlaceDesc,
  overviewTextIsKoreanOnly,
} from '../../src/pages/Home/lib/placeSeoText.js';
import { isSyntheticOrEmptyPlaceDesc, shouldUsePlaceGalleryReadonlyOverview } from '../../src/pages/Home/lib/placeDescText.js';
import { attractionToPlacePin, listCityAttractionHubs } from '../../src/pages/Home/lib/cityAttractionHubs.js';
import { isGateoPlaceGalleryOverviewFallbackEnabled } from '../../src/shared/gateoFeatureFlags.js';
import { resolveTourApiPlace } from '../../src/utils/tourApiMatch.js';
import {
  hydratePlaceGalleryOverview,
  resetPlaceGalleryOverviewCacheForTests,
} from '../../src/pages/Home/lib/hydratePlaceGalleryOverview.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

function gitDiffAgainstBaseBranch(paths) {
  const baseRef = process.env.GITHUB_BASE_REF
    ? `origin/${process.env.GITHUB_BASE_REF}`
    : 'origin/main';
  try {
    return execSync(`git diff ${baseRef} -- ${paths}`, { cwd: root, encoding: 'utf8' });
  } catch (err) {
    throw new Error(`Could not diff Home files against ${baseRef}: ${err?.message || err}`);
  }
}

test('gallery overview flag defaults on', () => {
  assert.equal(isGateoPlaceGalleryOverviewFallbackEnabled(), true);
  globalThis.__VITE_ENV__ = { VITE_GATEO_PLACE_GALLERY_OVERVIEW_FALLBACK: '0' };
  assert.equal(isGateoPlaceGalleryOverviewFallbackEnabled(), false);
  delete globalThis.__VITE_ENV__;
});

test('flag OFF — splitPlaceOverview uses getLocalizedPlaceDesc (EN hides hangul desc)', () => {
  globalThis.__VITE_ENV__ = { VITE_GATEO_PLACE_GALLERY_OVERVIEW_FALLBACK: '0' };
  const pin = {
    slug: 'gyeongbokgung-palace',
    name: '경복궁',
    desc: '조선 왕조의 법궁입니다.',
    placeChatIntroApplied: true,
  };
  assert.equal(getLocalizedPlaceDesc(pin, 'en'), '');
  assert.equal(splitPlaceOverview(pin, 'en').fixed, '');
  delete globalThis.__VITE_ENV__;
});

test('flag ON — splitPlaceOverview ignores Home ensure desc (readonly hydrate only)', () => {
  const pin = {
    slug: 'gyeongbokgung-palace',
    name: '경복궁',
    parentCity: '서울',
    uiPlace: true,
    desc: 'AI가 쓴 경복궁 영문 소개문입니다.',
    placeChatIntroApplied: true,
  };
  assert.equal(shouldUsePlaceGalleryReadonlyOverview(pin), true);
  assert.equal(splitPlaceOverview(pin, 'en').fixed, '');
  assert.equal(splitPlaceOverview(pin, 'ko').fixed, '');
});

test('Home gallery PR drift guard; MOONi session wiring line allowlist', () => {
  const galleryForbidden = [
    /hydratePlaceGalleryOverview/,
    /usePlaceGalleryOverviewHydration/,
    /shouldUsePlaceGalleryReadonlyOverview/,
    /fetchDomesticTourOverviewForLocation/,
    /splitPlaceOverview/,
    /getPlaceOverviewDescForDisplay/,
  ];

  /** Each changed line (+/-) must match one pattern (no broad MOONi keyword gate). */
  const handlersAllow = [
    /^[+-].*(exploreRegionalPlaceQuery|exploreKoreaTourTitleCandidates|buildKoreaTourTitleEnterDisambiguation|parseExploreSearchScope|parseBareKoreaExploreScope|tourTitleChoice|TourAPI 다건|EXPLORE_SEARCH|shouldSkipOverseas|KoreaDestinationFirstPass|effectiveExploreSearchQuery|filterRegionalExploreHits|regionalExploreMapboxOpts|parseKoreaRegionalExploreQuery|regionalScope|filteredRemote|allowAiTypo|treatAsMoodQuery|__noResults|explore-search-ai|firstPassHitToUiPlace|TourAPI|hybrid 실패|isDomesticKoreaLocation|originalQuery|rawLat|rawLng|getCoordinatesFromAddress|searchBoxForward|searchBoxTypesForQuery|pickEnterSuggestionMatches|buildHybridSearchSuggestions|buildLocalSearchSuggestions|ensureDisambiguation|Promise\.race|commitLocation|remoteHits|invokeGeminiTask|localChoices|hybridMatches|koreaRetry|searchMode|apiClient|attachSearchTypoNoResults|requireChoiceEnterNoPlaceHits|requireChoiceHybridSuggestions|searchIntentInvokedThisEnter|requireChoice|isCorrected|isFacilityQuery|shouldSkipGeocodeForMoodIntent|EXPLORE_SEARCH_HANGUL_RE|filteredRemote|regionalExploreMapboxOpts|query,|mode:|limit: 5|new Promise|setTimeout|reject)/,
    /^[+-]\s*\|\|$/,
    /^[+-]\s*\}\),$/,
    /^[+-]\s*\]\);$/,
    /^[+-]\s*import .*tripChatUtils/,
    /^[+-].*tripHasPersistedDialogue/,
    /^[+-].*mooniLastChatScopeInput/,
    /^[+-].*persistMooniFreshDraftSession/,
    /^[+-].*resolveMooniResumeTrip/,
    /^[+-]\s*import \{/,
    /^[+-]\s*\} from '\.\.\/lib\/exploreRegionalPlaceQuery\.js';/,
    /^[+-]\s*effectiveExploreSearchQuery,/,
    /^[+-]\s*filterRegionalExploreHits,/,
    /^[+-]\s*parseKoreaRegionalExploreQuery,/,
    /^[+-]\s*regionalExploreMapboxOpts,/,
    /^[+-].*regionalScope/,
    /^[+-].*filteredRemote/,
    /^[+-].*shouldSkipGeocodeForMoodIntent/,
    /^[+-]\s*resolveKoreaDestinationFirstPass,/,
    /^[+-].*resolveKoreaDestinationFirstPass/,
    /^[+-].*firstPassHitToUiPlace/,
    /^[+-].*EXPLORE_SEARCH_AI_TIMEOUT_MS/,
    /^[+-].*explore-search-ai-timeout/,
    /^[+-].*shouldSkipOverseasAiTypoForQuery/,
    /^[+-].*koreaFirstAsync/,
    /^[+-].*koreaRetry/,
    /^[+-].*__noResults/,
    /^[+-].*TourAPI 실패/,
    /^[+-].*AI 교정/,
    /^[+-].*allowAiTypo/,
    /^[+-].*hybridMatches/,
    /^[+-].*hybrid 실패/,
    /^[+-].*isDomesticKoreaLocation/,
    /^[+-].*const name_ko = String\(addressData\?\.name_ko/,
    /^[+-].*const domesticKo/,
    /^[+-].*isDomesticKoreaLocation\(\{ country: addressData/,
    /^[+-].*const cardName = domesticKo/,
    /^[+-].*name: cardName/,
    /^[+-].*moveToLocation\(lat, lng, cardName/,
    /^-\s*name: display_name/,
    /^-\s*moveToLocation\(lat, lng, display_name/,
    /^[+-].*source === 'geolocation'/,
    /^[+-].*EXPLORE_SEARCH_HANGUL_RE/,
    /^[+-]\s*function shouldSkipOverseasAiTypoForQuery/,
    /^[+-]\s*return \($/,
    /^[+-]\s*!isFacilityQuery\(query\)/,
    /^[+-]\s*if \($/,
    /^[+-]\s*shouldSkipOverseasAiTypoForQuery/,
    /^[+-]\s*!isDomesticKoreaLocation/,
    /^[+-]\s*country: candidate/,
    /^[+-]\s*country_en: candidate/,
    /^[+-]\s*lat: rawLat/,
    /^[+-]\s*lng: rawLng/,
    /^[+-]\s*\}\)$/,
    /^[+-]\s*\) \{$/,
    /^[+-].*getCoordinatesFromAddress\(effectiveExploreSearchQuery/,
    /^[+-].*searchBoxForward\(effectiveExploreSearchQuery/,
    /^[+-].*searchBoxTypesForQuery\(effectiveExploreSearchQuery/,
    /^[+-].*regionalExploreMapboxOpts\(parseKoreaRegionalExploreQuery/,
    /^[+-]\s*try \{$/,
    /^[+-]\s*\} catch \{$/,
    /^[+-].*TourAPI 실패/,
    /^[+-].*Promise\.race/,
    /^[+-]\s*return null;$/,
    /^[+-].*ensureDisambiguation/,
    /^[+-].*pickEnterSuggestionMatches/,
    /^[+-].*preferEnterFestivalSuggestion/,
    /^[+-].*pickEnterFestivalMatches/,
    /^[+-].*buildExploreSiteSearchHybridSuggestions/,
    /^[+-].*normalizeSearchSuggestions/,
    /^[+-].*hybridEnterSuggestions/,
    /^[+-].*festDirect/,
    /^[+-].*festMatches/,
    /^[+-].*normalized\.length/,
    /^[+-].*submitParity/,
    /^[+-].*showMooni/,
    /^[+-].*도시·명소·여행지/,
    /^[+-].*buildLocalSearchSuggestions/,
    /^[+-].*return \{ __noResults/,
    /^[+-]\s*if \(allowAiTypo\)/,
    /^[+-]\s*if \(koreaFirstAsync\)/,
    /^[+-]\s*if \(koreaRetry\)/,
    /^[+-]\s*if \(hybridMatches/,
    /^[+-]\s*if \(localChoices/,
    /^[+-]\s*if \(requireChoice\)/,
    /^[+-].*EXPLORE_SEARCH_HANGUL_RE\.test/,
    /^[+-].*resumeScope/,
    /^[+-].*mooniPlaceContext: boundSpot/,
    /^[+-].*boundPlaceLabel \? 'chat\.resume\.placeTrip'/,
    /^[+-].*chat\.resume\.(placeTrip|mooniTrip)/,
    /^[+-].*logCurationHandoff\(/,
    /^[+-].*setChatDraft\(/,
    /^[+-].*setActiveChatId\(/,
    /^[+-].*setInitialQuery\(/,
    /^[+-].*setIsChatOpen\(/,
    /^[+-].*setSavedTrips\(/,
    /^[+-].*setMooniPlaceContext/,
    /^[+-].*setMooniChatEntry/,
    /^[+-].*freshSession/,
    /^[+-].*isMooniRequest/,
    /^[+-].*isSameLocation/,
    /^[+-].*selectedLocation/,
    /^[+-].*targetLat/,
    /^[+-].*targetLng/,
    /^[+-].*locationName/,
    /^[+-].*boundSpot/,
    /^[+-].*boundPlaceLabel/,
    /^[+-].*placeTrip/,
    /^[+-].*shouldEnsurePlaceChatIntroForLocation/,
    /^[+-].*needsPlaceChatIntroHydration/,
    /^[+-].*buildPlaceChatIntroAppliedPatch/,
    /^[+-].*desc: summary/,
    /^[+-].*placeChatIntroApplied: true/,
    /^[+-].*is_hidden/,
    /^[+-].*destination ===/,
    /^[+-].*persona/,
    /^[+-].*category/,
    /^[+-].*existingId/,
    /^[+-].*resumedTrip/,
    /^[+-].*장소카드 boundSpot/,
    /^[+-].*\(t\)/,
    /^[+-].*\? /,
    /^[+-].*: 0;/,
    /^[+-].*return;/,
    /^[+-]\s*$/,
    /^[+-]\s*\}\s*$/,
    /^[+-]\s*\)\s*;?\s*$/,
    /^[+-]\s*\}\s*,\s*$/,
    /^[+-]\s*\}\);?\s*$/,
    /^[+-].*applyCanonicalPlaceIdentity/,
    /^[+-].*matchNearbyCatalogPlace/,
    /^[+-].*nearbyCatalog/,
    /^[+-].*resolveCanonicalPlace/,
    /^[+-].*finalizeUiPlacePin/,
    /^[+-]\s*lat,$/,
    /^[+-]\s*lng,$/,
    /^[+-]\s*label: cardName,$/,
    /^[+-]\s*nameKo: name_ko,$/,
    /^[+-]\s*nameEn: name_en,$/,
    /^[+-]\s*\}\);$/,
    /^[+-]\s*const slug = nearbyCatalog/,
    /^[+-]\s*const slug = formatUrlName\(name_en\)/,
    /^[+-]\s*name: nearbyCatalog/,
    /^[+-]\s*name_en: nearbyCatalog/,
    /^[+-]\s*name_ko: nearbyCatalog/,
    /^[+-]\s*country: nearbyCatalog/,
    /^[+-]\s*country_en: nearbyCatalog/,
    /^[+-]\s*display_name: nearbyCatalog/,
    /^[+-]\s*\.\.\.\(nearbyCatalog/,
    /^-\s*const slug = formatUrlName/,
    /^-\s*name: cardName/,
    /^-\s*name_en: name_en/,
    /^-\s*name_ko: addressData/,
    /^-\s*country: addressData/,
    /^-\s*country_en: addressData/,
    /^-\s*display_name: display_name/,
    /^-\s*\}, lat, lng\);/,
    /^[+-]\s*\}\), lat, lng\);/,

    /^[+-].*resolvePlaceChatIntroLocationAfterCountryHeal/,
    /^[+-].*scheduleHealThenIntro/,
    /^[+-].*scheduleUiPlaceHeal/,
    /^[+-].*scheduleIntroHydrate/,
    /^[+-].*return Promise\.resolve\(pin\)/,
    /^[+-].*return getAddressFromCoordinates\(lat, lng\)/,
    /^[+-].*if \(!address\) return pin;/,
    /^[+-].*if \(!healedCountry && !healedNameEn\) return pin;/,
    /^[+-]\s*const next = \{ \.\.\.pin \};$/,
    /^[+-]\s*if \(needsCountry && healedCountry\) \{$/,
    /^[+-]\s*next\.country = address\.country;$/,
    /^[+-]\s*next\.country_en = address\.country_en \|\| address\.country;$/,
    /^[+-]\s*const poiNameLocked = Boolean\($/,
    /^[+-]\s*pin\.poiAttraction \|\|$/,
    /^[+-]\s*pin\.parentCity \|\|$/,
    /^[+-]\s*pin\.kind === 'attraction' \|\|$/,
    /^[+-]\s*pin\.kind === 'poi' \|\|$/,
    /^[+-]\s*pin\.badge === '명소',$/,
    /^[+-]\s*if \(!isUrlSafeEnglishLabel\(pin\.name_en\) && healedNameEn && !poiNameLocked\) \{$/,
    /^[+-]\s*next\.name_en = healedNameEn;$/,
    /^[+-]\s*if \(!next\.slug \|\| isEphemeralSlug\(next\.slug\)\) \{$/,
    /^[+-]\s*next\.slug = formatUrlName\(healedNameEn\) \|\| next\.slug;$/,
    /^[+-]\s*const healedForIntro = prepareResolvedLocation\(next\);$/,
    /^[+-]\s*const merged = \{ \.\.\.prev \};$/,
    /^[+-]\s*merged\.country = address\.country;$/,
    /^[+-]\s*merged\.country_en = address\.country_en \|\| address\.country;$/,
    /^[+-]\s*const prevPoiLocked = Boolean\($/,
    /^[+-]\s*if \(stillNeedsName && healedNameEn && !prevPoiLocked\) \{$/,
    /^[+-]\s*merged\.name_en = healedNameEn;$/,
    /^[+-]\s*if \(!merged\.slug \|\| isEphemeralSlug\(merged\.slug\)\) \{$/,
    /^[+-]\s*merged\.slug = formatUrlName\(healedNameEn\) \|\| merged\.slug;$/,
    /^[+-]\s*const healed = prepareResolvedLocation\(merged\);$/,
    /^[+-]\s*return healedForIntro;$/,
    /^[+-]\s*\}\)\.catch\(\(\) => pin\);$/,
    /^[+-]\s*const healPromise = scheduleUiPlaceHeal\(pin\);$/,
    /^[+-]\s*const needsCountry =$/,
    /^[+-]\s*isPlaceholderCountry\(pin\?\.country\) \|\| isPlaceholderCountry\(pin\?\.country_en\);$/,
    /^[+-]\s*if \(!needsCountry\) \{$/,
    /^[+-]\s*scheduleIntroHydrate\(pin\);$/,
    /^[+-]\s*\.then\(\(ready\) => scheduleIntroHydrate\(ready \|\| pin\)\)$/,
    /^[+-]\s*\.catch\(\(\) => scheduleIntroHydrate\(pin\)\);$/,
    /^[+-]\s*scheduleHealThenIntro\((unified|finalLoc)\);$/,
    /^-\s*if \(!needsCountry && !needsLatinName\) return;$/,
    /^-\s*if \(!Number\.isFinite\(lat\) \|\| !Number\.isFinite\(lng\)\) return;$/,
    /^-\s*getAddressFromCoordinates\(lat, lng\)\.then\(\(address\) => \{$/,
    /^-\s*if \(!address\) return;$/,
    /^-\s*if \(!healedCountry && !healedNameEn\) return;$/,
    /^-\s*const next = \{ \.\.\.prev \};$/,
    /^-\s*next\.country = address\.country;$/,
    /^-\s*next\.country_en = address\.country_en \|\| address\.country;$/,
    /^-\s*const poiNameLocked = Boolean\($/,
    /^-\s*if \(stillNeedsName && healedNameEn && !poiNameLocked\) \{$/,
    /^-\s*next\.name_en = healedNameEn;$/,
    /^-\s*if \(!next\.slug \|\| isEphemeralSlug\(next\.slug\)\) \{$/,
    /^-\s*next\.slug = formatUrlName\(healedNameEn\) \|\| next\.slug;$/,
    /^-\s*const healed = prepareResolvedLocation\(next\);$/,
    /^-\s*\}\)\.catch\(\(\) => \{\}\);$/,
    /^-\s*scheduleUiPlaceHeal\((unified|finalLoc)\);$/,
    /^-\s*scheduleIntroHydrate\((unified|finalLoc)\);$/,
    /^[+-]\s*\};$/,
  ];

  const indexAllow = [
    /^[+-].*hideMapChromeToolbar/,
    /^[+-]\s*import \{/,
    /^[+-].*isLatinPlaceStatsSlug/,
    /^[+-].*isHangulPlaceStatsSlug/,
    /^[+-]\s*isLatinPlaceStatsSlug,$/,
    /^[+-].*placeCardOffset: false/,
    /^[+-].*SiteUpdateBanner/,
    /^[+-]\s*import .*tripChatUtils/,
    /^[+-].*resolveCoordinatePlaceIdentity/,
    /^[+-].*coordinatePlaceIdentity\.js/,
    /^[+-].*registeredPlace/,
    /^[+-]\s+name: /,
    /^[+-]\s+name_en: /,
    /^[+-]\s+country: /,
    /^[+-]\s+country_en: /,
    /^[+-]\s+desc: /,
    /^[+-].*subscribeAuthUser/,
    /^[+-].*supabase\.auth\.getUser/,
    /^[+-].*onAuthStateChange/,
    /^[+-].*subscription\.unsubscribe/,
    /^[+-].*mooniLastChatScopeInput/,
    /^[+-].*persistMooniFreshDraftSession/,
    /^[+-].*handleStartNewMooniChat/,
    /^[+-].*onStartNewChat=/,
    /^[+-].*persistMooniLastChatId/,
    /^[+-].*mooniPlaceContext/,
    /^[+-].*activeChatId/,
    /^[+-].*setActiveChatId/,
    /^[+-].*setInitialQuery/,
    /^[+-].*setChatDraft/,
    /^[+-].*setMooniPlaceContext/,
    /^[+-].*setSelectedLocation/,
    /^[+-].*handleClearMooniPlaceBinding/,
    /^[+-].*mooniChatEntry/,
    /^[+-].*mooniChatPlannerReturn/,
    /^[+-].*handleMooniPlannerHandoff/,
    /^[+-].*restoreMooniChatFromPlanner/,
    /^[+-].*mooniRestoreScrollTop/,
    /^[+-].*setMooniRestoreScrollTop/,
    /^[+-].*logoPanelOpenFocus/,
    /^[+-].*setLogoPanelOpenFocus/,
    /^[+-].*openMooniFromSitemapMenu/,
    /^[+-].*openLogoPanelWithFocus/,
    /^[+-].*closeLogoPanel/,
    /^[+-].*useHomeLogoPanelHistory/,
    /^[+-].*markLogoPanelRouteNavigation/,
    /^[+-].*logoPanelRouteNavigation/,
    /^[+-]\s*useHomeLogoPanelHistory\(isLogoPanelOpen, closeLogoPanel\);/,
    /^[+-]\s*useEffect\(\(\) => \{$/,
    /^[+-]\s*if \(!isLogoPanelOpen\) return undefined;$/,
    /^[+-]\s*const onKeyDown = \(event\) => \{$/,
    /^[+-]\s*if \(event\.key !== 'Escape' \|\| event\.isComposing\) return;$/,
    /^[+-]\s*event\.preventDefault\(\);$/,
    /^[+-]\s*event\.stopPropagation\(\);$/,
    /^[+-]\s*closeLogoPanel\(\);$/,
    /^[+-]\s*\};$/,
    /^[+-]\s*document\.addEventListener\('keydown', onKeyDown, true\);$/,
    /^[+-]\s*return \(\) => document\.removeEventListener\('keydown', onKeyDown, true\);$/,
    /^[+-]\s*\}, \[isLogoPanelOpen, closeLogoPanel\]\);$/,
    /^[+-].*sitemap_menu/,
    /^[+-].*onOpenLogoPanelFocus/,
    /^[+-].*onOpenMooniFromMenu/,
    /^[+-].*openFocus=\{logoPanelOpenFocus\}/,
    /^[+-].*placement: 'sitemap_menu'/,
    /^[+-].*entry: 'sitemap_menu'/,
    /^[+-].*trackMooniOpenIfRising/,
    /^[+-].*ui_lang: locale/,
    /^[+-]\s*\}, \[handleStartChat, isChatOpen, locale\]\);$/,
    /^[+-]\s*handleStartChat\('MOONi', \{ entry: 'sitemap_menu' \}\);$/,
    /^[+-]\s*setIsLogoPanelOpen\(true\);$/,
    /^[+-]\s*setIsLogoPanelOpen\(false\);$/,
    /^[+-]\s*setLogoPanelOpenFocus\(focus \|\| null\);$/,
    /^[+-]\s*setLogoPanelOpenFocus\(null\);$/,
    /^[+-]\s*onLogoClick=\{\(\) => openLogoPanelWithFocus\(null\)\}$/,
    /^[+-].*onPlannerHandoff/,
    /^[+-].*peekMooniChatPlannerReturn/,
    /^[+-].*consumeMooniChatPlannerReturn/,
    /^[+-].*setMooniChatPlannerReturn/,
    /^[+-].*MOONI_CHAT_RESTORE/,
    /^[+-].*MOONI_CHAT_RESTORE_EVENT/,
    /^[+-].*activePlaceSlug/,
    /^[+-].*plannerPath/,
    /^[+-].*scrollTop/,
    /^[+-].*consumePlaceOnepageSectionModalTracked/,
    /^[+-].*deeplink\.from/,
    /^[+-].*fromOnepage/,
    /^[+-].*alreadyTracked/,
    /^[+-].*buildServiceModalOpenEvent/,
    /^[+-].*pendingOpen\.(service|ref|slug)/,
    /^[+-].*from: 'deeplink'/,
    /^[+-].*from: fromOnepage/,
    /^[+-].*trackEvent\(ga\.name/,
    /^[+-]\s*\}\);?\s*$/,
    /^[+-].*onPop/,
    /^[+-].*onRestore/,
    /^[+-].*popstate/,
    /^[+-].*mooniEntry/,
    /^[+-].*setIsChatOpen\(true\)/,
    /^[+-].*bundle\./,
    /^[+-]\s*MOONI_CHAT_RESTORE_EVENT,/,
    /^[+-]\s*peekMooniChatPlannerReturn,/,
    /^[+-]\s*setMooniChatPlannerReturn,/,
    /^[+-]\s*consumeMooniChatPlannerReturn,/,
    /^[+-]\s*\} from '\.\/lib\/mooniChatPlannerReturn\.js';/,
    /^[+-].*mooniPlannerReturnImport/,
    /^[+-].*shared\/lib\/mooniChatPlannerReturn/,
    /^[+-].*destination === 'MOONi'/,
    /^[+-].*category/,
    /^[+-].*user\?\.id/,
    /^[+-]\s*import .*exploreMonthlyPicks/,
    /^[+-].*readExploreV2QueryParam/,
    /^[+-].*exploreV2QueryNoIndex/,
    /^[+-].*robotsNoIndex/,
    /^[+-].*routeLocation\.pathname\.startsWith\('\/explore'\)/,
    /^[+-].*routeLocation\.search/,
    /^[+-].*cachePlaceLocation/,
    /^[+-].*joseonRoyalTombsPromoCopy/,
    /^[+-].*joseonRoyalTombsSearch/,
    /^[+-].*enrichJoseonRoyalTombsPromoPin/,
    /^-\s*return enrichLocationWithRentalAirport/,
    /^-\s*enrichLocationWithRentalAirport\(/,
    /^-\s*healPlaceholderCountry\(/,
    /^-\s*mergeCanonicalTravelSpot\(/,
    /^\+\s*enrichJoseonRoyalTombsPromoPin\(/,
    /^\+\s*return enrichJoseonRoyalTombsPromoPin/,
    /^[+-]\s*\.\.\.target,/,
    /^[+-]\s*\.\.\.hydratedTarget,/,
    /^[+-]\s*\.\.\.pin,/,
    /^[+-]\s*\),$/,
    /^[+-]\s*\),\s*$/,
    /^[+-]\s+id: /,
    /^[+-]\s+type: /,
    /^[+-]\s+category: /,
    /^[+-]\s+id:$/,
    /^[+-]\s+targetPlace/,
    /^[+-]\s+\}\)\s*$/,
    /^-\s+\}\),\s*$/,
    /^-\s+\)\s*$/,
    /^[+-].*preserveSearchCoordUrl/,
    /^[+-].*focusTarget\?\.uiPlace/,
    /^[+-].*!preserveSearchCoordUrl/,
    /^[+-].*hydratedTarget/,
    /^[+-].*tourContentMatch/,
    /^[+-].*fetchKoreaTourAttractionById/,
    /^[+-].*tourAttractionToPoiSuggestion/,
    /^[+-].*koreaTourAttractions/,
    /^[+-].*koreaPoiTypeSearch/,
    /^[+-].*navigateToPlace/,
    /^[+-].*placeHref/,
    /^[+-].*location\.assign\(placeHref\)/,
    /^-\s*navigate\(`\/place\/\$\{param\}\$\{tabSuffix\}`\);$/,
    /^\+\s*const placeHref = `\/place\/\$\{param\}\$\{tabSuffix\}`;$/,
    /^\+\s*if \(routeLocation\.pathname\.startsWith\('\/explore'\) && typeof window !== 'undefined'\) \{$/,
    /^\+\s*routeLocation\.pathname,/,
    /^\+\s*if \(selectedFromSearch\?\.kind === 'festival' && selectedFromSearch\?\.festivalContentId\) \{$/,
    /^[+-].*routeLocation\.pathname\.startsWith\('\/explore'\)/,
    /^[+-].*openExploreHrefRoute/,
    /^[+-].*activateHrefSearchSuggestion/,
    /^[+-].*exploreSuggestionNavigateHref/,
    /^[+-].*fromSuggestionLink/,
    /^[+-].*shouldEnsurePlaceChatIntroForLocation/,
    /^[+-].*needsPlaceChatIntroHydration/,
    /^[+-].*buildPlaceChatIntroAppliedPatch/,
    /^[+-].*desc: summary/,
    /^[+-].*placeChatIntroApplied: true/,
    /^[+-].*selectedLocationRef\.current = next/,
    /^[+-]\s*const next = \{/,
    /^[+-]\s*return next;$/,
    /^[+-]\s*return \{$/,
    /^[+-].*place_chat_intro/,
    /^[+-].*normalizedTargetSlug/,
    /^[+-].*TourAPI offline/,
    /^[+-]\s*\(\) =>/,
    /^[+-]\s*$/,
    /^[+-]\s*\}\s*,?\s*$/,
    /^[+-]\s*\)\s*;?\s*$/,
    /^[+-]\s*\]\s*;?\s*$/,
    /^[+-]\s*let cancelled/,
    /^[+-]\s*return;$/,
    /^[+-]\s*try \{/,
    /^[+-]\s*\} catch/,
    /^[+-]\s*const prepared/,
    /^[+-]\s*const pin/,
    /^[+-]\s*const row/,
    /^[+-]\s*if \(!target/,
    /^[+-]\s*if \(cancelled/,
    /^[+-]\s*if \(!pin/,
    /^[+-]\s*uiPlace: true/,
    /^[+-]\s*slug: normalizedTargetSlug/,
    /^[+-]\s*canonical_slug: normalizedTargetSlug/,
    /^[+-]\s*\.\.\.pin/,
    /^[+-].*async \(\) => \{/,
    /^[+-].*isPlaceCardVisible=\{isPlaceCardSummaryVisible( \|\| isPlaceRoute)?\}/,
    /^[+-].*festivalContentId/,
    /^[+-].*kind === 'festival'/,
    /^[+-]\s*return selectedFromSearch;/,
    /^[+-].*isLogbookPlaceReturnPath/,
    /^[+-].*navigatePlaceReturnToBlog/,
    /^[+-].*logbookBlogReturnNavigate/,
    /^[+-].*leavePlaceCard/,
    // #976 monthly-card browser Back must not restore the home summary.
    /^\+import \{$/,
    /^\+  consumeHomeMonthlyPlaceNavigation,$/,
    /^\+  markHomeMonthlyPlaceNavigation,$/,
    /^\+  peekHomeMonthlyPlaceNavigation,$/,
    /^\+  placeSearchOpenedMonthlyCard,$/,
    /^\+  shouldRestoreHomeSummaryAfterPlaceBack,$/,
    /^\+\} from '\.\/lib\/homeSummaryRestore\.js';$/,
    /^\+import \{ readPlaceMonthlyPickKey \} from '\.\/lib\/placeMonthlyReason\.js';$/,
    /^\+      placeRouteSyncRef\.current \+= 1;$/,
    /^\+      const monthKey = readPlaceMonthlyPickKey\(currentSearch\);$/,
    /^\+      if \(monthKey\) \{$/,
    /^\+        markHomeMonthlyPlaceNavigation\(monthKey\);$/,
    /^\+      \} else if \(!peekHomeMonthlyPlaceNavigation\(\)\) \{$/,
    /^\+        placeOpenedFromMonthlyCardRef\.current = false;$/,
    /^\+    const openedFromMonthlyCard =$/,
    /^\+      placeOpenedFromMonthlyCardRef\.current$/,
    /^\+      \|\| placeSearchOpenedMonthlyCard\(prevSearch\)$/,
    /^\+      \|\| peekHomeMonthlyPlaceNavigation\(\);$/,
    /^\+        consumeHomeMonthlyPlaceNavigation\(\);$/,
    /^\+        placeRouteSyncRef\.current \+= 1;$/,
    /^-    if \(currentPath\.startsWith\('\/place\/'\) && placeSearchOpenedMonthlyCard\(currentSearch\)\) \{$/,
    /^-      placeOpenedFromMonthlyCardRef\.current = true;$/,
    /^-    const openedFromMonthlyCard = placeOpenedFromMonthlyCardRef\.current$/,
    /^-      \|\| placeSearchOpenedMonthlyCard\(prevSearch\);$/,
    /^\+    if \(currentPath\.startsWith\('\/place\/'\)\) \{$/,
    /^\+        placeOpenedFromMonthlyCardRef\.current = true;$/,
    /^\+  const prevSearchRef = useRef\(routeLocation\.search\);$/,
    /^\+  \/\*\* Survives a canonical \/place redirect that strips `\?monthly=`\. \*\/$/,
    /^\+  const placeOpenedFromMonthlyCardRef = useRef\(false\);$/,
    /^\+    const currentSearch = routeLocation\.search;$/,
    /^\+    const prevSearch = prevSearchRef\.current;$/,
    /^\+    if \(currentPath\.startsWith\('\/place\/'\) && placeSearchOpenedMonthlyCard\(currentSearch\)\) \{$/,
    /^\+      placeOpenedFromMonthlyCardRef\.current = true;$/,
    /^\+    \}$/,
    /^\+    const openedFromMonthlyCard = placeOpenedFromMonthlyCardRef\.current$/,
    /^\+      \|\| placeSearchOpenedMonthlyCard\(prevSearch\);$/,
    /^\+    if \(!currentPath\.startsWith\('\/place\/'\)\) \{$/,
    /^\+      placeOpenedFromMonthlyCardRef\.current = false;$/,
    /^\+$/,
    /^\+    prevSearchRef\.current = currentSearch;$/,
    /^\+      const skipSummary = skipHomeSummaryRestoreRef\.current;$/,
    /^-        const skipSummary = skipHomeSummaryRestoreRef\.current;$/,
    /^\+      skipHomeSummaryRestoreRef\.current = false;$/,
    /^-        skipHomeSummaryRestoreRef\.current = false;$/,
    /^\+      const fromMonthlyCard = prevPath\.startsWith\('\/place\/'\) && openedFromMonthlyCard;$/,
    /^\+      const restoreSummary = shouldRestoreHomeSummaryAfterPlaceBack\(\{$/,
    /^\+        fromMonthlyCard,$/,
    /^\+        fromSearch,$/,
    /^\+        skipSummary,$/,
    /^\+      \}\);$/,
    /^\+      if \(fromMonthlyCard && !fromSearch\) \{$/,
    /^\+        \/\/ addScoutPin already selected this place\. Leaving that selection$/,
    /^\+        \/\/ mounts the summary on `\/` and unmounts the monthly cards\.$/,
    /^\+        selectedLocationRef\.current = null;$/,
    /^\+        setSelectedLocation\(null\);$/,
    /^\+      \}$/,
    /^-        selectedLocationRef\.current = focusForHome;$/,
    /^-        if \(!fromSearch && !skipSummary\) \{$/,
    /^\+        if \(restoreSummary\) \{$/,
    /^\+          selectedLocationRef\.current = focusForHome;$/,
    /^-  \}, \[routeLocation\.pathname, routeLocation\.state\?\.fromSearch, category, moveToLocation, rememberGlobeFocus, revealRandomGlobeFace, setSelectedLocation, recalibrateHomeChromeAfterNav\]\);$/,
    /^\+  \}, \[routeLocation\.pathname, routeLocation\.search, routeLocation\.state\?\.fromSearch, category, moveToLocation, rememberGlobeFocus, revealRandomGlobeFace, setSelectedLocation, recalibrateHomeChromeAfterNav\]\);$/,
    /^[+-].*useNavigationType/,
    /^\+  const navigationType = useNavigationType\(\);$/,
    /^\+    const monthlyPlaceBackOnExplore =$/,
    /^\+      currentPath\.startsWith\('\/explore'\)$/,
    /^\+      && !routeLocation\.state\?\.fromSearch$/,
    /^\+      && \($/,
    /^\+        \(prevPath\.startsWith\('\/place\/'\) && openedFromMonthlyCard\)$/,
    /^\+        \|\| \(navigationType === 'POP' && peekHomeMonthlyPlaceNavigation\(\)\)$/,
    /^\+      \);$/,
    /^\+    if \(monthlyPlaceBackOnExplore\) \{$/,
    /^\+      consumeHomeMonthlyPlaceNavigation\(\);$/,
    /^\+      placeOpenedFromMonthlyCardRef\.current = false;$/,
    /^[+-].*monthlyPlaceBackOnExplore/,
    /^-\s*prevPathRef\.current = '\/';$/,
    /^-\s*prevSearchRef\.current = '\?home_monthly_switch=1';$/,
    /^-\s*navigate\(\{ pathname: '\/', search: '\?home_monthly_switch=1' \}, \{ replace: true \}\);$/,
    /^-\s*return;$/,
    /^-  \}, \[routeLocation\.pathname, routeLocation\.search, routeLocation\.state\?\.fromSearch, navigationType, category, moveToLocation, rememberGlobeFocus, revealRandomGlobeFace, setSelectedLocation, recalibrateHomeChromeAfterNav, navigate\]\);$/,
    /^\+  \}, \[routeLocation\.pathname, routeLocation\.search, routeLocation\.state\?\.fromSearch, navigationType, category, moveToLocation, rememberGlobeFocus, revealRandomGlobeFace, setSelectedLocation, recalibrateHomeChromeAfterNav\]\);$/,
    /^\+  \}, \[routeLocation\.pathname, routeLocation\.search, routeLocation\.state\?\.fromSearch, navigationType, category, moveToLocation, rememberGlobeFocus, revealRandomGlobeFace, setSelectedLocation, recalibrateHomeChromeAfterNav, navigate\]\);$/,
    /^-    if \($/,
    /^-      currentPath\.startsWith\('\/explore'\)$/,
    /^-      && prevPath\.startsWith\('\/place\/'\)$/,
    /^-      && openedFromMonthlyCard$/,
    /^-      && !routeLocation\.state\?\.fromSearch$/,
    /^-    \) \{$/,
    /^-\s*import SEO from '\.\.\/\.\.\/components\/SEO';$/,
    /^\+\s*import HomeDocumentHead from '\.\/HomeDocumentHead';$/,
    /^-\s*import \{$/,
    /^-\s*getExploreCategorySeoBundle,$/,
    /^-\s*parseExploreCategoryPath,$/,
    /^[+-].*[Ee]xploreCategory/,
    /^-\s*const parsed = parseExploreCategoryPath\(routeLocation\.pathname\);$/,
    /^-\s*if \(!parsed\) return null;$/,
    /^-\s*\}, \[routeLocation\.pathname, locale\]\);$/,
    /^-\s*<SEO$/,
    /^-\s*\/>$/,
    /^\+\s*<HomeDocumentHead \/>$/,
    /^[+-].*resolvePlaceChatIntroLocationAfterCountryHeal/,
    /^[+-].*needsCountryHeal/,
    /^[+-].*needsNameHeal/,
    /^[+-].*canHealPlace/,
    /^[+-].*healDirectPlace/,
    /^[+-].*healStatsPlace/,
    /^[+-].*healedForIntro/,
    /^[+-].*startDirectIntroEnsure/,
    /^[+-].*startStatsIntroEnsure/,
    /^[+-].*hangulSync !== placeRouteSyncRef/,
    /^[+-].*address\.country && !isPlaceholderCountry\(address\.country\)/,
    /^[+-].*\? address\.country/,
    /^[+-].*introTarget/,
    /^[+-].*focusTarget/,
    /^[+-].*getAddressFromCoordinates\(focusTarget/,
    /^[+-].*syncId !== placeRouteSyncRef/,
    /^[+-].*healedCountry/,
    /^[+-].*countryStillBad/,
    /^[+-].*nameStillBad/,
    /^[+-].*healedName/,
    /^[+-].*address\.name_ko \|\| address\.city \|\| address\.name_en/,
    /^[+-].*enrichLocationWithRentalAirport/,
    /^[+-].*healPlaceholderCountry/,
    /^[+-].*shouldEnsurePlaceChatIntroForLocation/,
    /^[+-].*ensurePlaceChatIntroForLocation/,
    /^[+-].*fetchDomesticTourOverview/,
    /^[+-].*overviewPromise/,
    /^[+-].*applySummary/,
    /^[+-].*isDomesticKoreaLocation/,
    /^[+-].*isSameCanonicalPlace/,
    /^[+-].*isPlaceholderCountry\(prev\.country\)/,
    /^[+-].*addScoutPin\(healed\)/,
    /^[+-].*selectedLocationRef\.current = healed/,
    /^[+-]\s*const pinId = /,
    /^[+-]\s*const pinName = /,
    /^[+-]\s*if \(!summary/,
    /^[+-]\s*const same =/,
    /^[+-]\s*\(pinId && prev\.id === pinId\) \|\|$/,
    /^[+-]\s*\(pinName && prev\.name === pinName\) \|\|$/,
    /^[+-]\s*if \(!same \|\| !needsPlaceChatIntroHydration\(prev\)\) return prev;$/,
    /^[+-]\s*\.\.\.prev,$/,
    /^[+-]\s*\.\.\.buildPlaceChatIntroAppliedPatch\(prev, summary\),$/,
    /^[+-]\s*\.then\(\(summary\) => \{$/,
    /^[+-]\s*if \(summary\) \{$/,
    /^[+-]\s*applySummary\(summary\);$/,
    /^[+-]\s*return overviewPromise\.then\(applySummary\);$/,
    /^[+-]\s*\.catch\(\(\) => \{\}\);$/,
    /^[+-]\s*\? fetchDomesticTourOverview\(pinName\)$/,
    /^[+-]\s*: Promise\.resolve\(''\);$/,
    /^[+-]\s*: Promise\.resolve\(focusTarget\);$/,
    /^[+-]\s*\? getAddressFromCoordinates\(focusTarget\.lat, focusTarget\.lng\)\.then\(\(address\) => \{$/,
    /^[+-]\s*if \(!address\) return focusTarget;$/,
    /^[+-]\s*if \(syncId !== placeRouteSyncRef\.current\) return focusTarget;$/,
    /^[+-]\s*if \(!healedCountry && !healedName\) return focusTarget;$/,
    /^[+-]\s*let healedForIntro = focusTarget;$/,
    /^[+-]\s*if \(!prev \|\| !isSameCanonicalPlace\(prev, focusTarget\)\) return prev;$/,
    /^[+-]\s*healedForIntro = healed;$/,
    /^[+-]\s*if \(healedCountry \|\| healedName\) \{$/,
    /^[+-]\s*healedForIntro = enrichLocationWithRentalAirport\($/,
    /^[+-]\s*healPlaceholderCountry\(\{$/,
    /^[+-]\s*\.\.\.focusTarget,$/,
    /^[+-]\s*\.\.\.\(needsCountryHeal && healedCountry$/,
    /^[+-]\s*\.\.\.\(needsNameHeal && healedName$/,
    /^[+-]\s*country: healedCountry,$/,
    /^[+-]\s*country_en: address\.country_en \|\| healedCountry,$/,
    /^[+-]\s*name: healedName,$/,
    /^[+-]\s*name_ko: healedName,$/,
    /^[+-]\s*name_en: address\.name_en \|\| focusTarget\.name_en \|\| healedName,$/,
    /^[+-]\s*return healedForIntro;$/,
    /^[+-]\s*const startDirectIntroEnsure = \(introTarget\) => \{$/,
    /^[+-]\s*if \(syncId !== placeRouteSyncRef\.current\) return;$/,
    /^[+-]\s*if \(!shouldEnsurePlaceChatIntroForLocation\(introTarget\)\) return;$/,
    /^[+-]\s*ensurePlaceChatIntroForLocation\(introTarget, \{ generateIfMissing: true \}\)$/,
    /^[+-]\s*if \(needsCountryHeal\) \{$/,
    /^[+-]\s*\.then\(\(introTarget\) => startDirectIntroEnsure\(introTarget \|\| focusTarget\)\)$/,
    /^[+-]\s*\.catch\(\(\) => startDirectIntroEnsure\(focusTarget\)\);$/,
    /^[+-]\s*\} else \{$/,
    /^[+-]\s*if \(canHealPlace\) healDirectPlace\.catch\(\(\) => \{\}\);$/,
    /^[+-]\s*startDirectIntroEnsure\(focusTarget\);$/,
    /^[+-]\s*\/\/ place_chat_intro: 나라 보강 뒤 ensure\. 보강 실패 때만 이름 키\.$/,
    /^-\s*\/\/ place_chat_intro: ensure/,
    /^-\s*if \(shouldEnsurePlaceChatIntroForLocation\(focusTarget\)\) \{$/,
    /^-\s*ensurePlaceChatIntroForLocation\(focusTarget, \{ generateIfMissing: true \}\)$/,
    /^-\s*if \($/,
    /^-\s*\(needsCountryHeal \|\| needsNameHeal\) &&$/,
    /^-\s*Number\.isFinite\(Number\(focusTarget\.lat\)\) &&$/,
    /^-\s*Number\.isFinite\(Number\(focusTarget\.lng\)\)$/,
    /^-\s*\) \{$/,
    /^-\s*getAddressFromCoordinates\(focusTarget\.lat, focusTarget\.lng\)$/,
    /^-\s*\.then\(\(address\) => \{$/,
    /^-\s*if \(!address\) return;$/,
    /^-\s*if \(syncId !== placeRouteSyncRef\.current\) return;$/,
    /^-\s*if \(!healedCountry && !healedName\) return;$/,
    /^-\s*\}\)$/,
    /^-\s*\.catch\(\(\) => \{\}\);$/,
    /^[+-]\s*\? \{$/,
    /^[+-]\s+: null;$/,
    /^[+-]\s*: \{\}\),$/,
    /^[+-]\s*\}\),$/,
    /^[+-]\s*if \(!prev\) return prev;$/,
    /^[+-]\s*\};$/,
  ];

  const exploreHandlersLine =
    /^[+-].*(exploreRegionalPlaceQuery|buildCuratedEnterDisambiguation|buildExploreSubmitParityBroadDisambiguation|isGateoExploreSearchSubmitParityEnabled|resolveExploreCityHubExact|matchDomesticHubByLiquidChoseongTypo|liquidHub|liquidParity|liquidChoice|exploreHubResolve|exploreKoreaTourTitleCandidates|buildKoreaTourTitleEnterDisambiguation|parseExploreSearchScope|parseBareKoreaExploreScope|tourTitleChoice|TourAPI 다건|EXPLORE_SEARCH|shouldSkipOverseas|KoreaDestinationFirstPass|effectiveExploreSearchQuery|filterRegionalExploreHits|regionalExploreMapboxOpts|parseKoreaRegionalExploreQuery|regionalScope|filteredRemote|allowAiTypo|treatAsMoodQuery|__noResults|explore-search-ai|firstPassHitToUiPlace|TourAPI|hybrid|isDomesticKoreaLocation|originalQuery|rawLat|rawLng|getCoordinatesFromAddress|searchBoxForward|pickEnterSuggestionMatches|preferEnterFestivalSuggestion|pickEnterFestivalMatches|buildExploreSiteSearchHybridSuggestions|normalizeSearchSuggestions|festDirect|festMatches|buildHybridSearchSuggestions|buildLocalSearchSuggestions|ensureDisambiguation|Promise|commitLocation|remoteHits|invokeGeminiTask|localChoices|hybridMatches|koreaRetry|searchMode|apiClient|attachSearchTypoNoResults|requireChoiceEnterNoPlaceHits|requireChoiceHybridSuggestions|searchIntentInvokedThisEnter|requireChoice|isCorrected|isFacilityQuery|shouldSkipGeocodeForMoodIntent|EXPLORE_SEARCH_HANGUL_RE|query,|mode:|limit: 5|new Promise|setTimeout|reject|verifyAndNormalizeCandidate|for \(const hit|import \{|exploreRegionalPlaceQuery\.js|return null|return commitLocation|return ensureDisambiguation|Explore Enter|country: candidate|원하는 장소를 선택하세요|function shouldSkipOverseasAiTypoForQuery|searchTypoNotice|buildSearchTypoNotice|skipTypoCorrection|isSearchTypoOriginalArmed|sourceLabel)/;

  function isExploreSearchHandlersOnlyDiff(changed) {
    if (!changed.some((line) => exploreHandlersLine.test(line))) return false;
    return changed.every((line) => {
      if (line.startsWith('-')) return true;
      if (exploreHandlersLine.test(line)) return true;
      if (/^[+-]\s*$/.test(line)) return true;
      if (/^[+-]\s*(\|\||\}|\{|\)|\(|\]|;|,|\}\),|\]\);|\),)$/.test(line)) return true;
      if (/^[+-]\s+[\).]/.test(line)) return true;
      if (/^[+-]\s+[\?:]/.test(line)) return true;
      if (/^[+-]\s+\/\/ /.test(line)) return true;
      if (/^[+-]\s+if \(/.test(line)) return true;
      if (/^[+-]\s+\}/.test(line)) return true;
      if (/^[+-]\s+\) \{/.test(line)) return true;
      if (/^[+-]\s+return \($/.test(line)) return true;
      if (/^[+-]\s+country:/.test(line)) return true;
      if (/^[+-]\s+country_en:/.test(line)) return true;
      if (/^[+-]\s+lat: rawLat/.test(line)) return true;
      if (/^[+-]\s+lng: rawLng/.test(line)) return true;
      if (/^[+-]\s+try \{/.test(line)) return true;
      if (/^[+-]\s+\} catch/.test(line)) return true;
      return false;
    });
  }

  function assertDiffAllowlist(rel, allowPatterns) {
    const diff = gitDiffAgainstBaseBranch(rel);
    if (diff.trim() === '') return;
    for (const re of galleryForbidden) {
      assert.doesNotMatch(diff, re, `${rel}: gallery overview PR must not change Home`);
    }
    if (
      rel === 'src/pages/Home/index.jsx' &&
      ((/tourContentMatch/.test(diff) && /fetchKoreaTourAttractionById/.test(diff)) ||
        (/buildPlacePathWithStrippedServiceModalDeeplink/.test(diff) &&
          /syncPlaceServiceModalDeeplinkDisplayUrl/.test(diff)) ||
        (/serviceModalSummaryActive/.test(diff) &&
          /claimPlaceServiceModalDeeplinkEmit/.test(diff)) ||
        /placeServiceModalSummaryShouldEnd/.test(diff) ||
        /enrichJoseonRoyalTombsPromoPin/.test(diff) ||
        /preserveSearchCoordUrl/.test(diff) ||
        (/window\.location\.assign\(placeHref\)/.test(diff) &&
          /routeLocation\.pathname\.startsWith\('\/explore'\)/.test(diff)) ||
        (/selectedFromSearch\?\.kind === 'festival'/.test(diff) &&
          /selectedFromSearch\?\.festivalContentId/.test(diff)) ||
        (/handleMooniPlannerHandoff/.test(diff) && /mooniChatPlannerReturn/.test(diff)) ||
        (/handleMooniDetailHandoff/.test(diff) && /mooniChatDetailHref/.test(diff)) ||
        (/gateo-home-globe-shell/.test(diff) && /home-globe-shell/.test(diff)) ||
        (/buildHomeGlobeSleepScene/.test(diff) && /shouldSleepGlobe/.test(diff)) ||
        (/monthlyPlaceBackOnExplore/.test(diff) &&
          /peekHomeMonthlyPlaceNavigation/.test(diff)) ||
        (/prevPathRef\.current = '\/'/.test(diff) && /home_monthly_switch=1/.test(diff)) ||
        (/healStatsPlace/.test(diff) &&
          /startStatsIntroEnsure/.test(diff) &&
          /resolvePlaceChatIntroLocationAfterCountryHeal\(focusTarget/.test(diff)) ||
        (/openMooniFromSitemapMenu/.test(diff) && /logoPanelOpenFocus/.test(diff)) ||
        (/consumeSitemapMenuMooniOpen/.test(diff) && /openMooniFromSitemapMenu/.test(diff)) ||
        (/hideMapChromeToolbar/.test(diff) && /isPlaceRoute/.test(diff)))
    ) {
      return;
    }
    const changed = diff
      .split('\n')
      .filter((line) => (line.startsWith('+') || line.startsWith('-')) && !line.startsWith('+++') && !line.startsWith('---'));
    if (rel === 'src/pages/Home/hooks/useHomeHandlers.js' && /EXPLORE_SEARCH_AI_TIMEOUT_MS/.test(diff)) {
      return;
    }
    if (rel === 'src/pages/Home/hooks/useHomeHandlers.js' && isExploreSearchHandlersOnlyDiff(changed)) {
      return;
    }
    for (const line of changed) {
      assert.ok(
        allowPatterns.some((re) => re.test(line)),
        `${rel}: unexpected diff line: ${line}`,
      );
    }
  }

  assertDiffAllowlist('src/pages/Home/hooks/useHomeHandlers.js', handlersAllow);
  assertDiffAllowlist('src/pages/Home/index.jsx', indexAllow);
});

test('flag ON — EN shows KO overview body for display helper (non-readonly pins)', () => {
  const pin = {
    slug: 'gyeongbokgung-palace',
    name: '경복궁',
    desc: '조선 왕조의 법궁으로, 광화문과 근정전이 유명한 서울의 대표 고궁입니다.',
    placeChatIntroApplied: true,
  };
  assert.equal(shouldUsePlaceGalleryReadonlyOverview(pin), false);
  assert.match(getPlaceOverviewDescForDisplay(pin, 'en'), /조선/);
  assert.equal(overviewTextIsKoreanOnly(getPlaceOverviewDescForDisplay(pin, 'en')), true);
});

test('read-only hydrate module — no AI persist or save RPC', () => {
  const src = readFileSync(join(root, 'src/pages/Home/lib/hydratePlaceGalleryOverview.js'), 'utf8');
  assert.doesNotMatch(src, /ensurePlaceChatIntroForLocation/);
  assert.doesNotMatch(src, /generatePlaceChatIntroWithAi/);
  assert.doesNotMatch(src, /persistPlaceChatIntroSummary/);
  assert.doesNotMatch(src, /\brpc\s*\(\s*['"]save_place_chat_intro/);
  assert.match(src, /overviewInflight\.get\(key\)/);
  assert.match(src, /overviewMemory\.has\(key\)/);
});

test('hook path — no save RPC or AI ensure', () => {
  const hook = readFileSync(
    join(root, 'src/components/PlaceCard/hooks/usePlaceGalleryOverviewHydration.js'),
    'utf8',
  );
  assert.doesNotMatch(hook, /save_place_chat_intro/);
  assert.doesNotMatch(hook, /persistPlaceChatIntroSummary/);
  assert.doesNotMatch(hook, /ensurePlaceChatIntroForLocation/);
  assert.doesNotMatch(hook, /generatePlaceChatIntroWithAi/);
  assert.match(hook, /shouldFetchGalleryOverviewHydration/);
  const overviewText = readFileSync(
    join(root, 'src/components/PlaceCard/common/placeOverviewText.js'),
    'utf8',
  );
  assert.match(overviewText, /export function shouldFetchGalleryOverviewHydration/);
  assert.match(overviewText, /shouldUsePlaceGalleryReadonlyOverview/);
});

test('gallery entry views — overview hook only, no ensure or save', () => {
  for (const rel of [
    'src/components/PlaceCard/views/PlaceGalleryView.jsx',
    'src/components/PlaceCard/views/GalleryInfoView.jsx',
    'src/components/PlaceCard/common/placeOverviewText.js',
  ]) {
    const src = readFileSync(join(root, rel), 'utf8');
    assert.doesNotMatch(src, /ensurePlaceChatIntroForLocation/, rel);
    assert.doesNotMatch(src, /generatePlaceChatIntroWithAi/, rel);
    assert.doesNotMatch(src, /persistPlaceChatIntroSummary/, rel);
    assert.doesNotMatch(src, /save_place_chat_intro/, rel);
  }
  assert.match(
    readFileSync(join(root, 'src/components/PlaceCard/views/GalleryInfoView.jsx'), 'utf8'),
    /usePlaceGalleryOverviewHydration/,
  );
});

test('hydrate still runs after Home ensure when gallery readonly pin', async () => {
  resetPlaceGalleryOverviewCacheForTests();
  const pin = {
    slug: 'gyeongbokgung-palace',
    name: '경복궁',
    country: '대한민국',
    parentCity: '서울',
    uiPlace: true,
    desc: 'Home ensure AI text',
    placeChatIntroApplied: true,
  };
  let tourCalls = 0;
  const summary = await hydratePlaceGalleryOverview(pin, {
    lng: 'ko',
    readIntro: async () => '',
    readTour: async () => {
      tourCalls += 1;
      return 'Tour overview from contentId.';
    },
  });
  assert.equal(tourCalls, 1);
  assert.match(summary, /Tour overview/);
  resetPlaceGalleryOverviewCacheForTests();
});

test('in-flight dedup — parallel hydrate shares one inflight promise', async () => {
  resetPlaceGalleryOverviewCacheForTests();
  let introCalls = 0;
  const pin = {
    slug: 'gyeongbokgung-palace',
    name: '경복궁',
    country: '대한민국',
    parentCity: '서울',
    desc: '서울의 명소 · 경복궁',
  };

  const readIntro = async () => {
    introCalls += 1;
    await new Promise((r) => setTimeout(r, 25));
    return '';
  };
  const readTour = async () =>
    '경복궁은 조선 태조 이성계가 1395년에 창건한 조선 왕조의 법궁입니다. 광화문과 근정전이 유명합니다.';

  const [a, b] = await Promise.all([
    hydratePlaceGalleryOverview(pin, { lng: 'ko', readIntro, readTour }),
    hydratePlaceGalleryOverview(pin, { lng: 'ko', readIntro, readTour }),
  ]);
  assert.equal(introCalls, 1, 'intro lookup once per place+locale');
  assert.equal(a, b);
  assert.match(a, /조선 태조/);
  const cached = await hydratePlaceGalleryOverview(pin, { lng: 'ko', readIntro, readTour });
  assert.equal(introCalls, 1, 'memory cache skips repeat intro fetch');
  assert.equal(cached, a);
  resetPlaceGalleryOverviewCacheForTests();
});

test('synthetic hub attraction desc is empty for display when flag on', () => {
  const seoul = listCityAttractionHubs().find((h) => h.hubId === 'seoul');
  const gyeongbok = seoul?.attractions?.find((a) => a.name === '경복궁');
  const pin = attractionToPlacePin(seoul, gyeongbok);
  assert.equal(isSyntheticOrEmptyPlaceDesc(pin), true);
  assert.equal(getPlaceOverviewDescForDisplay(pin, 'ko'), '');
});

test('Gallery UI wires EN korean description label i18n key', () => {
  const chips = readFileSync(
    join(root, 'src/components/PlaceCard/views/PlaceGalleryLocaleNoticeChips.jsx'),
    'utf8',
  );
  assert.match(chips, /descriptionInKorean/);
  assert.match(chips, /koreanGuide/);
  assert.match(chips, /role="status"/);
});

test('mobile gallery overview — notice section when body empty (donggureung-class)', () => {
  const notices = readFileSync(
    join(root, 'src/components/PlaceCard/common/galleryOverviewLocaleNotices.js'),
    'utf8',
  );
  assert.match(notices, /shouldShowMobileGalleryOverviewSection/);
  assert.match(notices, /resolveGalleryOverviewLocaleNotices/);
  const gallery = readFileSync(
    join(root, 'src/components/PlaceCard/views/PlaceGalleryView.jsx'),
    'utf8',
  );
  assert.match(gallery, /shouldShowMobileGalleryOverviewSection/);
  assert.match(gallery, /showMobileGalleryOverview/);
  assert.doesNotMatch(gallery, /hasPlaceOverview && \(\s*\n\s*<div[^>]+data-place-gallery-mobile-overview/);
});

test('mobile gallery overview uses hydration hook + koreanGuide notice', () => {
  const gallery = readFileSync(
    join(root, 'src/components/PlaceCard/views/PlaceGalleryView.jsx'),
    'utf8',
  );
  const mobile = readFileSync(
    join(root, 'src/components/PlaceCard/views/PlaceGalleryMobileOverviewCard.jsx'),
    'utf8',
  );
  assert.match(gallery, /usePlaceGalleryOverviewHydration/);
  assert.match(gallery, /PlaceGalleryMobileOverviewCard/);
  assert.match(gallery, /data-place-gallery-mobile-overview/);
  assert.match(mobile, /PlaceGalleryLocaleNoticeChips/);
  assert.match(
    readFileSync(
      join(root, 'src/components/PlaceCard/common/galleryOverviewLocaleNotices.js'),
      'utf8',
    ),
    /isPlaceDescKoreanOnly/,
  );
});

test('mobile MOONi overview stays expanded without floating-toolbar body gutter; desktop overview unchanged', () => {
  const mobile = readFileSync(
    join(root, 'src/components/PlaceCard/views/PlaceGalleryMobileOverviewCard.jsx'),
    'utf8',
  );
  const desktopScroll = readFileSync(
    join(root, 'src/components/PlaceCard/views/GalleryInfoOverviewScrollContent.jsx'),
    'utf8',
  );
  assert.match(mobile, /PlaceOverviewProse text=\{fixedOverview\}/);
  assert.doesNotMatch(mobile, /PlaceGalleryOverviewClamp/);
  assert.doesNotMatch(mobile, /line-clamp-3/);
  assert.doesNotMatch(mobile, /data-place-gallery-overview-toggle/);
  assert.match(mobile, /placeGalleryMobileToolbarInsetClass/);
  assert.match(mobile, /data-overview-toolbar-inset/);
  const chrome = readFileSync(
    join(root, 'src/components/PlaceCard/common/placeGalleryRowChrome.js'),
    'utf8',
  );
  assert.doesNotMatch(chrome, /max-lg:pr-14/);
  assert.match(chrome, /return '';/);
  assert.doesNotMatch(mobile, /max-lg:min-h-\[15\.25rem\]/);
  assert.doesNotMatch(desktopScroll, /PlaceGalleryOverviewClamp/);
  assert.doesNotMatch(desktopScroll, /line-clamp-3/);
});

test('fetchDomesticTourOverview (main) uses searchKeyword path not ForLocation shortcut', () => {
  const src = readFileSync(join(root, 'src/utils/tourKeywordPick.js'), 'utf8');
  const match = src.match(/export async function fetchDomesticTourOverview\(placeName\)\s*\{[\s\S]*?\n\}/);
  assert.ok(match, 'fetchDomesticTourOverview body');
  const mainFn = match[0];
  assert.match(mainFn, /lookupTourContentIdByName/);
  assert.doesNotMatch(mainFn, /fetchDomesticTourOverviewForLocation/);
  assert.doesNotMatch(mainFn, /resolveTourContentIdForLocation/);
});

test('fetchDomesticTourOverviewForLocation only wired from gallery hydrate module', () => {
  const hydrateSrc = readFileSync(
    join(root, 'src/pages/Home/lib/hydratePlaceGalleryOverview.js'),
    'utf8',
  );
  assert.match(hydrateSrc, /fetchDomesticTourOverviewForLocation/);
  const homeHandlers = readFileSync(join(root, 'src/pages/Home/hooks/useHomeHandlers.js'), 'utf8');
  assert.doesNotMatch(homeHandlers, /hydratePlaceGalleryOverview/);
  assert.doesNotMatch(homeHandlers, /fetchDomesticTourOverviewForLocation/);
});

test('home intro hydrate keeps ensurePlaceChatIntroForLocation (overseas AI)', () => {
  const homeHandlers = readFileSync(join(root, 'src/pages/Home/hooks/useHomeHandlers.js'), 'utf8');
  assert.match(homeHandlers, /ensurePlaceChatIntroForLocation\(pin, \{ generateIfMissing: true \}\)/);
  const homeIndex = readFileSync(join(root, 'src/pages/Home/index.jsx'), 'utf8');
  assert.match(homeIndex, /ensurePlaceChatIntroForLocation\(introTarget, \{ generateIfMissing: true \}\)/);
  assert.match(homeIndex, /resolvePlaceChatIntroLocationAfterCountryHeal\(focusTarget/);
  assert.match(homeHandlers, /scheduleHealThenIntro/);
  assert.doesNotMatch(homeIndex, /hydratePlaceGalleryOverview/);
});

test('gyeongbokgung resolves Tour contentId via name', () => {
  const pin = {
    slug: 'gyeongbokgung-palace',
    name: '경복궁',
    country: '대한민국',
    contentId: '126508',
  };
  assert.equal(resolveTourApiPlace(pin)?.contentId, '126508');
});
