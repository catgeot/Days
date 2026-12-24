import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  MapPin,
  Landmark,
  Building2,
  Compass,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  CalendarDays,
  BookOpen,
  UtensilsCrossed,
} from 'lucide-react';
import ExploreRestaurantMapOutboundCue from './ExploreRestaurantMapOutboundCue.jsx';
import ExploreSearchThumbnailCreditCue from './ExploreSearchThumbnailCreditCue.jsx';
import { normalizeExploreSearchThumbnailCredit } from '../../lib/exploreSearchThumbnailCredit.js';
import { localizeExploreResultTitle } from '../../lib/exploreResultTitle.js';
import {
  fetchPlaceChatIntroSummaryForLocation,
  needsPlaceChatIntroHydration,
} from '../../lib/placeChatIntro';
import {
  EXPLORE_BADGE_PLACE,
  EXPLORE_BADGE_REGION,
  EXPLORE_BADGE_FESTIVAL,
  EXPLORE_BADGE_REVIEW,
  EXPLORE_BADGE_RESTAURANT,
  localizedExploreBadgeLabel,
  localizeExploreGroupTitle,
  localizeExploreSearchDesc,
} from '../../../../i18n/exploreUi';
import { EditorialReviewAiChip } from '../../../../components/PlaceCard/common/EditorialReviewAiNotice.jsx';
import { fetchKoreaTourAttractionFirstImagesByIds, rememberKoreaTourAttractionFirstImage } from '../../lib/koreaTourAttractions';
import { fetchTourApiFirstImage } from '../../../../utils/fetchTourApiAttractionDetail';
import { resolveSearchScenicMedia } from '../../lib/koreaLocalScenicLists';
import {
  getLocalizedCountryName,
  getLocalizedParentCityLabel,
  getLocalizedPlaceName,
  getPlaceTitleLinesForLocale,
  buildExploreSearchLocationLine,
} from '../../../../components/PlaceCard/common/locationDisplay';
import {
  isKoreaHomonymChoiceSet,
  koreaHomonymChoiceQuery,
} from '../../lib/detectHomonymLocation';
import { HomonymChoiceChips } from './HomonymChoiceChips';
import SearchResultPressButton from './SearchResultPressButton.jsx';
import {
  sliceSearchDisambiguationPage,
  resolveSearchDisambiguationPageSize,
} from '../../lib/searchDisambiguationPaging.js';
/** 검색 카드 intro — 3줄 고정 + 더보기 유도 (PlaceCardSummary와 동일 휴리스틱) */
const SEARCH_INTRO_MORE_MIN_LEN = 72;

const BADGE_STYLES = {
  여행지: 'bg-emerald-500/25 text-emerald-200 border-emerald-400/40',
  도시: 'bg-blue-500/25 text-blue-200 border-blue-400/40',
  명소: 'bg-amber-500/25 text-amber-200 border-amber-400/40',
  지역: 'bg-teal-500/25 text-teal-200 border-teal-400/40',
  해변: 'bg-cyan-500/25 text-cyan-200 border-cyan-400/40',
  시장: 'bg-orange-500/25 text-orange-200 border-orange-400/40',
  사찰: 'bg-violet-500/25 text-violet-200 border-violet-400/40',
  전망: 'bg-sky-500/25 text-sky-200 border-sky-400/40',
  박물관: 'bg-rose-500/25 text-rose-200 border-rose-400/40',
  동네: 'bg-fuchsia-500/25 text-fuchsia-200 border-fuchsia-400/40',
  장소: 'bg-white/15 text-white/90 border-white/30',
  [EXPLORE_BADGE_FESTIVAL]: 'bg-pink-500/25 text-pink-200 border-pink-400/40',
  [EXPLORE_BADGE_REVIEW]: 'bg-violet-500/25 text-violet-200 border-violet-400/40',
  [EXPLORE_BADGE_RESTAURANT]: 'bg-orange-500/25 text-orange-200 border-orange-400/40',
};

const normalizeCompare = (s) =>
  String(s || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/[·・.,]/g, '');

/**
 * 위치 줄·뱃지와 동일한 합성 문구면 설명란을 숨김.
 * (예: 위치「미야코지마 · 일본」+ 설명「미야코지마 · 해변」)
 */
function scenicSearchOverlayDesc(item) {
  return String(item?.searchOverlayDesc || '').trim();
}

/** 선택 장소에는 검색 행 전용 개요를 넘기지 않는다. desc로 옮기면 intro hydrate가 skip된다. */
function commitSearchSuggestion(item, searchQuery, onSelect) {
  const href = exploreSuggestionNavigateHref(item);
  const place = placeFromSearchItem(item, searchQuery);
  if (href) {
    onSelect?.(place, { fromSuggestionLink: true });
    if (typeof window !== 'undefined') window.location.assign(href);
    return;
  }
  onSelect?.(place);
}

function exploreSuggestionNavigateHref(item) {
  const href = String(item?.exploreHref || '').trim();
  if (!href.startsWith('/')) return '';
  if (item?.kind === 'festival' && item?.festivalContentId) return href;
  if (item?.kind === 'review' && href) return href;
  return '';
}

function placeFromSearchItem(item, searchQuery = '') {
  let next = item;
  if (item?.searchOverlayDesc) {
    const rest = { ...item };
    delete rest.searchOverlayDesc;
    next = rest;
  }
  const q = String(searchQuery || '').trim();
  if (q && !next?.originalQuery) {
    return { ...next, originalQuery: q };
  }
  return next;
}

function resolveCardDesc(item, locationLine, locale = 'ko', t, isPopover = false) {
  const overlayDesc = scenicSearchOverlayDesc(item);
  const useOverlay = overlayDesc && !(item?.mergedDestinationId && !isPopover);
  if (useOverlay) return overlayDesc;
  let desc = String(item?.desc || '').trim();
  if (!desc) return '';
  desc = localizeExploreSearchDesc(desc, locale, t, item?.parentCity || item?.name);
  if (!desc) return '';

  const d = normalizeCompare(desc);
  if (locationLine && d === normalizeCompare(locationLine)) return '';

  const parent = getLocalizedParentCityLabel(item?.parentCity, locale);
  const country = getLocalizedCountryName(item, locale) || String(item?.country || '').trim();
  const badge = String(item?.badge || '').trim();
  const name = String(item?.name || '').trim();

  const syntheticPairs = [
    [parent, badge],
    [parent, name],
    [parent, country],
    [parent, EXPLORE_BADGE_REGION],
    [name, country],
    [name, badge],
  ];
  for (const [a, b] of syntheticPairs) {
    if (a && b && d === normalizeCompare(`${a} · ${b}`)) return '';
  }

  if (d === normalizeCompare(name)) return '';
  return desc;
}

function typoLabel(place, language) {
  const en = String(language || '').toLowerCase().startsWith('en');
  if (en) return String(place?.name_en || place?.name || '').trim();
  return String(place?.name || place?.name_en || '').trim();
}

export function SearchTypoSuggestRow({ hint, onSelect, isPopover = false }) {
  const { t, i18n } = useTranslation();
  if (!hint || hint.status === 'skipped') return null;
  if (hint.status === 'error') {
    const key = hint.code === 'limit'
      ? 'home.explore.searchTypoLimit'
      : hint.code === 'invalid'
        ? 'home.explore.searchTypoInvalid'
        : 'home.explore.searchTypoFailed';
    return (
      <p
        role="alert"
        data-search-typo-error=""
        className={`text-sm text-red-200 break-keep ${isPopover ? 'px-3 py-2.5' : 'px-4 py-3'}`}
      >
        {t(key)}
      </p>
    );
  }
  const places = (Array.isArray(hint.places) ? hint.places : hint.place ? [hint.place] : [])
    .filter((place) => place?.name);
  if (places.length === 1) {
    const label = typoLabel(places[0], i18n.language);
    if (!label) return null;
    return (
      <button
        type="button"
        data-search-typo-suggestion=""
        onClick={() => onSelect?.(places[0])}
        className={`flex min-h-[44px] w-full items-center text-left text-sm font-semibold text-white break-keep hover:bg-white/[0.1] transition-colors ${
          isPopover ? 'px-3' : 'px-4'
        }`}
      >
        {label}
      </button>
    );
  }
  if (places.length < 2) return null;
  return (
    <div data-search-typo-choices="" className="flex flex-col">
      {places.map((place) => {
        const label = typoLabel(place, i18n.language);
        if (!label) return null;
        return (
          <button
            key={`${place.lat}-${place.lng}-${label}`}
            type="button"
            data-search-typo-choice=""
            onClick={() => onSelect?.(place)}
            className={`flex min-h-[44px] w-full items-center text-left text-sm font-semibold text-white break-keep hover:bg-white/[0.1] transition-colors ${
              isPopover ? 'px-3' : 'px-4'
            }`}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}

function MooniAskRow({ query, isPopover, onAsk }) {
  const { t } = useTranslation();
  return (
    <SearchResultPressButton
      pressPayload={query}
      onPress={(askQuery) => onAsk?.(askQuery)}
      data-search-mooni-row=""
      className={`w-full flex items-center gap-3 text-left hover:bg-white/[0.1] transition-colors ${
        isPopover ? 'px-3 py-2.5' : 'px-4 py-3'
      }`}
    >
      <div
        className={`flex shrink-0 items-center justify-center rounded-xl bg-sky-500/20 ${
          isPopover ? 'h-10 w-10' : 'h-12 w-12'
        }`}
        aria-hidden="true"
      >
        <Sparkles size={isPopover ? 16 : 18} className="text-sky-200" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-sm font-semibold text-white break-keep">
            {t('home.explore.askMooni', { query })}
          </span>
          <span className="shrink-0 rounded-full border border-sky-400/40 bg-sky-500/25 px-2 py-0.5 text-[10px] font-medium text-sky-100">
            {t('home.explore.askMooniBadge')}
          </span>
        </div>
      </div>
      <ChevronRight size={16} className="shrink-0 text-white/40" />
    </SearchResultPressButton>
  );
}

function SuggestionIcon({ kind, size = 16 }) {
  if (kind === 'festival') return <CalendarDays size={size} className="text-pink-200 shrink-0" />;
  if (kind === 'review') return <BookOpen size={size} className="text-violet-200 shrink-0" />;
  if (kind === 'restaurant') return <UtensilsCrossed size={size} className="text-orange-200 shrink-0" />;
  if (kind === 'spot') return <Compass size={size} className="text-emerald-300 shrink-0" />;
  if (kind === 'city') return <Building2 size={size} className="text-blue-300 shrink-0" />;
  if (kind === 'attraction') return <Landmark size={size} className="text-amber-300 shrink-0" />;
  return <MapPin size={size} className="text-white/70 shrink-0" />;
}

function resolveSearchCandidateThumbUrl(item) {
  const direct = String(item?.thumbUrl || item?.imageUrl || '').trim();
  if (direct) return direct;
  return String(resolveSearchScenicMedia(item).imageUrl || '').trim();
}

function searchCandidateThumbUrl(item) {
  return resolveSearchCandidateThumbUrl(item);
}

function useMissingTourAttractionThumbs(items) {
  const [thumbByIndex, setThumbByIndex] = useState({});
  const candidateKey = useMemo(
    () =>
      (items || [])
        .map((c) => `${c?.id || ''}|${c?.name || ''}|${c?.lat}|${c?.lng}|${c?.contentId || ''}`)
        .join(';'),
    [items],
  );

  useEffect(() => {
    let cancelled = false;
    setThumbByIndex({});
    const list = items || [];
    const ids = list
      .filter((item) => !searchCandidateThumbUrl(item))
      .map((item) => item?.contentId)
      .filter(Boolean);
    if (!ids.length) return undefined;

    fetchKoreaTourAttractionFirstImagesByIds(ids).then(async (dbMap) => {
      if (cancelled) return;
      const next = {};
      const liveTargets = [];
      list.forEach((item, index) => {
        if (searchCandidateThumbUrl(item)) return;
        const id = String(item?.contentId || '').trim();
        const url = dbMap.get(id);
        if (url) next[index] = url;
        else if (id) liveTargets.push({ index, id });
      });
      if (Object.keys(next).length) setThumbByIndex({ ...next });
      if (!liveTargets.length || cancelled) return;
      const liveHits = await Promise.all(
        liveTargets.map(async ({ index, id }) => ({
          index,
          id,
          url: await fetchTourApiFirstImage(id),
        })),
      );
      if (cancelled) return;
      for (const hit of liveHits) {
        if (!hit.url) continue;
        next[hit.index] = hit.url;
        rememberKoreaTourAttractionFirstImage(hit.id, hit.url);
      }
      if (Object.keys(next).length) setThumbByIndex({ ...next });
    });

    return () => {
      cancelled = true;
    };
  }, [candidateKey, items]);

  return thumbByIndex;
}

function hasExploreSearchThumbnailCredit(item) {
  return Boolean(normalizeExploreSearchThumbnailCredit(item?.thumbnailCredit));
}

function SearchResultThumb({ item, sizeClass, kind, iconSize = 16, selectionCard = false }) {
  const resolvedUrl = resolveSearchCandidateThumbUrl(item);
  const [src, setSrc] = useState(resolvedUrl);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [fallbackTried, setFallbackTried] = useState(false);
  const imgRef = useRef(null);

  useEffect(() => {
    setSrc(resolvedUrl);
    setLoaded(false);
    setFailed(false);
    setFallbackTried(false);
  }, [resolvedUrl, item?.id, item?.contentId]);

  useLayoutEffect(() => {
    const el = imgRef.current;
    if (!el || !src || failed) return;
    if (el.complete && el.naturalWidth > 0) setLoaded(true);
  }, [src, failed]);

  useEffect(() => {
    if (!src || loaded || failed) return undefined;
    const timer = window.setTimeout(() => setFailed(true), 6000);
    return () => window.clearTimeout(timer);
  }, [src, loaded, failed]);

  const contentId = String(item?.contentId || '').trim();
  const pending = Boolean(src) && !loaded && !failed;

  const handleError = () => {
    if (fallbackTried || !/^\d{1,32}$/.test(contentId)) {
      setFailed(true);
      return;
    }
    setFallbackTried(true);
    fetchTourApiFirstImage(contentId)
      .then((url) => {
        const next = String(url || '').trim();
        if (!next) {
          setFailed(true);
          return;
        }
        rememberKoreaTourAttractionFirstImage(contentId, next);
        setLoaded(false);
        setFailed(false);
        setSrc(next);
      })
      .catch(() => setFailed(true));
  };

  if (!src || failed) {
    return (
      <div
        data-search-thumb-empty="gradient"
        className={`flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-white/15 via-white/[0.06] to-transparent ${sizeClass}`}
        aria-hidden="true"
      >
        <SuggestionIcon kind={kind} size={iconSize} />
      </div>
    );
  }

  const eager = selectionCard;

  return (
    <div className={`relative shrink-0 overflow-hidden rounded-xl ${sizeClass}`} aria-hidden="true">
      <div
        className={`absolute inset-0 z-0 flex items-center justify-center rounded-xl bg-white/[0.08] ${sizeClass}`}
      >
        <SuggestionIcon kind={kind} size={iconSize} />
      </div>
      <img
        ref={imgRef}
        src={src}
        alt=""
        loading={eager ? 'eager' : 'lazy'}
        fetchPriority={eager ? 'high' : 'auto'}
        decoding="async"
        onLoad={() => setLoaded(true)}
        onError={handleError}
        className={`relative z-[1] rounded-xl object-cover bg-transparent ${sizeClass} transition-opacity duration-150 ${
          pending ? 'opacity-0' : 'opacity-100'
        }`}
      />
    </div>
  );
}

/**
 * 타이핑 제안 리스트 (검색사이트형)
 * @param {'panel' | 'popover'} [variant] — popover는 검색바 드롭다운용
 */
export function SearchSuggestionList({
  items = [],
  loading = false,
  query = '',
  onSelect,
  onAskMooni,
  onTypoSelect,
  typoHint = null,
  title,
  variant = 'panel',
}) {
  const { t, i18n } = useTranslation();
  const thumbByIndex = useMissingTourAttractionThumbs(items);
  if (!query.trim()) return null;

  const isPopover = variant === 'popover';
  const typoChoices = Array.isArray(typoHint?.places) && typoHint.places.length >= 2;
  const showMooni = !typoChoices && Boolean(onAskMooni);
  const homonymChoice = isKoreaHomonymChoiceSet(items);
  const homonymQuery = koreaHomonymChoiceQuery(items, query);
  const headerTitle = homonymChoice
    ? t('home.explore.homonymChoiceTitle', { query: homonymQuery || query })
    : title || t('home.explore.suggestionsDefault', { query });
  const shellClass = isPopover
    ? 'w-full overflow-hidden'
    : 'w-full mb-6 rounded-2xl border border-white/20 bg-white/[0.08] overflow-hidden';

  const mooniRow = showMooni ? (
    <MooniAskRow query={query.trim()} isPopover={isPopover} onAsk={onAskMooni} />
  ) : null;
  const typoRow = (
    <SearchTypoSuggestRow
      hint={typoHint}
      isPopover={isPopover}
      onSelect={onTypoSelect || onSelect}
    />
  );

  return (
    <div className={shellClass}>
      <div
        className={`flex items-center justify-between gap-2 ${
          isPopover
            ? 'shrink-0 border-b border-white/15 px-3 py-2'
            : 'px-4 py-2.5 border-b border-white/12'
        }`}
      >
        <span className={`break-keep ${homonymChoice ? 'text-[13px] font-bold text-white' : 'text-[11px] text-white/75'}`}>
          {headerTitle}
        </span>
        {loading && (
          <span className="inline-flex items-center gap-1.5 text-[11px] text-sky-200">
            <Loader2 size={12} className="animate-spin" />
            {t('home.explore.suggestionsLoading')}
          </span>
        )}
      </div>

      {homonymChoice ? (
        <HomonymChoiceChips
          query={homonymQuery || query}
          candidates={items}
          onSelect={onSelect}
          compact={isPopover}
          showPrompt={false}
        />
      ) : null}

      {typoHint && typoHint.status !== 'skipped' && !(typoHint.status === 'place' && typoHint.sameAsQuery) ? (
        <div className={!homonymChoice ? 'border-b border-white/10' : ''}>
          {typoRow}
        </div>
      ) : null}

      {showMooni ? (
        <div
          className={`${!homonymChoice && (items.length || loading) ? 'border-b border-white/10' : ''} ${
            isPopover ? 'sticky top-0 z-[1] bg-[#261d16]' : ''
          }`}
        >
          {mooniRow}
        </div>
      ) : null}

      {!homonymChoice && !typoChoices && items.length === 0 && !loading && !showMooni ? (
        <p className={`text-sm text-white/70 text-center break-keep ${isPopover ? 'px-3 py-4' : 'px-4 py-6'}`}>
          {t('home.explore.suggestionsEmpty')}
        </p>
      ) : !homonymChoice && !typoChoices && (items.length > 0 || loading) ? (
        <ul
          className={`divide-y divide-white/10 ${
            isPopover ? '' : 'max-h-[min(52vh,420px)] overflow-y-auto'
          }`}
        >
          {items.map((item, index) => {
            const badgeKey = item.badge || EXPLORE_BADGE_PLACE;
            const badge = localizedExploreBadgeLabel(t, badgeKey);
            const badgeClass = BADGE_STYLES[badgeKey] || BADGE_STYLES[EXPLORE_BADGE_PLACE];
            const { primaryName, secondaryName } = getPlaceTitleLinesForLocale(item, i18n.language);
            const displayName =
              primaryName || getLocalizedPlaceName(item, i18n.language) || String(item?.name || '').trim();
            const locationLine = buildExploreSearchLocationLine(item, i18n.language);
            const desc = resolveCardDesc(item, locationLine, i18n.language, t, isPopover);
            const subtitle = [locationLine, desc]
              .filter(Boolean)
              .filter((v, i, arr) => arr.indexOf(v) === i)
              .slice(0, 2)
              .join(' · ');
            const groupTitle = localizeExploreGroupTitle(item.groupTitle, i18n.language, t);
            const prevGroup = localizeExploreGroupTitle(
              items[index - 1]?.groupTitle,
              i18n.language,
              t,
            );
            const showGroup = Boolean(groupTitle) && groupTitle !== prevGroup;
            const rankBlurb = String(item.rankBlurb || '').trim();
            const thumbItem = thumbByIndex[index]
              ? { ...item, imageUrl: thumbByIndex[index] }
              : item;
            const isRestaurantRow =
              badgeKey === EXPLORE_BADGE_RESTAURANT || item.kind === 'restaurant';
            const rowClass = `w-full flex items-center gap-3 text-left hover:bg-white/[0.1] transition-colors ${
              isPopover ? 'px-3 py-2.5' : 'px-4 py-3'
            }`;

            return (
              <React.Fragment key={item.id || `${item.name}-${item.lat}`}>
                {showGroup ? (
                  <li className={isPopover ? 'px-3 pt-2 pb-1' : 'px-4 pt-2.5 pb-1'}>
                    <p className="text-[11px] font-semibold tracking-wide text-amber-200/90 break-keep">
                      {groupTitle}
                    </p>
                  </li>
                ) : null}
                <li>
                  <SearchResultPressButton
                    pressPayload={item}
                    onPress={(picked) => commitSearchSuggestion(picked, query, onSelect)}
                    className={rowClass}
                  >
                      <SearchResultThumb
                        item={thumbItem}
                        kind={item.kind}
                        iconSize={isPopover ? 16 : 18}
                        sizeClass={isPopover ? 'h-10 w-10' : 'h-12 w-12'}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-semibold text-white truncate">{displayName}</span>
                          {secondaryName ? (
                            <span className="text-xs font-medium text-white/85 shrink-0">{secondaryName}</span>
                          ) : null}
                          {rankBlurb ? (
                            <span className="shrink-0 rounded-md border border-amber-300/50 bg-amber-400/15 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-100">
                              {rankBlurb}
                            </span>
                          ) : null}
                          <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium ${badgeClass}`}>
                            {badge}
                          </span>
                          {item.kind === 'review' ? <EditorialReviewAiChip tone="dark" /> : null}
                        </div>
                        {subtitle ? (
                          <p className="mt-0.5 text-xs text-white/70 truncate break-keep">{subtitle}</p>
                        ) : null}
                      </div>
                  </SearchResultPressButton>
                  {hasExploreSearchThumbnailCredit(item) ? (
                    <ExploreSearchThumbnailCreditCue
                      credit={item.thumbnailCredit}
                      className={`${isPopover ? 'mx-3 mb-2.5 -mt-0.5' : 'mx-4 mb-3 -mt-0.5'}`}
                    />
                  ) : null}
                  {isRestaurantRow ? (
                    <ExploreRestaurantMapOutboundCue
                      item={item}
                      name={displayName}
                      className={isPopover ? 'px-3 pb-2.5 -mt-1' : 'px-4 pb-3 -mt-1'}
                    />
                  ) : null}
                </li>
              </React.Fragment>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}

function DisambiguationPager({ page, totalPages, onPrev, onNext }) {
  const { t } = useTranslation();
  if (totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-between gap-2">
      <button
        type="button"
        disabled={page <= 1}
        onClick={onPrev}
        className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-bold text-white disabled:opacity-40"
      >
        <ChevronLeft size={14} aria-hidden="true" />
        {t('home.explore.paginationPrev')}
      </button>
      <span className="text-xs font-medium tabular-nums text-white/70">
        {t('home.explore.paginationPage', { page, total: totalPages })}
      </span>
      <button
        type="button"
        disabled={page >= totalPages}
        onClick={onNext}
        className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-bold text-white disabled:opacity-40"
      >
        {t('home.explore.paginationNext')}
        <ChevronRight size={14} aria-hidden="true" />
      </button>
    </div>
  );
}

/**
 * Enter 후 모호함 해소용 선택 카드
 * place_chat_intro 캐시가 있으면 desc를 채워 표시 (AI 호출 없음 · SSOT 하드코딩 포함).
 */
export function SearchDisambiguationCards({
  title,
  query = '',
  candidates = [],
  onSelect,
  onCancel,
  onPageChange,
  onAskMooni,
  pageSize: pageSizeOverride,
}) {
  const { t, i18n } = useTranslation();
  const [page, setPage] = useState(1);
  const [introByKey, setIntroByKey] = useState({});
  const homonymChoice = isKoreaHomonymChoiceSet(candidates);
  const homonymQuery = koreaHomonymChoiceQuery(candidates, query);
  const heading =
    homonymChoice && homonymQuery
      ? t('home.explore.homonymChoiceTitle', { query: homonymQuery })
      : localizeExploreResultTitle(title, query, t, i18n.language)
        || t('home.explore.disambiguationTitle');
  const body = homonymChoice
    ? t('home.explore.homonymChoiceBody')
    : t('home.explore.disambiguationBody');

  const candidateKey = useMemo(
    () =>
      candidates
        .map((c) => `${c?.id || ''}|${c?.name || ''}|${c?.lat}|${c?.lng}`)
        .join(';'),
    [candidates]
  );

  useEffect(() => {
    setPage(1);
  }, [candidateKey]);

  const disambiguationPageSize = useMemo(
    () => pageSizeOverride ?? resolveSearchDisambiguationPageSize(candidates),
    [candidates, pageSizeOverride],
  );

  const paging = useMemo(
    () => sliceSearchDisambiguationPage(candidates, page, disambiguationPageSize),
    [candidates, page, disambiguationPageSize],
  );
  const pageItems = paging.items;

  useEffect(() => {
    if (paging.page !== page) setPage(paging.page);
  }, [paging.page, page]);

  const thumbByIndex = useMissingTourAttractionThumbs(pageItems);

  useEffect(() => {
    let cancelled = false;
    setIntroByKey({});
    const list = sliceSearchDisambiguationPage(candidates, page, disambiguationPageSize).items;
    if (!list.length) return undefined;

    (async () => {
      const next = {};
      await Promise.all(
        list.map(async (item, index) => {
          if (scenicSearchOverlayDesc(item)) return;
          if (!needsPlaceChatIntroHydration(item)) return;
          const summary = await fetchPlaceChatIntroSummaryForLocation(item);
          if (!summary) return;
          next[index] = summary;
        })
      );
      if (!cancelled) setIntroByKey(next);
    })();

    return () => {
      cancelled = true;
    };
  }, [candidateKey, page, candidates]);

  const goPage = (nextPage) => {
    const next = sliceSearchDisambiguationPage(candidates, nextPage, disambiguationPageSize);
    setPage(next.page);
    onPageChange?.(next.page);
  };

  if (!candidates.length) return null;

  return (
    <div className="w-full pb-16 pt-2 animate-fade-in">
      <div className="mb-5 flex items-start justify-between gap-3">
        <div>
          <h3
            data-testid="explore-search-result-title"
            className="text-base md:text-lg font-bold text-white break-keep"
          >
            {heading}
          </h3>
          <p className="mt-1 text-xs text-white/70 break-keep">
            {body}
          </p>
          <p
            className="mt-1 text-xs font-semibold text-white/80 break-keep"
            data-search-result-count={candidates.length}
          >
            {t('home.explore.searchResultCount', { count: candidates.length })}
          </p>
        </div>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="shrink-0 text-xs text-white/75 hover:text-white transition-colors"
          >
            {t('place.summary.closeShort')}
          </button>
        )}
      </div>

      {paging.totalPages > 1 ? (
        <div className="mb-3">
          <DisambiguationPager
            page={paging.page}
            totalPages={paging.totalPages}
            onPrev={() => goPage(paging.page - 1)}
            onNext={() => goPage(paging.page + 1)}
          />
        </div>
      ) : null}

      {onAskMooni ? (
        <div className="mb-3 border-b border-white/10 pb-2">
          <MooniAskRow query={String(query || '').trim()} isPopover={false} onAsk={onAskMooni} />
        </div>
      ) : null}

      <div className="flex flex-col gap-2" data-search-result-list="">
        {pageItems.map((item, index) => {
          const badgeKey = item.badge || EXPLORE_BADGE_PLACE;
          const badge = localizedExploreBadgeLabel(t, badgeKey);
          const badgeClass = BADGE_STYLES[badgeKey] || BADGE_STYLES[EXPLORE_BADGE_PLACE];
          const { primaryName, secondaryName } = getPlaceTitleLinesForLocale(item, i18n.language);
          const locationLine = buildExploreSearchLocationLine(item, i18n.language);
          const hydrated = introByKey[index]
            ? { ...item, desc: introByKey[index], placeChatIntroApplied: true }
            : item;
          const desc = resolveCardDesc(hydrated, locationLine, i18n.language, t);
          const showIntroMore = Boolean(desc) && desc.length >= SEARCH_INTRO_MORE_MIN_LEN;
          const groupTitle = localizeExploreGroupTitle(item.groupTitle, i18n.language, t);
          const prevGroup = localizeExploreGroupTitle(
            pageItems[index - 1]?.groupTitle,
            i18n.language,
            t,
          );
          const showGroup = Boolean(groupTitle) && groupTitle !== prevGroup;
          const rankBlurb = String(item.rankBlurb || '').trim();
          const thumbItem = thumbByIndex[index]
            ? { ...hydrated, imageUrl: thumbByIndex[index] }
            : hydrated;
          const isRestaurantRow =
            badgeKey === EXPLORE_BADGE_RESTAURANT || item.kind === 'restaurant';
          return (
            <React.Fragment key={item.id || `${item.name}-${item.lat}`}>
              {showGroup ? (
                <div className="flex items-center gap-2 pt-1">
                  <p className="inline-flex items-center rounded-md border border-amber-300/60 bg-amber-400/15 px-2 py-0.5 text-[11px] font-extrabold text-amber-100 break-keep">
                    {groupTitle}
                  </p>
                  <span className="h-px flex-1 bg-white/15" />
                </div>
              ) : null}
              <div className="rounded-2xl border border-white/25 bg-[#32281f]/95 shadow-[0_4px_20px_rgba(0,0,0,0.35)] hover:border-sky-300/50 hover:bg-[#3a2f25] transition-all">
            <SearchResultPressButton
              pressPayload={hydrated}
              onPress={(picked) => commitSearchSuggestion(picked, query, onSelect)}
              data-search-result-card=""
              data-search-result-name={item.name}
              className="group flex w-full items-stretch gap-3 p-3 text-left"
            >
              <SearchResultThumb
                item={thumbItem}
                kind={item.kind}
                iconSize={22}
                sizeClass="h-20 w-20 sm:h-24 sm:w-24"
                selectionCard
              />
              <div className="min-w-0 flex-1 py-0.5">
              <div className="flex items-center gap-2 mb-1 flex-wrap">
                {rankBlurb ? (
                  <span className="rounded-md border border-amber-300/50 bg-amber-400/15 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-100">
                    {rankBlurb}
                  </span>
                ) : null}
                <span className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${badgeClass}`}>
                  {badge}
                </span>
                {item.kind === 'review' ? <EditorialReviewAiChip tone="dark" /> : null}
              </div>
              <div className="text-[15px] md:text-sm font-bold text-white break-keep leading-snug">
                {primaryName || item.name}
              </div>
              {secondaryName ? (
                <div className="mt-0.5 text-[13px] text-white/90 leading-snug">{secondaryName}</div>
              ) : null}
              {locationLine ? (
                <div className="mt-1 text-[13px] text-amber-50/80 break-keep">{locationLine}</div>
              ) : null}
              {desc ? (
                <div className="relative mt-1.5 min-h-[calc(1.55em*2)]">
                  <p
                    className={`line-clamp-2 break-keep text-[13px] md:text-sm leading-[1.55] text-amber-50/90 ${
                      showIntroMore ? 'pr-[3.5rem]' : ''
                    }`}
                  >
                    {desc}
                  </p>
                  {showIntroMore ? (
                    <span
                      data-search-result-more=""
                      className="pointer-events-none absolute bottom-0 right-0 inline-flex items-center gap-0.5 bg-gradient-to-l from-[#32281f] via-[#32281f]/95 to-transparent pl-4 text-[12px] font-semibold leading-[1.55] text-sky-300 group-hover:from-[#3a2f25] group-hover:via-[#3a2f25]/95 group-hover:text-sky-200"
                      aria-hidden="true"
                    >
                      {t('place.summary.readMore')}
                      <ChevronRight size={14} className="shrink-0 opacity-80" />
                    </span>
                  ) : null}
                </div>
              ) : null}
              </div>
            </SearchResultPressButton>
              {hasExploreSearchThumbnailCredit(hydrated) ? (
                <ExploreSearchThumbnailCreditCue
                  credit={hydrated.thumbnailCredit}
                  className="mx-3 mb-2.5 -mt-0.5"
                />
              ) : null}
              {isRestaurantRow ? (
                <ExploreRestaurantMapOutboundCue
                  item={hydrated}
                  name={primaryName || item.name}
                  className="px-3 pb-3 -mt-1"
                />
              ) : null}
              </div>
            </React.Fragment>
          );
        })}
      </div>

      {paging.totalPages > 1 ? (
        <div className="mt-3">
          <DisambiguationPager
            page={paging.page}
            totalPages={paging.totalPages}
            onPrev={() => goPage(paging.page - 1)}
            onNext={() => goPage(paging.page + 1)}
          />
        </div>
      ) : null}
    </div>
  );
}

export default SearchSuggestionList;
