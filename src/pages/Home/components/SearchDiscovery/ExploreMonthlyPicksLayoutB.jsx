import React from 'react';
import ExploreMonthlyPickItem from './ExploreMonthlyPickItem';
import {
  EXPLORE_MONTHLY_PICK_LAYOUT_B_GRID_CLASS,
  EXPLORE_MONTHLY_PICK_UNIFORM_GRID_CLASS,
  resolveExploreMonthlyPickLayoutBGridClass,
  resolveExploreMonthlyPickLayoutBVariant,
} from './exploreMonthlyGridLayout.js';
import useExploreMonthlyPickDesktopLayout from './useExploreMonthlyPickDesktopLayout.js';

const ExploreMonthlyPicksLayoutB = ({ cards, onSelectSpot, monthPickKey = '' }) => {
  const desktop = useExploreMonthlyPickDesktopLayout();

  if (desktop) {
    return (
      <div data-testid="explore-v2-monthly-layout-b" className="w-full min-w-0">
        <div
          data-testid="explore-v2-monthly-layout-desktop"
          className={EXPLORE_MONTHLY_PICK_UNIFORM_GRID_CLASS}
        >
          {cards.map(({ spot, entry, imageUrl }, index) => {
            const slug = String(spot?.slug || entry?.slug || '').toLowerCase();
            return (
              <ExploreMonthlyPickItem
                key={spot?.id ?? entry?.slug ?? slug}
                spot={spot}
                entry={entry}
                imageUrl={imageUrl}
                onSelect={onSelectSpot}
                monthPickKey={monthPickKey}
                variant="card"
                pickIndex={index}
                desktop
              />
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div
      data-testid="explore-v2-monthly-layout-b"
      className={`w-full min-w-0 ${EXPLORE_MONTHLY_PICK_LAYOUT_B_GRID_CLASS}`}
    >
      {cards.map(({ spot, entry, imageUrl }, index) => {
        const slug = String(spot?.slug || entry?.slug || '').toLowerCase();
        return (
          <ExploreMonthlyPickItem
            key={spot.id ?? entry.slug ?? slug}
            spot={spot}
            entry={entry}
            imageUrl={imageUrl}
            onSelect={onSelectSpot}
            monthPickKey={monthPickKey}
            variant={resolveExploreMonthlyPickLayoutBVariant(index, slug)}
            pickIndex={index}
            className={resolveExploreMonthlyPickLayoutBGridClass(index, slug)}
          />
        );
      })}
    </div>
  );
};

export default ExploreMonthlyPicksLayoutB;
