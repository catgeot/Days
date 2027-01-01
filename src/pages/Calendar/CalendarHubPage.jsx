import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Home } from 'lucide-react';
import SEO from '../../components/SEO';
import GateoOffHomeSitemapMenu from '../../shared/navigation/GateoOffHomeSitemapMenu.jsx';
import { useLocale } from '../../i18n/LocaleProvider';
import CalendarMonthGrid from './components/CalendarMonthGrid.jsx';
import AnniversaryDetailCard from './components/AnniversaryDetailCard.jsx';
import {
  CALENDAR_HUB_TABS,
  normalizeCalendarHubTab,
} from './lib/calendarHubTabs.js';
import {
  calendarMarkDay,
  defaultViewMonth,
  parseIsoDate,
  rangeOverlapsMonth,
  toIsoDate,
  ymdToIso,
} from './lib/calendarMonthModel.js';
import {
  anniversaryDisplayTitle,
  anniversaryLocationLine,
  getHistoryAnniversaries,
  getHistoryAnniversaryById,
} from './lib/historyAnniversaries.js';
import {
  fetchPublishedEditorialSlugSet,
  resolveAnniversaryBlogSlug,
} from './lib/anniversaryEditorialBlog.js';
import worldEventsData from '../Home/data/worldEvents.json' with { type: 'json' };
import {
  formatWorldEventDateRange,
  getWorldEventTitle,
} from '../../utils/worldEvents';
import { tripWindowPresetsFromEvent } from '../../utils/worldEventTripPresets';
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
  return `flex-1 rounded-full border px-2 py-2 text-center text-[12px] font-bold leading-tight transition-colors sm:text-[11px] ${
    active
      ? 'border-amber-700 bg-amber-700 text-white shadow-sm'
      : 'border-amber-200 bg-white text-amber-950 hover:border-amber-300 hover:bg-amber-50'
  }`;
}

export default function CalendarHubPage() {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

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
  const [publishedEditorialSlugs, setPublishedEditorialSlugs] = useState(
    () => new Set(),
  );

  const [festivalState, setFestivalState] = useState({
    loading: false,
    error: '',
    items: [],
  });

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

  const markedDays = useMemo(() => {
    const set = new Set();
    if (activeTab === 'anniversaries') {
      for (const item of monthAnniversaryItems) {
        const p = parseIsoDate(item.date);
        if (p) set.add(p.day);
      }
    } else if (activeTab === 'world-events') {
      for (const event of monthWorldEvents) {
        const d = calendarMarkDay(event.startDate, viewYear, viewMonth, event.endDate);
        if (d) set.add(d);
      }
    } else {
      for (const item of monthFestivals) {
        const start = ymdToIso(item.eventStartDate);
        const end = ymdToIso(item.eventEndDate || item.eventStartDate);
        const d = calendarMarkDay(start, viewYear, viewMonth, end);
        if (d) set.add(d);
      }
    }
    return set;
  }, [
    activeTab,
    monthAnniversaryItems,
    monthWorldEvents,
    monthFestivals,
    viewYear,
    viewMonth,
  ]);

  const dayListItems = useMemo(() => {
    if (activeTab === 'anniversaries') {
      return monthAnniversaryItems
        .filter((item) => item.date === selectedIso)
        .map((item) => ({
          kind: 'anniversary',
          id: item.id,
          title: anniversaryDisplayTitle(item, locale),
          sub: anniversaryLocationLine(item, locale),
          dateIso: item.date,
        }));
    }
    if (activeTab === 'world-events') {
      return monthWorldEvents
        .filter((event) => {
          const start = event.startDate;
          const end = event.endDate || start;
          return start && selectedIso >= start && selectedIso <= end;
        })
        .map((event) => ({
          kind: 'world-event',
          id: event.id,
          title: getWorldEventTitle(event, locale),
          sub: formatWorldEventDateRange(event, locale),
          event,
        }));
    }
    const todayYmd = seoulTodayYmd();
    return monthFestivals
      .filter((item) => {
        const start = ymdToIso(item.eventStartDate);
        const end = ymdToIso(item.eventEndDate || item.eventStartDate);
        return start && selectedIso >= start && selectedIso <= end;
      })
      .map((item) => ({
        kind: 'festival',
        id: String(item.contentId || item.contentid),
        title: locale === 'en' && item.titleEn ? item.titleEn : item.title,
        sub: formatFestivalDetailDateRange(
          item.eventStartDate,
          item.eventEndDate,
          todayYmd,
          locale,
        ),
        contentId: String(item.contentId || item.contentid),
      }));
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

  const syncMonthQuery = useCallback(
    (year, month) => {
      const next = new URLSearchParams(searchParams);
      next.set('month', `${year}-${String(month).padStart(2, '0')}`);
      const tabDef = CALENDAR_HUB_TABS.find((tab) => tab.id === activeTab);
      if (tabDef && activeTab !== 'anniversaries') next.set('tab', tabDef.query);
      else if (activeTab === 'anniversaries') next.delete('tab');
      setSearchParams(next, { replace: true });
    },
    [activeTab, searchParams, setSearchParams],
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
    setViewYear(y);
    setViewMonth(m);
    setSelectedIso(toIsoDate(y, m, 1));
    setSelectedAnniversaryId(null);
    syncMonthQuery(y, m);
  };

  const listHeadline = useMemo(() => {
    const p = parseIsoDate(selectedIso);
    const monthCount =
      activeTab === 'anniversaries'
        ? monthAnniversaryItems.length
        : activeTab === 'world-events'
          ? monthWorldEvents.length
          : monthFestivals.length;
    if (activeTab === 'anniversaries') {
      return t('calendarHub.listMonthAnniversaries', { month: viewMonth, count: monthCount });
    }
    if (activeTab === 'world-events') {
      return t('calendarHub.listMonthWorldEvents', { month: viewMonth, count: monthCount });
    }
    return t('calendarHub.listMonthFestivals', { month: viewMonth, count: monthCount });
  }, [
    activeTab,
    monthAnniversaryItems.length,
    monthFestivals.length,
    monthWorldEvents.length,
    selectedIso,
    t,
    viewMonth,
  ]);

  const selectedAnniversary = getHistoryAnniversaryById(selectedAnniversaryId);
  const selectedAnniversaryBlogSlug = useMemo(() => {
    if (!selectedAnniversary) return null;
    return resolveAnniversaryBlogSlug(selectedAnniversary, publishedEditorialSlugs);
  }, [publishedEditorialSlugs, selectedAnniversary]);

  const legend =
    activeTab === 'anniversaries'
      ? { label: t('calendarHub.legend.anniversaries'), dot: 'bg-sky-500' }
      : activeTab === 'world-events'
        ? { label: t('calendarHub.legend.worldEvents'), dot: 'bg-orange-500' }
        : { label: t('calendarHub.legend.koreaFestivals'), dot: 'bg-amber-500' };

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
              className="mt-2 flex w-full gap-1"
              aria-label={t('calendarHub.tabsAria')}
              data-testid="calendar-hub-tabs"
            >
              {CALENDAR_HUB_TABS.map((tab) => {
                const active = tab.id === activeTab;
                const qs = new URLSearchParams();
                if (tab.id !== 'anniversaries') qs.set('tab', tab.query);
                qs.set('month', `${viewYear}-${String(viewMonth).padStart(2, '0')}`);
                const href = `/calendar${qs.toString() ? `?${qs}` : ''}`;
                return (
                  <Link
                    key={tab.id}
                    to={hrefWithLocale(href, locale)}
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

      <main className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-3xl px-3 py-3 md:px-5 lg:max-w-6xl lg:grid lg:grid-cols-2 lg:items-start lg:gap-4 lg:px-8 lg:py-4">
          <CalendarMonthGrid
            year={viewYear}
            month={viewMonth}
            locale={locale}
            markedDays={markedDays}
            selectedIso={selectedIso}
            onSelectDay={(iso) => {
              setSelectedIso(iso);
              setSelectedAnniversaryId(null);
            }}
            onPrevMonth={() => changeMonth(-1)}
            onNextMonth={() => changeMonth(1)}
            legendLabel={legend.label}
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
              <h2 className="text-sm font-extrabold text-stone-900">{listHeadline}</h2>
              {selectedIso ? (
                <p className="mt-0.5 text-xs text-stone-500">
                  {t('calendarHub.selectedDay', { date: selectedIso })}
                </p>
              ) : null}

              {emptyMonth && !festivalState.loading ? (
                <p className="mt-3 rounded-2xl border border-dashed border-stone-200 bg-white p-4 text-sm text-stone-600">
                  {t('calendarHub.emptyMonth')}
                </p>
              ) : null}

              <ul className="mt-2 space-y-2">
                {dayListItems.map((row) => (
                  <li key={`${row.kind}-${row.id}`}>
                    <article className="rounded-2xl border border-stone-200 bg-white p-3 shadow-sm">
                      <h3 className="text-sm font-extrabold text-stone-900">{row.title}</h3>
                      {row.sub ? (
                        <p className="mt-1 text-xs text-stone-600">{row.sub}</p>
                      ) : null}
                      {row.kind === 'anniversary' ? (
                        <button
                          type="button"
                          className="mt-2 inline-flex min-h-[44px] touch-manipulation items-center text-sm font-bold text-amber-800"
                          data-testid={`anniversary-detail-open-${row.id}`}
                          onClick={() => setSelectedAnniversaryId(row.id)}
                        >
                          {t('calendarHub.anniversaryDetailCta')}
                        </button>
                      ) : null}
                      {row.kind === 'world-event' ? (
                        <Link
                          to={hrefWithLocale(
                            tripWindowPresetsFromEvent(row.event).eventDetailHref,
                            locale,
                          )}
                          className="mt-2 inline-flex min-h-[44px] touch-manipulation items-center text-sm font-bold text-amber-800"
                          data-testid={`world-event-link-${row.id}`}
                        >
                          {t('calendarHub.worldEventDetailCta')}
                        </Link>
                      ) : null}
                      {row.kind === 'festival' ? (
                        <Link
                          to={hrefWithLocale(
                            `/korea?festival=${encodeURIComponent(row.contentId)}`,
                            locale,
                          )}
                          className="mt-2 inline-flex min-h-[44px] items-center text-sm font-bold text-amber-800"
                          data-testid={`festival-link-${row.contentId}`}
                        >
                          {t('calendarHub.festivalDetailCta')}
                        </Link>
                      ) : null}
                    </article>
                  </li>
                ))}
                {!dayListItems.length && !emptyMonth && !festivalState.loading ? (
                  <li>
                    <p className="rounded-2xl border border-dashed border-stone-200 bg-white p-4 text-sm text-stone-600">
                      {t('calendarHub.emptyDay')}
                    </p>
                  </li>
                ) : null}
              </ul>
            </section>

            {activeTab === 'anniversaries' && selectedAnniversary ? (
              <AnniversaryDetailCard
                item={selectedAnniversary}
                blogSlug={selectedAnniversaryBlogSlug}
                locale={locale}
                labels={{
                  historical: t('calendarHub.sections.historical'),
                  meaning: t('calendarHub.sections.meaning'),
                  korea: t('calendarHub.sections.korea'),
                  blog: t('calendarHub.sections.blog'),
                  close: t('calendarHub.closeDetail'),
                }}
                onClose={() => setSelectedAnniversaryId(null)}
              />
            ) : null}
          </div>
        </div>
      </main>
    </div>
  );
}