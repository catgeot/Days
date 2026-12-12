import React from 'react';
import { resolveVerifiedFacts } from '../../../data/placeVerifiedFacts/index.js';
import { verifiedFactSlots } from '../../../data/placeVerifiedFacts/localInfoLayout.js';
import { useVisitStoriesConsumer } from '../hooks/VisitStoriesContext.jsx';
import PlaceVerifiedFacts, { PlaceVisitStories } from './PlaceVerifiedFacts';
import { computeGalleryFactsAndStoriesVisibility } from './placeGalleryFactsAndStoriesVisibility.js';

export { computeGalleryFactsAndStoriesVisibility };

/**
 * Gallery «현지 정보» + «다녀온 이야기» — single mount (no duplicate #facts/#stories).
 * Parent supplies responsive visibility (e.g. lg:hidden vs hidden lg:block).
 */
export default function PlaceGalleryFactsAndStories({
  location,
  className = '',
  sectionClassName = '',
  wrapperClassName = '',
  onOpenPlanner,
}) {
  const card = resolveVerifiedFacts(location);
  const filled = card ? verifiedFactSlots(card) : [];
  const hasFacts = filled.length > 0;
  const {
    stories,
    isLoading,
    reviewsLoading,
    reviewCount,
    reviewsCountHint,
  } = useVisitStoriesConsumer();
  const { showStoriesBlock, showStoriesLoadingShell, shouldRender } =
    computeGalleryFactsAndStoriesVisibility({
      hasFacts,
      stories,
      isLoading,
      reviewsLoading,
      reviewCount,
      reviewsCountHint,
    });

  if (!shouldRender && !onOpenPlanner && !location) return null;

  const sections = (
    <>
      <PlaceVerifiedFacts
        location={location}
        className={sectionClassName}
        onOpenPlanner={onOpenPlanner}
      />
      {showStoriesBlock ? (
        <PlaceVisitStories
          location={location}
          className={sectionClassName}
          stories={stories}
          isLoading={isLoading}
          showLoadingShell={showStoriesLoadingShell}
          reviewsFetchLoading={reviewsLoading}
          fetchedReviewCount={reviewCount}
          reviewsCountHint={reviewsCountHint}
        />
      ) : null}
    </>
  );

  if (wrapperClassName) {
    return (
      <div className={`${wrapperClassName} ${className}`.trim()}>
        {sections}
      </div>
    );
  }

  if (className) {
    return <div className={className}>{sections}</div>;
  }

  return sections;
}
