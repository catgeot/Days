import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { isGateoExploreMonthlyPickerEnabled } from '../../../../shared/gateoFeatureFlags';
import { GATEO_SITEMAP_ANCHOR } from '../../lib/homeSitemapMenuArrivals.js';
import {
  buildVisibleMonthlyPickCards,
  exploreV2MonthlyPickHeadline,
  exploreV2MonthlyPickHeadlineEn,
  exploreV2MonthlyPickPreviewHeadlineEn,
  exploreV2MonthlyPickPreviewHeadline,
  getExploreMonthlyPickSchedule,
  partitionExploreMonthlyPickCardsByHero,
} from '../../lib/exploreMonthlyPicks';
import ExploreMonthlyPicksLayoutB from './ExploreMonthlyPicksLayoutB';
import ExploreMonthlyPicksWithPicker from './ExploreMonthlyPicksWithPicker';

const ExploreMonthlyPickRow = ({
  monthKey,
  headline,
  onSelectSpot,
  sectionTestId,
  headingTestId,
}) => {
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

  if (!monthKey || cards.length === 0 || withHero.length === 0) return null;

  return (
    <section
      id={sectionTestId === 'explore-v2-monthly-section' ? GATEO_SITEMAP_ANCHOR.EXPLORE_MONTHLY : undefined}
      data-testid={sectionTestId}
      data-explore-v2-excluded={excludedLabels.join(',') || undefined}
      className="mb-10 w-full animate-fade-in"
      aria-label={headline}
    >
      <h2
        data-testid={headingTestId}
        className="mb-4 text-base font-bold text-white md:text-lg"
      >
        {headline}
      </h2>
      <ExploreMonthlyPicksLayoutB
        cards={withHero}
        onSelectSpot={onSelectSpot}
        monthPickKey={monthKey}
      />
    </section>
  );
};

const ExploreMonthlyPicksDualRowSection = ({ onSelectSpot }) => {
  const { i18n } = useTranslation();
  const schedule = useMemo(() => getExploreMonthlyPickSchedule(), []);

  const currentHeadline = useMemo(() => {
    if (!schedule.currentPickKey) return '';
    const isEnUi = String(i18n.language || '')
      .toLowerCase()
      .startsWith('en');
    if (isEnUi) {
      return exploreV2MonthlyPickHeadlineEn(schedule.currentPickKey);
    }
    return exploreV2MonthlyPickHeadline(schedule.currentPickKey);
  }, [schedule.currentPickKey, i18n.language]);

  const previewHeadline = useMemo(() => {
    if (!schedule.previewPickKey) return '';
    const isEnUi = String(i18n.language || '')
      .toLowerCase()
      .startsWith('en');
    if (isEnUi) {
      return exploreV2MonthlyPickPreviewHeadlineEn(schedule.previewPickKey);
    }
    return exploreV2MonthlyPickPreviewHeadline(schedule.previewPickKey);
  }, [schedule.previewPickKey, i18n.language]);

  return (
    <>
      <ExploreMonthlyPickRow
        monthKey={schedule.currentPickKey}
        headline={currentHeadline}
        onSelectSpot={onSelectSpot}
        sectionTestId="explore-v2-monthly-section"
        headingTestId="explore-v2-monthly-heading"
      />
      <ExploreMonthlyPickRow
        monthKey={schedule.previewPickKey}
        headline={previewHeadline}
        onSelectSpot={onSelectSpot}
        sectionTestId="explore-v2-monthly-preview-section"
        headingTestId="explore-v2-monthly-preview-heading"
      />
    </>
  );
};

const ExploreMonthlyPicksSection = ({ onSelectSpot }) => {
  if (isGateoExploreMonthlyPickerEnabled()) {
    return <ExploreMonthlyPicksWithPicker onSelectSpot={onSelectSpot} />;
  }
  return <ExploreMonthlyPicksDualRowSection onSelectSpot={onSelectSpot} />;
};

export default ExploreMonthlyPicksSection;
