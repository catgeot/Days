import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Home } from 'lucide-react';
import SEO from '../../components/SEO';
import GateoOffHomeSitemapMenu from '../../shared/navigation/GateoOffHomeSitemapMenu.jsx';
import { useLocale } from '../../i18n/LocaleProvider';
import CalendarMonthGrid from './components/CalendarMonthGrid.jsx';
import CalendarHubListCard from './components/CalendarHubListCard.jsx';
import AnniversaryDetailCard from './components/AnniversaryDetailCard.jsx';
import {
  CALENDAR_HUB_TABS,
  normalizeCalendarHubTab,
} from './lib/calendarHubTabs.js';
import {
  defaultViewMonth,
  formatCalendarHubItemSub,
  seoulTodayIso,
  monthRangeDayMarkers,
  nextMonthDayIsoAfter,
  parseIsoDate,
  rangeOverlapsMonth,
  sortedMonthDaysWithItems,
  toIsoDate,
  ymdToIso,
} from './lib/calendarMonthModel.js';
import {
  anniversaryDisplayTitle,
  anniversaryLocationLine,
  getHistoryAnniversaries,
  getHistoryAnniversaryById,
  getHistoryAnniversaryByItemKey,
} from './lib/historyAnniversaries.js';
import {
  buildCalendarHubSearchParams,
  defaultSelectedIsoForMonth,
  parseCalendarDateParam,
  selectedIsoForMonthNavigation,
} from './lib/calendarHubSearchParams.js';
import { consumeCalendarHubScroll } from './lib/calendarHubReturn.js';
import {
  formatCalendarHubSelectedDayHeadline,
  groupCalendarHubDayListItems,
} from './lib/calendarDayListGroups.js';
import {
  fetchPublishedEditorialSlugSet,
  resolveAnniversaryBlogSlug,
} from './lib/anniversaryEditorialBlog.js';
import worldEventsData from '../Home/data/worldEvents.json' with { type: 'json' };
import {
  formatWorldEventDateRange,
  getWorldEventTitle,
} from '../../utils/worldEvents';
import { fetchKoreaFestivalsRolling12 } from '../Korea/fetchKoreaFestivalsWindow';
import { mergeManualFestivalsIntoFestivalItems } from '../Korea/manualFestivalEntries';
import {
  formatFestivalDetailDateRange,
  seoulTodayYmd,
} from '../Korea/festivalDateFilter';
function hrefWithLocale(path, locale) {
  if (locale !== 'en') return path;
  return path.includes('?') ? `${path}&lang=en` : `${path}?lang=en`;
}

function tabButtonClass(active) {
  return `min-w-0 flex-1 rounded-full border px-1 py-2 text-center text-[11px] font-bold leading-[1.2] transition-colors sm:px-2 sm:text-[12px] ${
    active
      ? 'border-amber-700 bg-amber-700 text-white shadow-sm'
      : 'border-amber-200 bg-white text-amber-950 hover:border-amber-300 hover:bg-amber-50'
  }`;
}

function formatDayLabel(iso, locale) {
  const p = parseIsoDate(iso);
  if (!p) return iso;
  if (locale === 'en') {
    return new Date(p.year, p.month - 1, p.day).toLocaleString('en-US', {
      month: 'long',
      day: 'numeric',
    });
  }
  return `${p.month}월 ${p.day}일`;
}

function formatMonthName(month, locale) {
  if (locale === 'en') {
    return new Date(2027, month - 1, 1).toLocaleString('en-US', { month: 'long' });
  }
  return `${month}월`;
}

function buildMonthItemRanges(
  activeTab,
  year,
  month,
  { anniversaries, festivalItems, worldEvents },
) {
  if (activeTab === 'anniversaries') {
    return anniversaries
      .filter((item) => {
        const p = parseIsoDate(item.date);
        return p && p.year === year && p.month === month;
      })
      .map((item) => ({ startIso: item.date, endIso: item.date }));
  }
  if (activeTab === 'world-events') {
    return worldEvents
      .filter((event) => rangeOverlapsMonth(event.startDate, event.endDate, year, month))
      .map((event) => ({
        startIso: event.startDate,
        endIso: event.endDate || event.startDate,
      }));
  }
  return (festivalItems ?? [])
    .filter((item) => {
      const start = ymdToIso(item.eventStartDate);
      const end = ymdToIso(item.eventEndDate || item.eventStartDate);
      return rangeOverlapsMonth(start, end, year, month);
    })
    .map((item) => {
      const start = ymdToIso(item.eventStartDate);
      const end = ymdToIso(item.eventEndDate || item.eventStartDate);
      return { startIso: start, endIso: end };
    });
}

export default function CalendarHubPage() {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const mainScrollRef = useRef(null);

  const activeTab = normalizeCalendarHubTab(searchParams.get('tab'));
  const monthParam = searchParams.get('month');

  const initialMonth = useMemo(() => {
    const m = String(monthParam || '').match(/^(\d{4})-(\d{2})$/);
    if (m) return { year: Number(m[1]), month: Number(m[2]) };
    return defaultViewMonth();
  }, [monthParam]);

  const [viewYear, setViewYear] = useState(initialMonth.year);
  const [viewMonth, setViewMonth] = useState(initialMonth.month);
  const [selectedIso, setSelectedIso] = useState(() => {
    const def = defaultViewMonth();
    if (viewYear === def.year && viewMonth === def.month) {
      const ymd = seoulTodayYmd();
      return ymdToIso(ymd);
    }
    return toIsoDate(viewYear, viewMonth, 1);
  });
  const [selectedAnniversaryId, setSelectedAnniversaryId] = useState(null);
  const [anniversaryDetailDismissed, setAnniversaryDetailDismissed] = useState(false);
  const [publishedEditorialSlugs, setPublishedEditorialSlugs] = useState(
    () => new Set(),
  );

  const [festivalState, setFestivalState] = useState({
    loading: false,
    error: '',
    items: [],
  });

  const urlPushFromStateRef = useRef(false);
  const appliedParamsKeyRef = useRef('');

  useEffect(() => {
    if (activeTab !== 'korea-festivals') return undefined;
    let cancelled = false;
    setFestivalState((s) => ({ ...s, loading: true, error: '' }));
    fetchKoreaFestivalsRolling12()
      .then((res) => {
        if (cancelled) return;
        if (!res.ok) {
          setFestivalState({ loading: false, error: res.error || '', items: [] });
          return;
        }
        const merged = mergeManualFestivalsIntoFestivalItems(res.items);
        setFestivalState({ loading: false, error: '', items: merged });
      })
      .catch(() => {
        if (!cancelled) {
          setFestivalState({
            loading: false,
            error: t('calendarHub.festivalLoadError'),
            items: [],
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [activeTab, t]);

  useEffect(() => {
    let cancelled = false;
    fetchPublishedEditorialSlugSet()
      .then((slugSet) => {
        if (!cancelled) setPublishedEditorialSlugs(slugSet);
      })
      .catch(() => {
        if (!cancelled) setPublishedEditorialSlugs(new Set());
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const anniversaries = useMemo(() => getHistoryAnniversaries(), []);

  const monthAnniversaryItems = useMemo(
    () =>
      anniversaries.filter((item) => {
        const p = parseIsoDate(item.date);
        return p && p.year === viewYear && p.month === viewMonth;
      }),
    [anniversaries, viewYear, viewMonth],
  );

  const monthWorldEvents = useMemo(() => {
    return (worldEventsData.events ?? []).filter((event) =>
      rangeOverlapsMonth(event.startDate, event.endDate, viewYear, viewMonth),
    );
  }, [viewYear, viewMonth]);

  const monthFestivals = useMemo(() => {
    return (festivalState.items ?? []).filter((item) => {
      const start = ymdToIso(item.eventStartDate);
      const end = ymdToIso(item.eventEndDate || item.eventStartDate);
      return rangeOverlapsMonth(start, end, viewYear, viewMonth);
    });
  }, [festivalState.items, viewYear, viewMonth]);

  const monthItemRanges = useMemo(
    () =>
      buildMonthItemRanges(activeTab, viewYear, viewMonth, {
        anniversaries,
        festivalItems: festivalState.items,
        worldEvents: worldEventsData.events ?? [],
      }),
    [activeTab, anniversaries, festivalState.items, viewMonth, viewYear],
  );

  const { startDays } = useMemo(
    () => monthRangeDayMarkers(monthItemRanges, viewYear, viewMonth),
    [monthItemRanges, viewYear, viewMonth],
  );

  const calendarReturnTo = useMemo(() => {
    const qs = buildCalendarHubSearchParams(searchParams, {
      activeTab,
      viewYear,
      viewMonth,
      selectedIso,
      itemId:
        selectedAnniversaryId ||
        (activeTab === 'anniversaries' ? searchParams.get('item') : null),
    });
    return hrefWithLocale(`/calendar?${qs}`, locale);
  }, [
    activeTab,
    locale,
    searchParams,
    selectedAnniversaryId,
    selectedIso,
    viewMonth,
    viewYear,
  ]);

  const sortedDaysWithItems = useMemo(
    () => sortedMonthDaysWithItems(monthItemRanges, viewYear, viewMonth),
    [monthItemRanges, viewYear, viewMonth],
  );

  const dayListItems = useMemo(() => {
    const todayIso = seoulTodayIso();
    if (activeTab === 'anniversaries') {
      return monthAnniversaryItems
        .filter((item) => item.date === selectedIso)
        .map((item) => ({
          kind: 'anniversary',
          id: item.id,
          title: anniversaryDisplayTitle(item, locale),
          sub: anniversaryLocationLine(item, locale),
          dateIso: item.date,
          startIso: item.date,
          endIso: item.date,
        }));
    }
    if (activeTab === 'world-events') {
      return monthWorldEvents
        .filter((event) => {
          const start = event.startDate;
          const end = event.endDate || start;
          return start && selectedIso >= start && selectedIso <= end;
        })
        .map((event) => {
          const start = event.startDate;
          const end = event.endDate || start;
          return {
            kind: 'world-event',
            id: event.id,
            title: getWorldEventTitle(event, locale),
            sub: formatCalendarHubItemSub(
              formatWorldEventDateRange(event, locale),
              selectedIso,
              start,
              end,
              todayIso,
              locale,
            ),
            event,
            startIso: start,
            endIso: end,
          };
        });
    }
    return monthFestivals
      .filter((item) => {
        const start = ymdToIso(item.eventStartDate);
        const end = ymdToIso(item.eventEndDate || item.eventStartDate);
        return start && selectedIso >= start && selectedIso <= end;
      })
      .map((item) => {
        const start = ymdToIso(item.eventStartDate);
        const end = ymdToIso(item.eventEndDate || item.eventStartDate);
        return {
          kind: 'festival',
          id: String(item.contentId || item.contentid),
          title: locale === 'en' && item.titleEn ? item.titleEn : item.title,
          sub: formatCalendarHubItemSub(
            formatFestivalDetailDateRange(
              item.eventStartDate,
              item.eventEndDate,
              seoulTodayYmd(),
              locale,
            ),
            selectedIso,
            start,
            end,
            todayIso,
            locale,
          ),
          contentId: String(item.contentId || item.contentid),
          startIso: start,
          endIso: end,
        };
      });
  }, [
    activeTab,
    locale,
    monthAnniversaryItems,
    monthFestivals,
    monthWorldEvents,
    selectedIso,
    viewMonth,
    viewYear,
  ]);

  const dayListGroups = useMemo(
    () =>
      groupCalendarHubDayListItems(dayListItems, selectedIso, (row) => ({
        startIso: row.startIso,
        endIso: row.endIso,
      })),
    [dayListItems, selectedIso],
  );

  const flatDayListItems = useMemo(
    () => dayListGroups.flatMap((group) => group.items),
    [dayListGroups],
  );

  const sortedDaysFor = useCallback(
    (tab, year, month) => {
      const ranges = buildMonthItemRanges(tab, year, month, {
        anniversaries,
        festivalItems: festivalState.items,
        worldEvents: worldEventsData.events ?? [],
      });
      return sortedMonthDaysWithItems(ranges, year, month);
    },
    [anniversaries, festivalState.items],
  );

  const pushCalendarStateToUrl = useCallback(
    (patch, { replace = false } = {}) => {
      const nextState = {
        activeTab: patch.activeTab ?? activeTab,
        viewYear: patch.viewYear ?? viewYear,
        viewMonth: patch.viewMonth ?? viewMonth,
        selectedIso: patch.selectedIso ?? selectedIso,
        itemId:
          patch.itemId !== undefined
            ? patch.itemId
            : activeTab === 'anniversaries'
              ? selectedAnniversaryId
              : null,
      };
      const next = buildCalendarHubSearchParams(searchParams, nextState);
      const key = next.toString();
      if (key === new URLSearchParams(searchParams).toString()) return;
      urlPushFromStateRef.current = true;
      appliedParamsKeyRef.current = key;
      setSearchParams(next, { replace });
    },
    [
      activeTab,
      searchParams,
      selectedAnniversaryId,
      selectedIso,
      setSearchParams,
      viewMonth,
      viewYear,
    ],
  );

  useEffect(() => {
    const key = searchParams.toString();
    if (urlPushFromStateRef.current) {
      urlPushFromStateRef.current = false;
      appliedParamsKeyRef.current = key;
      return;
    }
    if (appliedParamsKeyRef.current === key) return;
    appliedParamsKeyRef.current = key;

    const tab = normalizeCalendarHubTab(searchParams.get('tab'));
    const monthParam = searchParams.get('month');
    const m = String(monthParam || '').match(/^(\d{4})-(\d{2})$/);
    let year = m ? Number(m[1]) : defaultViewMonth().year;
    let month = m ? Number(m[2]) : defaultViewMonth().month;
    if (month < 1 || month > 12) {
      const def = defaultViewMonth();
      year = def.year;
      month = def.month;
    }

    const annFromItem = getHistoryAnniversaryByItemKey(searchParams.get('item'));
    let dateIso = parseCalendarDateParam(searchParams.get('date'));
    if (dateIso) {
      const p = parseIsoDate(dateIso);
      if (p) {
        year = p.year;
        month = p.month;
      } else {
        dateIso = null;
      }
    }
    if (annFromItem) {
      dateIso = annFromItem.date;
      const p = parseIsoDate(annFromItem.date);
      if (p) {
        year = p.year;
        month = p.month;
      }
    }

    const days = sortedDaysFor(tab, year, month);
    if (!dateIso) {
      dateIso = defaultSelectedIsoForMonth(year, month, days);
    } else {
      const p = parseIsoDate(dateIso);
      if (!p || p.year !== year || p.month !== month) {
        dateIso = defaultSelectedIsoForMonth(year, month, days);
      }
    }

    setViewYear(year);
    setViewMonth(month);
    setSelectedIso(dateIso);
    setAnniversaryDetailDismissed(false);
    if (annFromItem && tab === 'anniversaries') {
      setSelectedAnniversaryId(annFromItem.id);
    } else {
      setSelectedAnniversaryId(null);
    }
  }, [searchParams, sortedDaysFor]);

  const applyViewMonth = useCallback(
    (y, m, { push = true, replace = false } = {}) => {
      const days = sortedDaysFor(activeTab, y, m);
      const nextIso = selectedIsoForMonthNavigation(y, m, days);
      setViewYear(y);
      setViewMonth(m);
      setSelectedIso(nextIso);
      setSelectedAnniversaryId(null);
      setAnniversaryDetailDismissed(false);
      if (push) {
        pushCalendarStateToUrl(
          { viewYear: y, viewMonth: m, selectedIso: nextIso, itemId: null },
          { replace },
        );
      }
    },
    [activeTab, pushCalendarStateToUrl, sortedDaysFor],
  );

  const changeMonth = (delta) => {
    let y = viewYear;
    let m = viewMonth + delta;
    if (m < 1) {
      m = 12;
      y -= 1;
    } else if (m > 12) {
      m = 1;
      y += 1;
    }
    applyViewMonth(y, m, { push: true, replace: false });
  };

  const goToday = useCallback(() => {
    const today = ymdToIso(seoulTodayYmd());
    const p = parseIsoDate(today);
    if (!p) return;
    setViewYear(p.year);
    setViewMonth(p.month);
    setSelectedIso(today);
    setSelectedAnniversaryId(null);
    setAnniversaryDetailDismissed(false);
    pushCalendarStateToUrl(
      { viewYear: p.year, viewMonth: p.month, selectedIso: today, itemId: null },
      { replace: false },
    );
  }, [pushCalendarStateToUrl]);

  useEffect(() => {
    const p = parseIsoDate(selectedIso);
    if (p && p.year === viewYear && p.month === viewMonth) return;
    const days = sortedDaysFor(activeTab, viewYear, viewMonth);
    const nextIso = selectedIsoForMonthNavigation(viewYear, viewMonth, days);
    setSelectedIso(nextIso);
    setSelectedAnniversaryId(null);
    setAnniversaryDetailDismissed(false);
    pushCalendarStateToUrl({ selectedIso: nextIso, itemId: null }, { replace: true });
  }, [
    activeTab,
    pushCalendarStateToUrl,
    selectedIso,
    sortedDaysFor,
    viewMonth,
    viewYear,
  ]);

  useEffect(() => {
    setAnniversaryDetailDismissed(false);
  }, [selectedIso, activeTab]);

  useEffect(() => {
    if (activeTab !== 'anniversaries') return;
    if (selectedAnniversaryId) {
      const current = getHistoryAnniversaryById(selectedAnniversaryId);
      if (!current || current.date !== selectedIso) {
        setSelectedAnniversaryId(null);
      }
    }
    if (anniversaryDetailDismissed || searchParams.get('item')) return;
    const first = flatDayListItems[0];
    if (first?.kind === 'anniversary') setSelectedAnniversaryId(first.id);
  }, [
    activeTab,
    anniversaryDetailDismissed,
    flatDayListItems,
    searchParams,
    selectedAnniversaryId,
    selectedIso,
  ]);

  const listHeadline = useMemo(() => {
    const headline = formatCalendarHubSelectedDayHeadline(selectedIso, locale);
    return t('calendarHub.listSelectedDayHeadline', { headline });
  }, [locale, selectedIso, t]);

  const listGroupLabel = useCallback(
    (bucketId) => {
      const key = {
        'starts-today': 'startsToday',
        'ending-soon': 'endingSoon',
        'just-started': 'justStarted',
        ongoing: 'ongoing',
      }[bucketId];
      return key ? t(`calendarHub.listGroups.${key}`) : bucketId;
    },
    [t],
  );

  const nextItemIso = useMemo(
    () => nextMonthDayIsoAfter(selectedIso, sortedDaysWithItems, viewYear, viewMonth),
    [selectedIso, sortedDaysWithItems, viewMonth, viewYear],
  );

  const nextItemLabel = nextItemIso ? formatDayLabel(nextItemIso, locale) : '';

  const selectedAnniversaryRaw = getHistoryAnniversaryById(selectedAnniversaryId);
  const selectedAnniversary =
    selectedAnniversaryRaw?.date === selectedIso ? selectedAnniversaryRaw : null;
  const selectedAnniversaryBlogSlug = useMemo(() => {
    if (!selectedAnniversary) return null;
    return resolveAnniversaryBlogSlug(selectedAnniversary, publishedEditorialSlugs);
  }, [publishedEditorialSlugs, selectedAnniversary]);

  const legend =
    activeTab === 'anniversaries'
      ? { dot: 'bg-sky-500' }
      : activeTab === 'world-events'
        ? { dot: 'bg-orange-500' }
        : { dot: 'bg-amber-500' };

  useEffect(() => {
    const saved = consumeCalendarHubScroll();
    if (saved == null) return;
    const el = mainScrollRef.current;
    requestAnimationFrame(() => {
      if (el) el.scrollTop = saved;
    });
  }, [location.key]);

  const calendarTabHref = useCallback(
    (tabId) => {
      const qs = buildCalendarHubSearchParams(new URLSearchParams(), {
        activeTab: tabId,
        viewYear,
        viewMonth,
        selectedIso,
        itemId:
          tabId === 'anniversaries' && selectedAnniversaryId ? selectedAnniversaryId : null,
      });
      return hrefWithLocale(`/calendar?${qs}`, locale);
    },
    [locale, selectedAnniversaryId, selectedIso, viewMonth, viewYear],
  );

  const emptyMonth =
    (activeTab === 'anniversaries' && monthAnniversaryItems.length === 0) ||
    (activeTab === 'world-events' && monthWorldEvents.length === 0) ||
    (activeTab === 'korea-festivals' && !festivalState.loading && monthFestivals.length === 0);

  return (
    <div className="relative flex h-[100dvh] max-h-[100dvh] w-full flex-col overflow-hidden bg-[#f7f3ee] text-stone-900">
      <SEO
        title={t('calendarHub.seoTitle')}
        description={t('calendarHub.seoDescription')}
        url="/calendar"
      />

      <header className="relative z-30 shrink-0 border-b border-stone-200/80 bg-[#f7f3ee]/95 pt-[max(0.5rem,env(safe-area-inset-top,0px))] backdrop-blur-md">
        <div className="mx-auto w-full max-w-3xl px-3 pb-2.5 md:px-5 lg:max-w-6xl lg:px-8">
          <div className="rounded-2xl border border-stone-200/90 bg-white px-3 py-2.5 shadow-sm md:px-4">
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-amber-700">
                  Calendar
                </p>
                <div className="flex min-w-0 items-center gap-1.5">
                  <h1 className="min-w-0 truncate text-base font-extrabold tracking-tight md:text-lg">
                    {t('calendarHub.title')}
                  </h1>
                  <GateoOffHomeSitemapMenu variant="light" />
                </div>
                <p className="mt-0.5 text-xs text-stone-600">{t('calendarHub.intro')}</p>
              </div>
              <button
                type="button"
                onClick={() => navigate(hrefWithLocale('/', locale))}
                className="inline-flex shrink-0 items-center gap-1 rounded-full border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-xs font-bold text-stone-700 hover:bg-stone-100"
              >
                <Home size={14} aria-hidden />
                {t('korea.common.home')}
              </button>
            </div>
            <nav
              className="mt-2 flex w-full gap-0.5 sm:gap-1"
              aria-label={t('calendarHub.tabsAria')}
              data-testid="calendar-hub-tabs"
            >
              {CALENDAR_HUB_TABS.map((tab) => {
                const active = tab.id === activeTab;
                const href = calendarTabHref(tab.id);
                return (
                  <Link
                    key={tab.id}
                    to={href}
                    className={tabButtonClass(active)}
                    aria-current={active ? 'page' : undefined}
                    data-calendar-tab={tab.id}
                    onClick={() => setSelectedAnniversaryId(null)}
                  >
                    {t(`calendarHub.tabs.${tab.id}`)}
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>
      </header>

      <main
        ref={mainScrollRef}
        data-calendar-hub-scroll=""
        className="min-h-0 flex-1 overflow-y-auto"
      >
        <div className="mx-auto w-full max-w-3xl px-3 py-3 md:px-5 lg:max-w-6xl lg:grid lg:grid-cols-2 lg:items-start lg:gap-4 lg:px-8 lg:py-4">
          <CalendarMonthGrid
            year={viewYear}
            month={viewMonth}
            locale={locale}
            startDays={startDays}
            selectedIso={selectedIso}
            onSelectDay={(iso) => {
              setSelectedIso(iso);
              setSelectedAnniversaryId(null);
              setAnniversaryDetailDismissed(false);
              pushCalendarStateToUrl({ selectedIso: iso, itemId: null }, { replace: false });
            }}
            onPrevMonth={() => changeMonth(-1)}
            onNextMonth={() => changeMonth(1)}
            onGoToday={goToday}
            onJumpToMonth={(y, m) => applyViewMonth(y, m, { push: true, replace: false })}
            legendStartLabel={t('calendarHub.legendStart')}
            legendClassName={legend.dot}
          />

          <div className="mt-3 space-y-3 lg:mt-0">
            {festivalState.loading && activeTab === 'korea-festivals' ? (
              <p className="text-sm text-stone-600" data-testid="calendar-festival-loading">
                {t('calendarHub.festivalLoading')}
              </p>
            ) : null}
            {festivalState.error && activeTab === 'korea-festivals' ? (
              <div
                className="rounded-2xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900"
                data-testid="calendar-festival-error"
              >
                <p>{festivalState.error}</p>
                <button
                  type="button"
                  className="mt-2 rounded-full border border-rose-300 px-3 py-1 text-xs font-bold"
                  onClick={() => {
                    setFestivalState({ loading: true, error: '', items: [] });
                    fetchKoreaFestivalsRolling12({ force: true }).then((res) => {
                      if (res.ok) {
                        setFestivalState({
                          loading: false,
                          error: '',
                          items: mergeManualFestivalsIntoFestivalItems(res.items),
                        });
                      } else {
                        setFestivalState({
                          loading: false,
                          error: res.error || t('calendarHub.festivalLoadError'),
                          items: [],
                        });
                      }
                    });
                  }}
                >
                  {t('calendarHub.retry')}
                </button>
              </div>
            ) : null}

            <section data-testid="calendar-item-list">
              <h2
                className="text-sm font-extrabold text-stone-900"
                data-testid="calendar-item-list-headline"
              >
                {listHeadline}
              </h2>

              {emptyMonth && !festivalState.loading ? (
                <p className="mt-3 rounded-2xl border border-dashed border-stone-200 bg-white p-4 text-sm text-stone-600">
                  {t('calendarHub.emptyMonth')}
                </p>
              ) : null}

              <ul className="mt-2 space-y-2">
                {(() => {
                  let listCardIndex = 0;
                  return dayListGroups.map((group) => (
                  <React.Fragment key={group.id}>
                    <li>
                      <h3
                        className="pt-1 text-xs font-bold text-stone-500"
                        data-testid={`calendar-list-group-${group.id}`}
                      >
                        {t('calendarHub.listGroupHeading', {
                          label: listGroupLabel(group.id),
                          count: group.items.length,
                        })}
                      </h3>
                    </li>
                    {group.items.map((row) => {
                      const isFirstCard = listCardIndex === 0;
                      listCardIndex += 1;
                      return (
                      <li key={`${row.kind}-${row.id}`}>
                        <CalendarHubListCard
                          row={row}
                          isFirst={isFirstCard}
                          calendarReturnTo={calendarReturnTo}
                          localeHref={(path) => hrefWithLocale(path, locale)}
                          ctaLabels={{
                            anniversary: t('calendarHub.anniversaryDetailCta'),
                            worldEvent: t('calendarHub.worldEventDetailCta'),
                            festival: t('calendarHub.festivalDetailCta'),
                          }}
                          onAnniversaryOpen={(id) => {
                            setAnniversaryDetailDismissed(false);
                            setSelectedAnniversaryId(id);
                            pushCalendarStateToUrl({ itemId: id }, { replace: false });
                            requestAnimationFrame(() => {
                              document
                                .querySelector('[data-testid="anniversary-detail-card"]')
                                ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                            });
                          }}
                        />
                      </li>
                      );
                    })}
                  </React.Fragment>
                  ));
                })()}
                {!flatDayListItems.length && !emptyMonth && !festivalState.loading ? (
                  <li className="space-y-2">
                    <p className="rounded-2xl border border-dashed border-stone-200 bg-white p-4 text-sm text-stone-600">
                      {t('calendarHub.emptyDay')}
                    </p>
                    {nextItemIso ? (
                      <button
                        type="button"
                        className="inline-flex min-h-[44px] touch-manipulation items-center text-sm font-bold text-amber-800"
                        data-testid="calendar-next-item-hint"
                        onClick={() => {
                          setSelectedIso(nextItemIso);
                          setAnniversaryDetailDismissed(false);
                          pushCalendarStateToUrl(
                            { selectedIso: nextItemIso, itemId: null },
                            { replace: false },
                          );
                        }}
                      >
                        {t('calendarHub.nextItemHint', { dayLabel: nextItemLabel })}
                      </button>
                    ) : null}
                  </li>
                ) : null}
              </ul>
            </section>

            {activeTab === 'anniversaries' && selectedAnniversary ? (
              <AnniversaryDetailCard
                item={selectedAnniversary}
                blogSlug={selectedAnniversaryBlogSlug}
                locale={locale}
                calendarReturnTo={calendarReturnTo}
                labels={{
                  historical: t('calendarHub.sections.historical'),
                  meaning: t('calendarHub.sections.meaning'),
                  korea: t('calendarHub.sections.korea'),
                  blog: t('calendarHub.sections.blog'),
                  close: t('calendarHub.closeDetail'),
                  detailsKoreanOnly: t('calendarHub.detailsKoreanOnly'),
                  viewInKorean: t('calendarHub.viewInKorean'),
                }}
                onClose={() => {
                  setSelectedAnniversaryId(null);
                  setAnniversaryDetailDismissed(true);
                  pushCalendarStateToUrl({ itemId: null }, { replace: false });
                }}
              />
            ) : null}
          </div>
        </div>
      </main>
    </div>
  );
}