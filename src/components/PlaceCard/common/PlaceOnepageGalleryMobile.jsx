import React from 'react';
import { useVisitStoriesConsumer } from '../hooks/VisitStoriesContext.jsx';
import { VisitStoriesProvider } from '../hooks/VisitStoriesContext.jsx';
import PlaceGalleryFactsAndStories from './PlaceGalleryFactsAndStories';
import PlaceWorldEventsSection from './PlaceWorldEventsSection';
import PlaceEditorialTravelogueCard from './PlaceEditorialTravelogueCard';
import PlaceScenicGateway from './PlaceScenicGateway';
import PlaceCrossLinksSection from './PlaceCrossLinksSection';
import PlaceBookingCore from './PlaceBookingCore';
import PlaceMoreFold, { PlaceOnepageModeLinks } from './PlaceMoreFold';
import { computeGalleryFactsAndStoriesVisibility } from './placeGalleryFactsAndStoriesVisibility.js';
import { resolveVerifiedFacts } from '../../../data/placeVerifiedFacts/index.js';
import { verifiedFactSlots } from '../../../data/placeVerifiedFacts/localInfoLayout.js';
import { mobileLandscapeChromeHidden } from './mobilePlaceHeaderInset';

function PlaceOnepageGalleryMobileBody({
  location,
  setMediaMode,
  mountBooking,
  showOverview,
  overview,
  hero,
  photoGrid,
  crosslinkWorldEventsRail,
}) {
  const card = resolveVerifiedFacts(location);
  const filled = card ? verifiedFactSlots(card) : [];
  const stories = useVisitStoriesConsumer();
  const { showStoriesLoadingShell } = computeGalleryFactsAndStoriesVisibility({
    hasFacts: filled.length > 0,
    stories: stories.stories,
    isLoading: stories.isLoading,
    reviewsLoading: stories.reviewsLoading,
    reviewCount: stories.reviewCount,
    reviewsCountHint: stories.reviewsCountHint,
  });
  const slug = String(location?.slug || '').trim().toLowerCase();

  return (
    <>
      {showOverview ? (
        <div className={`lg:hidden mb-4 ${mobileLandscapeChromeHidden}`} data-place-gallery-mobile-overview="">
          {overview}
        </div>
      ) : null}
      {hero ? (
        <div className={`mb-4 ${mobileLandscapeChromeHidden}`} data-testid="place-onepage-hero">
          {hero}
        </div>
      ) : null}
      <PlaceGalleryFactsAndStories location={location} />
      {!crosslinkWorldEventsRail ? (
        <PlaceWorldEventsSection
          location={location}
          variant="dark"
          className={`mb-4 ${mobileLandscapeChromeHidden}`}
        />
      ) : null}
      {mountBooking ? <PlaceBookingCore location={location} setMediaMode={setMediaMode} /> : null}
      <PlaceMoreFold slug={slug}>
        <PlaceOnepageModeLinks setMediaMode={setMediaMode} />
        <PlaceEditorialTravelogueCard location={location} />
        <PlaceScenicGateway location={location} variant="dark" />
        <PlaceCrossLinksSection location={location} variant="dark" />
      </PlaceMoreFold>
      {typeof photoGrid === 'function' ? photoGrid(!showStoriesLoadingShell) : null}
    </>
  );
}

export default function PlaceOnepageGalleryMobile(props) {
  return (
    <VisitStoriesProvider location={props.location}>
      <PlaceOnepageGalleryMobileBody {...props} />
    </VisitStoriesProvider>
  );
}
