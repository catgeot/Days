import React, { useCallback, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  buildVisibleMonthlyPickCards,
  exploreMonthlyPickerOptionLabel,
  exploreV2MonthlyPickHeadline,
  exploreV2MonthlyPickPreviewHeadline,
  monthlyPickHeadingMonthNumber,
  partitionExploreMonthlyPickCardsByHero,
} from '../../lib/exploreMonthlyPicks';
import { getExploreMonthlyPickerSchedule } from '../../lib/homeWatchCardModel';
import ExploreMonthlyFloatingMonthPill from './ExploreMonthlyFloatingMonthPill';
import ExploreMonthlyPicker from './ExploreMonthlyPicker';
import ExploreMonthlyPicksLayoutB from './ExploreMonthlyPicksLayoutB';
import useExploreMonthlyPickHangulFont from './useExploreMonthlyPickHangulFont.js';

const ExploreMonthlyPicksWithPicker = ({ onSelectSpot }) => {
  useExploreMonthlyPickHangulFont();
  const { t, i18n } = useTranslation();
  const lang = String(i18n.language || 'ko');
  const schedule = useMemo(() => getExploreMonthlyPickerSchedule(), []);

  const pickerOptions = useMemo(
    () =>
      schedule.options.map((opt) => ({
        ...opt,
        label: exploreMonthlyPickerOptionLabel(opt, lang),
      })),
    [schedule.options, lang],
  );

  const sectionRef = useRef(null);
  const [selectedMonthKey, setSelectedMonthKey] = useState(() => schedule.defaultMonthKey);

  const selectedOption = useMemo(
    () => pickerOptions.find((o) => o.monthKey === selectedMonthKey) || pickerOptions[0],
    [pickerOptions, selectedMonthKey],
  );

  const onSelectMonth = useCallback((monthKey) => {
    setSelectedMonthKey(monthKey);
  }, []);

  const monthKey = selectedOption?.monthKey || schedule.defaultMonthKey;

  const cards = useMemo(
    () => (monthKey ? buildVisibleMonthlyPickCards(monthKey) : []),
    [monthKey],
  );
  const { withHero, excluded: excludedNoHero } = useMemo(
    () => partitionExploreMonthlyPickCardsByHero(cards),
    [cards],
  );

  const excludedLabels = useMemo(
    () => excludedNoHero.map((row) => row.name),
    [excludedNoHero],
  );

  const headline = useMemo(() => {
    if (!monthKey) return '';
    const monthNum = monthlyPickHeadingMonthNumber(monthKey);
    const isEnUi = lang.toLowerCase().startsWith('en');
    const isPreviewRow = selectedOption?.isPreview === true;
    if (isEnUi && monthNum) {
      return isPreviewRow
        ? t('home.explore.monthlyPickPreviewHeadline', { month: monthNum })
        : t('home.explore.monthlyPickHeadline', { month: monthNum });
    }
    return isPreviewRow
      ? exploreV2MonthlyPickPreviewHeadline(monthKey)
      : exploreV2MonthlyPickHeadline(monthKey);
  }, [monthKey, lang, selectedOption?.isPreview, t]);

  if (!monthKey || cards.length === 0 || withHero.length === 0) {
    return null;
  }

  return (
    <>
      <section
        ref={sectionRef}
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