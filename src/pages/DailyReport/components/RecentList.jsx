import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MapPin, ChevronRight, Image as ImageIcon, PenTool, ClipboardList, Search, LayoutGrid, List as ListIcon, RectangleVertical, XCircle, User } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  MOBILE_INPUT_TEXT_CLASS,
  useDeferredViewportSyncOnBlur,
} from '../../../shared/hooks/useMobileInputViewport';
import { resolveLogbookFeedExcerpt } from '../../../utils/logbookDek.js';
import { rememberLogbookDetailReturn } from '../../../shared/navigation/logbookDetailBack.js';
import { isEditorialLogbook, publicLogbookDetailPath } from '../../../utils/logbookEditorial';
import { logbookFeedThumbImageProps } from '../../../utils/logbookImageSrc';
import LogbookResolvedImage from '../../../components/LogbookResolvedImage.jsx';
import HorizontalDragScrollRow from '../../../components/common/HorizontalDragScrollRow.jsx';
import { useLogbookFeedViewMode } from '../hooks/useLogbookFeedViewMode';
import { profileAvatarUrl } from '../../../shared/Auth/profileAvatar';
import { formatLogbookDisplayDate } from '../../../utils/logbookDisplayDate';
import { readLogbookViewCount } from '../../../utils/logbookViewCount';
import {
  logbookPlaceKey,
  logbookReadingMinutes,
  samePlaceCount,
} from '../../../utils/logbookReadingMeta';
import { GATEO_SITEMAP_ANCHOR } from '../../Home/lib/homeSitemapMenuArrivals.js';
import {
  buildLogbookTravelogueFeed,
  shouldShowLogbookChipRowFade,
  travelogueRowsForPlace,
} from '../../../utils/logbookTravelogueFeed.js';
import { LOGBOOK_FEED_TYPE } from '../../../logbookOfficialReviews/logbookFeedBranch.js';
import { logbookCommentsHref, readLogbookCommentCount, readLogbookLikeCount } from '../../../utils/logbookReactions';
import EditorialLogbookBadge from './EditorialLogbookBadge';
import LogbookPlaceRegionDropdown from './LogbookPlaceRegionDropdown.jsx';
import LogbookReadFacts from './LogbookReadFacts';
import LogbookReactionSlot from './LogbookReactionSlot';
import { useLogbookLikes } from '../hooks/useLogbookLikes';
import { usePenNameContext } from '../context/PenNameContext';
import { reportAuthorLabel } from '../utils/reportAuthor';

const GATEO_PUBLIC_SOURCE_URL = 'https://www.gateo.kr/';

function LogbookFeedThumb({ thumb, cardLayout, cardDense, isCompact }) {
  const [failed, setFailed] = useState(false);
  const iconSize = cardLayout ? (cardDense ? 24 : 32) : (isCompact ? 16 : 24);
  if (!thumb.src || failed) {
    return (
      <div className="w-full h-full flex items-center justify-center text-gray-400 bg-gray-50">
        <ImageIcon size={iconSize} />
      </div>
    );
  }
  return (
    <LogbookResolvedImage
      src={thumb.src}
      srcSet={thumb.srcSet}
      sizes={thumb.sizes}
      alt=""
      loading="lazy"
      decoding="async"
      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 opacity-90 group-hover:opacity-100"
      onError={() => setFailed(true)}
    />
  );
}

const FEED_VIEW_MODES = [
  { id: 'list', labelKey: 'logbook.recentList.viewList', Icon: ListIcon },
  { id: 'column', labelKey: 'logbook.recentList.viewColumn', Icon: RectangleVertical },
  { id: 'grid', labelKey: 'logbook.recentList.viewGrid', Icon: LayoutGrid },
];

function placeChipClass(active) {
  return `shrink-0 inline-flex max-w-[14rem] items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs transition-colors ${
    active
      ? 'border-blue-200 bg-blue-50 font-semibold text-blue-700'
      : 'border-gray-200 bg-white text-gray-600 hover:border-blue-200 hover:text-blue-700'
  }`;
}

function PlaceChipScroller({ chips, activePlace, onSelect, allLabel, groupLabel }) {
  const scrollerRef = useRef(null);
  const [showFade, setShowFade] = useState(false);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return undefined;
    const update = () => {
      const style = window.getComputedStyle(el);
      setShowFade(shouldShowLogbookChipRowFade({
        scrollWidth: el.scrollWidth,
        clientWidth: el.clientWidth,
        scrollLeft: el.scrollLeft,
        flexWrap: style.flexWrap,
      }));
    };
    update();
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(update) : null;
    observer?.observe(el);
    el.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      observer?.disconnect();
      el.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [chips]);

  return (
    <div className="flex min-w-0 items-center gap-2 pl-5 pr-3 pb-4 sm:pl-6">
      <div className="relative min-w-0 flex-1">
        <HorizontalDragScrollRow
          ref={scrollerRef}
          className="flex gap-2 overflow-x-auto overscroll-x-contain touch-pan-x [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden xl:flex-wrap xl:overflow-x-visible"
          role="group"
          aria-label={groupLabel}
          data-testid="logbook-place-chip-row"
        >
          <button
            type="button"
            onClick={() => onSelect('')}
            aria-pressed={!activePlace}
            className={placeChipClass(!activePlace)}
          >
            {allLabel}
          </button>
          {chips.map((chip) => {
            const active = activePlace === chip.name;
            return (
              <button
                key={chip.name}
                type="button"
                onClick={() => onSelect(active ? '' : chip.name)}
                aria-pressed={active}
                title={chip.name}
                className={placeChipClass(active)}
              >
                <span className="truncate">{chip.name}</span>
                <span className={`text-[10px] tabular-nums ${active ? 'text-blue-600/80' : 'text-gray-400'}`}>
                  {chip.count}
                </span>
              </button>
            );
          })}
        </HorizontalDragScrollRow>
        {showFade ? (
          <div
            aria-hidden="true"
            data-testid="logbook-place-chip-fade"
            className="pointer-events-none absolute inset-y-0 right-0 w-6 bg-gradient-to-l from-white to-transparent"
          />
        ) : null}
      </div>
      {showFade ? (
        <button
          type="button"
          data-testid="logbook-place-chip-more"
          aria-label="더 보기"
          className="inline-flex h-7 min-h-6 min-w-6 shrink-0 items-center gap-0.5 rounded-full border border-gray-200 bg-white px-2 text-[11px] font-medium text-gray-700 shadow-sm"
          onClick={() => {
            const el = scrollerRef.current;
            if (!el) return;
            el.scrollBy({ left: Math.max(120, Math.round(el.clientWidth * 0.7)), behavior: 'auto' });
          }}
        >
          더 보기
          <ChevronRight size={14} aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}

const RecentList = ({ reports, loading, isPublicMode, feedType = '', writeInList = false, onWrite }) => {
  const { t } = useTranslation();
  const { displayName: penDisplayName } = usePenNameContext();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { viewMode, setViewMode } = useLogbookFeedViewMode();
  const [searchTerm, setSearchTerm] = useState('');
  const handleSearchBlur = useDeferredViewportSyncOnBlur();
  const placeFilter = searchParams.get('location') || '';
  const activePlace = logbookPlaceKey(placeFilter);

  const travelogueFeed = useMemo(() => buildLogbookTravelogueFeed(reports), [reports]);
  const placeChips = travelogueFeed.placeChips;

  const selectPlace = (name) => {
    const next = new URLSearchParams(searchParams);
    if (!name || logbookPlaceKey(next.get('location')) === name) next.delete('location');
    else next.set('location', name);
    setSearchParams(next, { replace: true });
  };

  const filteredReports = useMemo(() => {
    const placed = travelogueRowsForPlace(travelogueFeed.rows, placeFilter);
    const term = searchTerm.toLowerCase();
    if (!term) return placed;
    return placed.filter((report) => (
      String(report.title || '').toLowerCase().includes(term)
      || String(report.content || '').toLowerCase().includes(term)
      || String(report.location || '').toLowerCase().includes(term)
    ));
  }, [travelogueFeed.rows, placeFilter, searchTerm]);

  const placeCounts = useMemo(() => {
    const counts = new Map();
    for (const chip of placeChips) counts.set(chip.name, chip.count);
    return counts;
  }, [placeChips]);
  const reactionsEnabled = isPublicMode && reports.some((report) => readLogbookLikeCount(report) != null);
  const { resolveLike, toggleLike } = useLogbookLikes(reports, reactionsEnabled);

  const isCompact = filteredReports.length > 5;
  const listTitleKey = useMemo(() => {
    if (feedType === LOGBOOK_FEED_TYPE.TRAVELOGUE) return 'logbook.recentList.titleTravelogue';
    if (!isPublicMode) return 'logbook.recentList.titleMine';
    return 'logbook.recentList.title';
  }, [feedType, isPublicMode]);
  const cardLayout = viewMode !== 'list';
  const cardDense = viewMode === 'grid' && isCompact;
  const feedGridCols =
    viewMode === 'column'
      ? '1'
      : viewMode === 'grid'
        ? isCompact
          ? '2-4'
          : '1-2'
        : 'list';
  const showPlaceRegionDropdown =
    isPublicMode && feedType === LOGBOOK_FEED_TYPE.TRAVELOGUE && placeChips.length > 0;

  if (loading) {
    return (
      <div className="bg-white/60 backdrop-blur-xl rounded-3xl border border-gray-200 p-6 shadow-sm min-h-[500px]">
        <div className="flex justify-between items-center mb-6">
          <div className="h-6 w-32 bg-gray-100 rounded animate-pulse" />
          <div className="h-8 w-48 bg-gray-100 rounded animate-pulse" />
        </div>
        <div className="space-y-4">
          {[1, 2, 3].map((i) => <div key={i} className="h-28 bg-gray-50/50 rounded-2xl animate-pulse border border-gray-100" />)}
        </div>
      </div>
    );
  }

  return (
    <div
      id={GATEO_SITEMAP_ANCHOR.LOGBOOK_TRAVELOGUES}
      className="bg-white/60 backdrop-blur-xl rounded-3xl border border-gray-200 shadow-sm overflow-hidden min-h-[500px] min-w-0 w-full flex flex-col transition-all"
    >

      <div className="border-b border-gray-200 bg-white/80 backdrop-blur-xl sticky top-0 z-10 min-w-0">
      <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:flex-wrap justify-between items-center gap-4 min-w-0">
        <h3 className="font-bold text-lg text-gray-900 flex items-center gap-2 self-start sm:self-center tracking-tight">
          <ClipboardList className="text-blue-500" size={20} aria-hidden />
          <span>{t(listTitleKey)}</span>
          {filteredReports.length > 0 ? (
            <span className="text-sm font-semibold text-gray-400 tabular-nums">{filteredReports.length}</span>
          ) : null}
        </h3>

        <div className="flex items-center gap-3 w-full sm:w-auto min-w-0 sm:max-w-full sm:flex-1 sm:justify-end">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              e.currentTarget.querySelector('input')?.blur();
            }}
            className="relative flex-1 sm:max-w-xs lg:max-w-sm min-w-0 group"
          >
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-blue-500 transition-colors pointer-events-none" size={16} />
            <input
              type="text"
              inputMode="search"
              enterKeyHint="search"
              placeholder={t('logbook.recentList.searchPlaceholder')}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onBlur={handleSearchBlur}
              className={`w-full pl-9 pr-8 py-2.5 bg-gray-50 border border-gray-200 rounded-xl ${MOBILE_INPUT_TEXT_CLASS} text-gray-900 placeholder-gray-400 focus:outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-400 transition-all`}
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                aria-label={t('logbook.recentList.clearSearch')}
              >
                <XCircle size={14} />
              </button>
            )}
          </form>

          <div className="flex bg-gray-50 p-1 rounded-xl border border-gray-200 flex-shrink-0" role="group" aria-label={t('logbook.recentList.viewGroup')}>
            {FEED_VIEW_MODES.map(({ id, labelKey, Icon }) => {
              const active = viewMode === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setViewMode(id)}
                  aria-pressed={active}
                  aria-label={t(labelKey)}
                  className={`flex items-center gap-1.5 px-2.5 py-2 rounded-lg transition-all ${
                    active
                      ? 'bg-white text-blue-600 shadow-sm border border-gray-100'
                      : 'text-gray-500 border border-transparent hover:text-gray-800 hover:bg-white/70'
                  }`}
                >
                  <Icon size={16} />
                  <span className="text-xs font-medium hidden sm:block">{t(labelKey)}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
        {showPlaceRegionDropdown ? (
          <LogbookPlaceRegionDropdown
            chips={placeChips}
            activePlace={activePlace}
            onSelect={selectPlace}
            allLabel={t('logbook.recentList.placeAll')}
            groupLabel={t('logbook.recentList.placeGroup')}
            placeholderLabel={t('logbook.recentList.placeSelect')}
          />
        ) : placeChips.length > 0 ? (
          <PlaceChipScroller
            chips={placeChips}
            activePlace={activePlace}
            onSelect={selectPlace}
            allLabel={t('logbook.recentList.placeAll')}
            groupLabel={t('logbook.recentList.placeGroup')}
          />
        ) : null}
      </div>

      <div className="p-5 sm:p-6 flex-1 bg-transparent min-w-0">
        {reports.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center pb-10 mt-10">
            <div className="w-24 h-24 bg-gray-50 rounded-full flex items-center justify-center mb-6 text-gray-400 border border-gray-200"><ClipboardList size={40} /></div>
            <p
              className={`text-gray-900 font-bold text-xl ${writeInList ? 'mb-8' : 'mb-2'}`}
            >
              {writeInList
                ? t('logbook.recentList.emptyTitleMyRecords')
                : t('logbook.recentList.emptyTitle')}
            </p>
            {writeInList ? null : (
              <p className="text-gray-500 text-sm mb-8 font-medium">{t('logbook.recentList.emptyBody')}</p>
            )}
            {writeInList ? (
              <button
                type="button"
                data-testid="logbook-my-records-write"
                onClick={() => (onWrite ? onWrite() : navigate('/blog/write'))}
                className="inline-flex min-h-10 items-center gap-2 rounded-full border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
              >
                <PenTool size={16} aria-hidden /> {t('logbook.dashboard.write')}
              </button>
            ) : (
              <button
                onClick={() => navigate('/blog/write')}
                className="flex items-center gap-2 bg-blue-50 text-blue-600 hover:bg-blue-100 px-8 py-4 rounded-full font-bold border border-blue-200 transition-all shadow-sm hover:shadow-md"
              >
                <PenTool size={18} /> {t('logbook.recentList.emptyCta')}
              </button>
            )}
          </div>
        ) : filteredReports.length === 0 ? (
          <div className="text-center py-20 text-gray-500">
            <Search size={40} className="mx-auto mb-4 opacity-30" />
            <p className="text-lg">
              {searchTerm
                ? t('logbook.recentList.noResults', { term: searchTerm })
                : t('logbook.recentList.noPlaceResults', { place: activePlace || placeFilter })}
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                if (activePlace) selectPlace('');
              }}
              className="text-blue-500 text-sm mt-3 hover:text-blue-600 underline underline-offset-4 transition-colors"
            >
              {t('logbook.recentList.showAll')}
            </button>
          </div>
        ) : (
          <>
          {writeInList ? (
            <button
              type="button"
              data-testid="logbook-my-records-write"
              onClick={() => (onWrite ? onWrite() : navigate('/blog/write'))}
              className="mb-4 inline-flex min-h-10 items-center gap-2 rounded-full border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
            >
              <PenTool size={16} aria-hidden /> {t('logbook.dashboard.write')}
            </button>
          ) : null}
          <div
            data-logbook-feed-grid
            data-logbook-feed-view={viewMode}
            data-logbook-feed-cols={feedGridCols}
            className={
            viewMode === 'column'
              ? 'grid grid-cols-1 gap-5 min-w-0 w-full'
              : viewMode === 'grid'
                ? (isCompact ? 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 min-w-0 w-full' : 'grid grid-cols-1 sm:grid-cols-2 gap-5 min-w-0 w-full')
                : `flex flex-col min-w-0 w-full ${isCompact ? 'gap-3' : 'gap-5'}`
          }
          >

            {filteredReports.map((report) => {
              const editorial = isEditorialLogbook(report);
              const thumb = logbookFeedThumbImageProps(report.images, { viewMode, isCompact });
              const detailPath = isPublicMode
                ? publicLogbookDetailPath(report)
                : `/blog/${report.id}`;
              const cardDate = formatLogbookDisplayDate(report);
              const cardExcerpt = resolveLogbookFeedExcerpt(report);
              const editorialPublicFeed = isPublicMode && editorial;
              const viewCount = isPublicMode ? readLogbookViewCount(report) : null;
              const readingMinutes = logbookReadingMinutes(report.content);
              const placeCount = samePlaceCount(placeCounts, report.location);
              const likeState = isPublicMode ? resolveLike(report) : { likeCount: null, liked: false, pending: false };
              const commentCount = isPublicMode ? readLogbookCommentCount(report) : null;

              return (
              <div
                key={report.id}
                onClick={() => {
                  rememberLogbookDetailReturn(detailPath);
                  navigate(detailPath);
                }}
                className={`
                  group bg-white border rounded-2xl transition-all cursor-pointer overflow-hidden hover:shadow-md
                  ${editorial ? 'border-indigo-200 hover:border-indigo-400 hover:bg-indigo-50/20' : 'border-gray-200 hover:border-blue-400 hover:bg-blue-50/30'}
                  ${cardLayout ? 'flex flex-col h-full' : (isCompact ? 'p-3 flex gap-4 items-center' : 'p-5 flex gap-5 items-start')}
                `}
              >
                <div className={`
                  bg-gray-100 flex-shrink-0 overflow-hidden relative
                  ${
                    cardLayout
                      ? editorialPublicFeed
                        ? 'w-full aspect-[16/10] min-h-[7.25rem] sm:min-h-[8.5rem] border-b border-indigo-100'
                        : 'w-full aspect-[16/10] border-b border-gray-200'
                      : editorialPublicFeed
                        ? isCompact
                          ? 'w-[4.25rem] h-[4.25rem] rounded-xl border border-indigo-100'
                          : 'w-28 h-28 rounded-2xl border border-indigo-100'
                        : isCompact
                          ? 'w-16 h-16 rounded-xl border border-gray-200'
                          : 'w-24 h-24 rounded-2xl border border-gray-200'
                  }
                `}>
                  <LogbookFeedThumb
                    thumb={thumb}
                    cardLayout={cardLayout}
                    cardDense={cardDense}
                    isCompact={isCompact}
                  />
                  {report.images && report.images.length > 1 && (
                    <div className="absolute bottom-2 right-2 bg-black/60 backdrop-blur-md text-white px-2 py-0.5 rounded-md text-[10px] font-semibold flex items-center gap-1 shadow-sm">
                      <ImageIcon size={10} /> +{report.images.length - 1}
                    </div>
                  )}
                </div>

                <div className={`flex-1 min-w-0 ${cardLayout ? (cardDense ? 'p-3 sm:p-4 flex flex-col h-full' : 'p-4 sm:p-5 flex flex-col h-full') : ''}`}>
                  {/* 상단 메타 행: 에디터 뱃지 / 작성자 + 발행일 */}
                  <div className="flex items-center justify-between gap-2 mb-2 text-xs">
                    <div className="flex items-center gap-1.5 min-w-0 truncate">
                      {editorialPublicFeed ? (
                        <EditorialLogbookBadge report={report} />
                      ) : isPublicMode && report.author_label ? (
                        <span className="flex items-center gap-1 text-gray-600 font-semibold truncate" title={t('logbook.common.author')}>
                          {profileAvatarUrl(report.author_avatar) ? (
                            <img src={profileAvatarUrl(report.author_avatar)} alt="" className="w-4 h-4 rounded-full object-cover shrink-0" />
                          ) : (
                            <User size={12} className="text-gray-400 shrink-0" />
                          )}
                          <span className="truncate">{report.author_label}</span>
                        </span>
                      ) : !isPublicMode ? (
                        <span className="flex items-center gap-1 text-gray-600 font-semibold truncate" title={t('logbook.common.author')}>
                          <User size={12} className="text-gray-400 shrink-0" />
                          <span className="truncate">{reportAuthorLabel(report.user_id, penDisplayName)}</span>
                        </span>
                      ) : (
                        <span className="text-[11px] font-medium text-gray-400">
                          {t('logbook.common.traveler')}
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-gray-400 whitespace-nowrap shrink-0 font-medium">
                      {cardDate}
                    </span>
                  </div>

                  <div className={`flex justify-between gap-2 ${isCompact && viewMode === 'list' ? 'items-center' : 'items-start mb-1.5'}`}>
                    <h4
                      title={report.title}
                      className={`font-semibold text-gray-900 transition-colors tracking-tight min-w-0 flex-1 break-keep break-words ${editorial ? 'group-hover:text-indigo-700' : 'group-hover:text-blue-600'} ${
                        cardLayout
                          ? `line-clamp-2 leading-snug ${
                              viewMode === 'column' ? 'text-base' : cardDense ? 'text-sm' : 'text-sm sm:text-base'
                            }`
                          : viewMode === 'list' && isCompact
                            ? 'line-clamp-1 text-sm'
                            : 'line-clamp-2 text-sm sm:text-base'
                      }`}
                    >
                      {report.title}
                    </h4>
                  </div>

                  {cardExcerpt && (
                    <p
                      className={`leading-relaxed break-keep break-words ${
                        editorialPublicFeed
                          ? `text-indigo-950/85 font-medium ${viewMode === 'column' ? 'text-sm' : 'text-xs sm:text-[13px] line-clamp-2'}`
                          : 'text-gray-500 font-normal'
                      } ${
                        cardLayout
                          ? viewMode === 'column'
                            ? 'line-clamp-3 mb-4 flex-1 text-sm'
                            : cardDense
                              ? 'line-clamp-2 mb-3 flex-1 text-xs'
                              : 'line-clamp-2 mb-4 flex-1 text-xs sm:text-sm'
                          : isCompact
                            ? 'line-clamp-1 mt-1 text-xs'
                            : 'line-clamp-2 mt-1 text-xs sm:text-sm'
                      }`}
                    >
                      {cardExcerpt}
                    </p>
                  )}

                  <div className={`flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs text-gray-400 font-medium ${viewMode === 'list' ? (isCompact ? 'mt-1' : 'mt-3') : (cardDense ? 'mt-auto pt-2.5 border-t border-gray-100' : 'mt-auto pt-3 border-t border-gray-100')}`}>
                    <span className="flex items-center gap-1 truncate text-gray-500 shrink min-w-0" title={report.location}>
                      <MapPin size={12} className="text-gray-400 shrink-0" />
                      <span className="truncate">{report.location}</span>
                    </span>

                    <div className="flex items-center gap-2.5 shrink-0 ml-auto">
                      <LogbookReadFacts
                        minutes={readingMinutes}
                        placeCount={placeCount}
                        viewCount={viewCount}
                      />
                      <LogbookReactionSlot
                        likeCount={likeState.likeCount}
                        commentCount={commentCount}
                        liked={likeState.liked}
                        pending={likeState.pending}
                        commentHref={logbookCommentsHref(detailPath)}
                        onToggleLike={() => toggleLike(report)}
                      />
                    </div>
                  </div>

                  {isPublicMode && !editorial && (
                    <div
                      className={`flex min-w-0 max-w-full flex-wrap items-center gap-x-1.5 gap-y-0.5 ${
                        cardLayout
                          ? 'mt-2 pt-2 border-t border-dashed border-gray-100'
                          : isCompact
                            ? 'mt-1.5'
                            : 'mt-2'
                      }`}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <span className="shrink-0 rounded-md border border-gray-200 bg-gray-50 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-gray-500">
                        출처 · GATEO
                      </span>
                      <a
                        href={GATEO_PUBLIC_SOURCE_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-w-0 max-w-full truncate text-[10px] text-blue-600 hover:text-blue-700 hover:underline sm:text-xs"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {GATEO_PUBLIC_SOURCE_URL}
                      </a>
                    </div>
                  )}
                </div>

                {viewMode === 'list' && !isCompact && (
                  <div className="self-center text-gray-400 group-hover:text-blue-500 group-hover:translate-x-1.5 transition-all hidden sm:block pr-2">
                    <ChevronRight size={20} />
                  </div>
                )}
              </div>
            );
            })}
          </div>
          </>
        )}
      </div>

      {filteredReports.length > 0 && (
        <div className="bg-gray-50 border-t border-gray-200 p-3.5 text-center flex-shrink-0 text-xs text-gray-500 font-medium tracking-wide">
          {t('logbook.recentList.footer', { count: filteredReports.length })}
        </div>
      )}
    </div>
  );
};

export default RecentList;
