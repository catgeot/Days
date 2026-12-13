import React from 'react';
import { useVisitStoriesConsumer } from '../hooks/VisitStoriesContext.jsx';
import { VisitStoriesProvider } from '../hooks/VisitStoriesContext.jsx';
import PlaceGalleryFactsAndStories from './PlaceGalleryFactsAndStories';
import PlaceWorldEventsSection from './PlaceWorldEventsSection';
import { PlaceEditorialTravelogueCardView } from './PlaceEditorialTravelogueCard';
import PlaceScenicGateway from './PlaceScenicGateway';
import PlaceCrossLinksSection from './PlaceCrossLinksSection';
import PlaceBookingCore from './PlaceBookingCore';
import PlaceMoreFold, { PlaceOnepageModeLinks } from './PlaceMoreFold';
import { usePlaceEditorialTravelogues } from '../hooks/usePlaceEditorialTravelogues';
import { computePlaceGalleryPhotoGridReady } from './placeGalleryPhotoGridGate.js';
import { resolveVerifiedFacts } from '../../../data/placeVerifiedFacts/index.js';
import { verifiedFactSlots } from '../../../data/placeVerifiedFacts/localInfoLayout.js';
import { mobileLandscapeChromeHidden } from './mobilePlaceHeaderInset';
import { openPlacePlanner } from './placePlannerLaunch.js';

function PlaceOnepageGalleryMobileBody({
  location,
  setMediaMode,
  mountBooking,
  showOverview,
  overview,
  photoGrid,
  crosslinkWorldEventsRail,
}) {
  const card = resolveVerifiedFacts(location);
  const filled = card ? verifiedFactSlots(card) : [];
  const stories = useVisitStoriesConsumer();
  const travelogue = usePlaceEditorialTravelogues(location);
  const photoGridReady = computePlaceGalleryPhotoGridReady({
    mountInGallery: true,
    hasFacts: filled.length > 0,
    stories: stories.stories,
    isLoading: stories.isLoading,
    reviewsLoading: stories.reviewsLoading,
    reviewCount: stories.reviewCount,
    reviewsCountHint: stories.reviewsCountHint,
    travelogueEnabled: travelogue.enabled,
    travelogueLoading: travelogue.isLoading,
    travelogueItemCount: travelogue.items.length,
    travelogueCountHint: travelogue.travelogueCountHint,
  });
  const slug = String(location?.slug || '').trim().toLowerCase();

  return (
    <>
      {showOverview ? (
        <div className={`lg:hidden mb-4 ${mobileLandscapeChromeHidden}`} data-place-gallery-mobile-overview="">
          {overview}
        </div>
      ) : null}
      <PlaceGalleryFactsAndStories
        location={location}
        onOpenPlanner={() => openPlacePlanner(location, setMediaMode)}
      />
      <PlaceEditorialTravelogueCardView
        enabled={travelogue.enabled}
        items={travelogue.items}
        isLoading={travelogue.isLoading}
        travelogueCountHint={travelogue.travelogueCountHint}
      />
      {!crosslinkWorldEventsRail ? (
        <PlaceWorldEventsSection
          location={location}
          variant="dark"
          tone="facts"
          className={`mb-5 ${mobileLandscapeChromeHidden}`}
        />
      ) : null}
      {mountBooking ? <PlaceBookingCore location={location} setMediaMode={setMediaMode} /> : null}
      <PlaceMoreFold slug={slug} location={location} includeEvents>
        <PlaceOnepageModeLinks setMediaMode={setMediaMode} />
        <PlaceScenicGateway location={location} variant="dark" />
        <PlaceCrossLinksSection location={location} variant="dark" />
      </PlaceMoreFold>
      {typeof photoGrid === 'function' ? photoGrid(photoGridReady) : null}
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
