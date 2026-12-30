import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { PenTool, BookOpen, Globe, Sailboat, Sparkles, Calendar } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { sanitizeAuthPostLoginPath } from '../../shared/Auth/authPostLoginPath.js';
import { stashAuthOAuthPostLoginPath } from '../../shared/Auth/authOAuthPostLoginStorage.js';
import { isGateoLogbookMyRecordsEnabled } from '../../shared/gateoFeatureFlags.js';

import SEO from '../../components/SEO';
import AICurationCard from './components/AICurationCard';
import CalendarCard from './components/CalendarCard';
import RecentList from './components/RecentList';
import LogbookOfficialReviewHubCard from './components/LogbookOfficialReviewHubCard';
import LogbookFeedBranchChips from './components/LogbookFeedBranchChips';
import { useDashboardData } from './hooks/useDashboardData';
import { logbookPlaceKey } from '../../utils/logbookReadingMeta';
import { buildLogbookTravelogueFeed, travelogueRowsForPlace } from '../../utils/logbookTravelogueFeed.js';
import { isLogbookOfficialReviewHubActive } from '../../utils/logbookReviewFilterFlag.js';
import { trackEvent } from '../../shared/analytics/trackEvent.js';
import { useLogbookOfficialReviewHub } from '../../logbookOfficialReviews/useLogbookOfficialReviewHub.js';
import {
  applyLogbookFeedTypeToSearchParams,
  LOGBOOK_FEED_TYPE,
  parseLogbookFeedType,
} from '../../logbookOfficialReviews/logbookFeedBranch.js';
import { resolveLogbookPublicDashboardSubtitle } from './logbookPublicDashboardSubtitle.js';
import { useLogbookSitemapMenuArrival } from './hooks/useLogbookSitemapMenuArrival.js';
import { GATEO_SITEMAP_ANCHOR } from '../Home/lib/homeSitemapMenuArrivals.js';

const MY_RECORDS_PATH = '/blog?tab=mine';

function readLogbookMainScrollTop() {
  const scroller = document.querySelector('[data-logbook-main-scroll]');
  return scroller instanceof HTMLElement ? scroller.scrollTop : 0;
}

const Dashboard = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const heldMainScrollRef = useRef(0);

  useLayoutEffect(() => {
    const top = heldMainScrollRef.current;
    if (top <= 0) return undefined;
    const apply = () => {
      const el = document.querySelector('[data-logbook-main-scroll]');
      if (el instanceof HTMLElement) el.scrollTop = top;
    };
    apply();
    const raf = requestAnimationFrame(apply);
    heldMainScrollRef.current = 0;
    return () => cancelAnimationFrame(raf);
  });
  const locationFilter = searchParams.get('location');
  const blogPlaceFilterActive = Boolean(logbookPlaceKey(locationFilter));
  const feedType = parseLogbookFeedType(searchParams);

  const [showCuration, setShowCuration] = useState(false);
  const [showCalendar, setShowCalendar] = useState(false);
  const {
    loading, reports, viewYear, viewMonth,
    calendarDays,
    handlePrevMonth, handleNextMonth, isPublicMode, user
  } = useDashboardData() || {};
  const showMineCalendar = !isPublicMode;
  if (isPublicMode && showCalendar) setShowCalendar(false);

  const isMobileViewport = () => window.matchMedia('(max-width: 1023px)').matches;

  useLogbookSitemapMenuArrival({
    isPublicMode,
    showMineCalendar,
    setShowCuration,
    setShowCalendar,
    isMobileViewport,
  });

  const handleCurationToggle = () => {
    setShowCuration((prev) => {
      const next = !prev;
      if (next && isMobileViewport()) setShowCalendar(false);
      return next;
    });
  };

  const handleCalendarToggle = () => {
    setShowCalendar((prev) => {
      const next = !prev;
      if (next && isMobileViewport()) setShowCuration(false);
      return next;
    });
  };

  const {
    enabled: officialReviewHubEnabled,
    isLoading: officialReviewsLoading,
    loadFailed: officialReviewsLoadFailed,
    totalCount: officialReviewCount,
  } = useLogbookOfficialReviewHub();

  const travelogueFeed = useMemo(
    () => buildLogbookTravelogueFeed(reports || []),
    [reports],
  );
  const filteredReports = useMemo(
    () => travelogueRowsForPlace(travelogueFeed.rows, locationFilter),
    [travelogueFeed.rows, locationFilter],
  );

  const publicSubtitle =
    isPublicMode &&
    resolveLogbookPublicDashboardSubtitle({
      reportsLoading: Boolean(loading),
      travelogueCount: travelogueFeed.count,
      reviewHubEnabled: officialReviewHubEnabled,
      reviewsLoading: officialReviewsLoading,
      reviewsLoadFailed: officialReviewsLoadFailed,
      reviewCount: officialReviewCount,
      locationFilter,
      filteredTravelogueCount: filteredReports.length,
      t,
    });

  const myRecordsEnabled = isGateoLogbookMyRecordsEnabled();
  const showMyRecords = myRecordsEnabled && !isPublicMode;
  const mineLoginNotice = showMyRecords && !loading && !user;

  const handleWriteClick = () => {
    trackEvent('logbook_write_click', {
      tab: searchParams.get('tab') === 'mine' ? 'mine' : 'public',
    });
    navigate('/blog/write');
  };

  const handleOpenMyRecords = () => {
    heldMainScrollRef.current = readLogbookMainScrollTop();
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set('tab', 'mine');
      return next;
    });
    trackEvent('logbook_tab_select', {
      tab: 'mine',
      logged_in: Boolean(user),
    });
  };

  const handleViewExploreFeed = () => {
    heldMainScrollRef.current = readLogbookMainScrollTop();
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete('tab');
      return next;
    });
    trackEvent('logbook_tab_select', {
      tab: 'public',
      logged_in: Boolean(user),
    });
  };

  const handleMineLogin = () => {
    const returnTo = sanitizeAuthPostLoginPath(
      `${window.location.pathname}${window.location.search}`,
      MY_RECORDS_PATH,
    );
    const target = returnTo.includes('tab=mine') ? returnTo : MY_RECORDS_PATH;
    stashAuthOAuthPostLoginPath(target);
    navigate('/auth/login', { state: { from: target } });
  };

  const handleFeedTypeChange = (nextType) => {
    setSearchParams((prev) => applyLogbookFeedTypeToSearchParams(prev, nextType), { replace: false });
  };

  const writeCta = !myRecordsEnabled ? (
    <button
      type="button"
      data-testid="logbook-write-cta"
      onClick={handleWriteClick}
      className="flex shrink-0 items-center justify-center gap-1 sm:gap-2 min-h-11 px-2.5 sm:px-5 py-2 rounded-full text-sm font-semibold border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 hover:text-gray-900 hover:border-gray-300 transition-colors active:scale-[0.98]"
    >
      <PenTool size={16} className="shrink-0 sm:w-[18px] sm:h-[18px]" aria-hidden />
      <span className="tracking-tight text-xs sm:text-sm whitespace-nowrap">
        {t('logbook.dashboard.write')}
      </span>
    </button>
  ) : null;

  const headerActions = (
    <div className="ml-auto flex flex-nowrap items-center justify-end gap-1.5 min-w-0">
      {myRecordsEnabled ? (
        <button
          type="button"
          data-testid="logbook-my-records-cta"
          onClick={handleOpenMyRecords}
          aria-pressed={!isPublicMode}
          className={`flex shrink-0 items-center justify-center gap-1 sm:gap-2 min-h-11 px-2.5 sm:px-5 py-2 rounded-full text-sm font-semibold transition-colors active:scale-[0.98] ${
            !isPublicMode
              ? 'bg-blue-600 border border-blue-600 text-white shadow-sm hover:bg-blue-700 hover:border-blue-700'
              : 'border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 hover:text-gray-900 hover:border-gray-300'
          }`}
        >
          <BookOpen size={16} className="shrink-0 sm:w-[18px] sm:h-[18px]" aria-hidden />
          <span className="tracking-tight text-xs sm:text-sm whitespace-nowrap">
            {t('logbook.dashboard.tabMine')}
          </span>
        </button>
      ) : (
        writeCta
      )}

      <button
        onClick={handleCurationToggle}
        aria-pressed={showCuration}
        className={`flex shrink-0 items-center justify-center gap-1 sm:gap-2 min-h-11 px-2.5 sm:px-4 py-2 rounded-full font-semibold sm:font-medium transition-all whitespace-nowrap ${
          showCuration
            ? 'bg-indigo-100 text-indigo-700 ring-1 ring-indigo-300'
            : 'bg-gray-100 text-gray-600 border border-gray-200 hover:bg-gray-200 hover:text-gray-800'
        }`}
      >
        <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
        <span className="text-xs sm:text-sm">{t('logbook.dashboard.curation')}</span>
      </button>

      {showMineCalendar ? (
      <button
        type="button"
        data-testid="logbook-calendar-toggle"
        onClick={handleCalendarToggle}
        aria-pressed={showCalendar}
        className={`flex shrink-0 items-center justify-center gap-1 sm:gap-2 min-h-11 px-2.5 sm:px-4 py-2 rounded-full font-semibold sm:font-medium transition-all whitespace-nowrap ${
          showCalendar
            ? 'bg-indigo-100 text-indigo-700 ring-1 ring-indigo-300'
            : 'bg-gray-100 text-gray-600 border border-gray-200 hover:bg-gray-200 hover:text-gray-800'
        }`}
      >
        <Calendar className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
        <span className="text-xs sm:text-sm">{t('logbook.dashboard.calendar')}</span>
      </button>
      ) : null}
    </div>
  );

  const showReviews =
    isPublicMode &&
    isLogbookOfficialReviewHubActive() &&
    feedType !== LOGBOOK_FEED_TYPE.TRAVELOGUE;
  const showTravelogues = !isPublicMode || feedType !== LOGBOOK_FEED_TYPE.REVIEW;
  const reviewHub = showReviews ? (
    <LogbookOfficialReviewHubCard blogLocationFilter={locationFilter} />
  ) : null;
  const travelogues = showTravelogues ? (
    <RecentList reports={reports || []}
      loading={loading}
      isPublicMode={isPublicMode}
      feedType={feedType}
      writeInList={showMyRecords && Boolean(user)}
      onWrite={handleWriteClick}
    />
  ) : null;
  const placeFilterLeads = isPublicMode && blogPlaceFilterActive && feedType === '';

  const handleTabChange = (tab) => {
    const newParams = new URLSearchParams(searchParams);
    const analyticsTab = tab === 'mine' ? 'mine' : 'public';
    if (tab === 'mine') {
      newParams.set('tab', 'mine');
    } else {
      newParams.set('tab', 'public');
    }
    setSearchParams(newParams);
    trackEvent('logbook_tab_select', {
      tab: analyticsTab,
      logged_in: Boolean(user),
    });
  };

  return (
    <div className="min-h-screen bg-white text-gray-900 font-sans relative">
      <SEO
        title={t('logbook.seo.title')}
        description={t('logbook.seo.description')}
        keywords={t('logbook.seo.keywords')}
        url="/blog"
      />
      <div className="max-w-7xl mx-auto min-w-0 pt-8 px-4 sm:px-6 pb-20">

        <div className="mb-6 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <div className="flex min-w-0 items-center gap-2">
              <Sailboat className="shrink-0 text-blue-500" size={24} aria-hidden data-testid="logbook-dashboard-sailboat-icon" />
              <h2
                data-testid="logbook-dashboard-heading"
                className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight drop-shadow-sm"
              >
                {isPublicMode ? t('logbook.dashboard.titlePublic') : t('logbook.dashboard.titleMine')}
              </h2>
            </div>
            {!user ? headerActions : null}
          </div>

          <p
            data-testid="logbook-dashboard-subtitle"
            className="text-gray-500 text-sm font-medium flex flex-wrap gap-2 items-center"
          >
            {isPublicMode
              ? publicSubtitle
              : mineLoginNotice
                ? null
                : loading
                  ? t('logbook.dashboard.syncing')
                  : t('logbook.dashboard.countPrivateSummary', { count: reports.length })}
          </p>

          {showMyRecords ? (
            <button
              type="button"
              data-testid="logbook-view-explore-feed"
              onClick={handleViewExploreFeed}
              className="inline-flex min-h-11 items-center gap-1.5 self-start text-sm font-semibold text-blue-600 hover:text-blue-700"
            >
              <Globe size={16} className="shrink-0" aria-hidden />
              <span>{t('logbook.dashboard.viewExploreFeed')}</span>
            </button>
          ) : null}

          {!myRecordsEnabled && user ? (
          <div
            data-testid="logbook-dashboard-tab-toolbar"
            className="flex w-full min-w-0 flex-col gap-2 min-[480px]:flex-row min-[480px]:flex-nowrap min-[480px]:items-center min-[480px]:justify-between"
          >
              <div
                data-testid="logbook-dashboard-tabs"
                className="flex w-full min-w-0 shrink-0 flex-nowrap bg-gray-100 p-1 rounded-lg self-start"
              >
                <button
                  type="button"
                  onClick={() => handleTabChange('public')}
                  className={`shrink-0 whitespace-nowrap px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                    isPublicMode ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'
                  }`}
                >
                  {t('logbook.dashboard.tabFeed')}
                </button>
                <button
                  type="button"
                  onClick={() => handleTabChange('mine')}
                  className={`shrink-0 whitespace-nowrap px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                    !isPublicMode ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'
                  }`}
                >
                  {t('logbook.dashboard.tabMine')}
                </button>
              </div>
            <div
              data-testid="logbook-dashboard-header-actions"
              className="flex w-full min-w-0 justify-end min-[480px]:w-auto min-[480px]:ml-auto"
            >
              {headerActions}
            </div>
          </div>
          ) : user ? (
            <div data-testid="logbook-dashboard-header-actions" className="flex w-full min-w-0 justify-end">
              {headerActions}
            </div>
          ) : null}
        </div>

        {(showCuration || (showCalendar && showMineCalendar)) && (
          <div
            className={`grid gap-4 sm:gap-6 mb-6 items-stretch animate-fade-in ${
              showCuration && showCalendar && showMineCalendar ? 'grid-cols-1 lg:grid-cols-3' : 'grid-cols-1'
            }`}
          >
            {showCuration && (
              <div
                id={GATEO_SITEMAP_ANCHOR.LOGBOOK_CURATION}
                className={showCalendar && showMineCalendar ? 'col-span-1 lg:col-span-2 h-full' : 'h-full'}
              >
                <AICurationCard />
              </div>
            )}

            {showCalendar && showMineCalendar && (
              <div
                id={GATEO_SITEMAP_ANCHOR.LOGBOOK_CALENDAR}
                data-testid="logbook-calendar-card"
                className={`h-full ${showCuration ? 'col-span-1' : 'max-w-md'}`}
              >
                <CalendarCard
                  viewYear={viewYear} viewMonth={viewMonth}
                  calendarDays={calendarDays}
                  onPrevMonth={handlePrevMonth} onNextMonth={handleNextMonth}
                  isPublicMode={isPublicMode}
                />
              </div>
            )}
          </div>
        )}

        {isPublicMode ? (
          <LogbookFeedBranchChips
            active={feedType}
            reviewCount={officialReviewCount}
            travelogueCount={blogPlaceFilterActive ? filteredReports.length : travelogueFeed.count}
            reviewsPending={officialReviewHubEnabled && officialReviewsLoading && officialReviewCount === 0}
            traveloguesPending={Boolean(loading) && (reports || []).length === 0}
            onChange={handleFeedTypeChange}
          />
        ) : null}

        {mineLoginNotice ? (
          <div
            data-testid="logbook-my-records-login"
            className="rounded-3xl border border-gray-200 bg-white p-8 text-center shadow-sm"
          >
            <p className="text-lg font-bold text-gray-900">{t('logbook.dashboard.mineLoginTitle')}</p>
            <button
              type="button"
              data-testid="logbook-my-records-login-button"
              onClick={handleMineLogin}
              className="mt-6 inline-flex min-h-11 items-center justify-center rounded-full bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
            >
              {t('logbook.common.loginSignup')}
            </button>
          </div>
        ) : placeFilterLeads ? (
          <>
            {travelogues}
            {reviewHub}
          </>
        ) : (
          <>
            {reviewHub}
            {travelogues}
          </>
        )}

      </div>
    </div>
  );
};

export default Dashboard;
