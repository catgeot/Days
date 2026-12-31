import React, { useCallback, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  buildVisibleMonthlyPickCards,
  exploreMonthlyPickerOptionLabel,
  exploreV2MonthlyPickHeadline,
  exploreV2MonthlyPickHeadlineEn,
  exploreV2MonthlyPickPreviewHeadline,
  exploreV2MonthlyPickPreviewHeadlineEn,
  monthlyPickHeadingMonthNumber,
  partitionExploreMonthlyPickCardsByHero,
} from '../../lib/exploreMonthlyPicks';
import { getExploreMonthlyPickerSchedule } from '../../lib/homeWatchCardModel';
import ExploreMonthlyFloatingMonthPill from './ExploreMonthlyFloatingMonthPill';
import ExploreMonthlyPicker from './ExploreMonthlyPicker';
import ExploreMonthlyPicksLayoutB from './ExploreMonthlyPicksLayoutB';
import { GATEO_SITEMAP_ANCHOR } from '../../lib/homeSitemapMenuArrivals.js';
import { resolveExploreWhenMonthPickKey } from '../../lib/exploreWhenQuery.js';

const ExploreMonthlyPicksWithPicker = ({ onSelectSpot }) => {
  const { t, i18n } = useTranslation();
  const { search } = useLocation();
  const lang = String(i18n.language || 'ko');
  const schedule = useMemo(() => getExploreMonthlyPickerSchedule(), []);
  const whenMonthKey = useMemo(() => {
    const when = new URLSearchParams(search).get('when');
    return resolveExploreWhenMonthPickKey(when);
  }, [search]);

  const pickerOptions = useMemo(() => {
    const base = schedule.options.map((opt) => ({
      ...opt,
      label: exploreMonthlyPickerOptionLabel(opt, lang),
    }));
    if (!whenMonthKey) return base;
    if (base.some((opt) => opt.monthKey === whenMonthKey)) return base;
    const month = Number(String(whenMonthKey).split('-')[1]);
    if (!Number.isFinite(month)) return base;
    return [
      ...base,
      {
        monthKey: whenMonthKey,
        month,
        isPreview: false,
        label: exploreMonthlyPickerOptionLabel({ month, isPreview: false }, lang),
      },
    ].sort((a, b) => String(a.monthKey).localeCompare(String(b.monthKey)));
  }, [schedule.options, lang, whenMonthKey]);

  const sectionRef = useRef(null);
  const [selectedMonthKey, setSelectedMonthKey] = useState(
    () => whenMonthKey || schedule.defaultMonthKey,
  );

  const selectedOption = useMemo(
    () => pickerOptions.find((o) => o.monthKey === selectedMonthKey) || pickerOptions[0],
    [pickerOptions, selectedMonthKey],
  );

  const onSelectMonth = useCallback((monthKey) => {
    setSelectedMonthKey(monthKey);
  }, []);

  React.useEffect(() => {
    if (whenMonthKey) setSelectedMonthKey(whenMonthKey);
  }, [whenMonthKey]);

  const monthKey = selectedOption?.monthKey || schedule.defaultMonthKey;

  const cards = useMemo(
    () => (monthKey ? buildVisibleMonthlyPickCards(monthKey) : []),
    [monthKey],
  );
  const { withHero, excluded: excludedNoHero } = useMemo(
    () => partitionExploreMonthlyPickCardsByHero(cards, monthKey),
    [cards, monthKey],
  );

  const excludedLabels = useMemo(
    () => excludedNoHero.map((row) => row.name),
    [excludedNoHero],
  );

  const headline = useMemo(() => {
    if (!monthKey) return '';
    const isEnUi = lang.toLowerCase().startsWith('en');
    const isPreviewRow = selectedOption?.isPreview === true;
    if (isEnUi) {
      return isPreviewRow
        ? exploreV2MonthlyPickPreviewHeadlineEn(monthKey)
        : exploreV2MonthlyPickHeadlineEn(monthKey);
    }
    return isPreviewRow
      ? exploreV2MonthlyPickPreviewHeadline(monthKey)
      : exploreV2MonthlyPickHeadline(monthKey);
  }, [monthKey, lang, selectedOption?.isPreview]);

  if (!monthKey || cards.length === 0 || withHero.length === 0) {
    return null;
  }

  return (
    <>
      <section
        ref={sectionRef}
        id={GATEO_SITEMAP_ANCHOR.EXPLORE_MONTHLY}
        data-testid="explore-v2-monthly-section"
        data-explore-v2-excluded={excludedLabels.join(',') || undefined}
        className="mb-10 w-full animate-fade-in"
        aria-label={headline}
      >
        <h2
          data-testid="explore-v2-monthly-heading"
          className={`text-base font-bold text-white md:text-lg ${pickerOptions.length > 1 ? 'mb-1' : 'mb-4'}`}
        >
          {headline}
        </h2>
        {pickerOptions.length > 1 ? (
          <ExploreMonthlyPicker
            options={pickerOptions}
            selectedMonthKey={monthKey}
            onSelectMonth={onSelectMonth}
            language={lang}
          />
        ) : null}
        <ExploreMonthlyPicksLayoutB
          cards={withHero}
          onSelectSpot={onSelectSpot}
          monthPickKey={monthKey}
        />
      </section>
      {pickerOptions.length > 1 ? (
        <ExploreMonthlyFloatingMonthPill
          sectionRef={sectionRef}
          options={pickerOptions}
          selectedMonthKey={monthKey}
          onSelectMonth={onSelectMonth}
          language={lang}
        />
      ) : null}
    </>
  );
};

export default ExploreMonthlyPicksWithPicker;