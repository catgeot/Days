import React from 'react';
import { resolveVerifiedFacts } from '../../../data/placeVerifiedFacts/index.js';
import { verifiedFactSlots } from '../../../data/placeVerifiedFacts/localInfoLayout.js';
import { useVisitStoriesConsumer } from '../hooks/VisitStoriesContext.jsx';
import { usePlaceEditorialTravelogues } from '../hooks/usePlaceEditorialTravelogues.js';
import PlaceGalleryFactsAndStories from './PlaceGalleryFactsAndStories';
import { PlaceEditorialTravelogueCardView } from './PlaceEditorialTravelogueCard';
import { computePlaceGalleryPhotoGridReady } from './placeGalleryPhotoGridGate.js';

export default function PlaceGalleryScrollEditorialColumn({
  location,
  mountInGallery,
  photoGrid,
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
  const travelogue = usePlaceEditorialTravelogues(location);
  const photoGridReady = computePlaceGalleryPhotoGridReady({
    mountInGallery,
    hasFacts,
    stories,
    isLoading,
    reviewsLoading,
    reviewCount,
    reviewsCountHint,
    travelogueEnabled: travelogue.enabled,
    travelogueLoading: travelogue.isLoading,
    travelogueItemCount: travelogue.items.length,
    travelogueCountHint: travelogue.travelogueCountHint,
  });

  return (
    <>
      {mountInGallery ? (
        <PlaceGalleryFactsAndStories location={location} onOpenPlanner={onOpenPlanner} />
      ) : null}
      <PlaceEditorialTravelogueCardView
        enabled={travelogue.enabled}
        items={travelogue.items}
        isLoading={travelogue.isLoading}
        travelogueCountHint={travelogue.travelogueCountHint}
      />
      {typeof photoGrid === 'function' ? photoGrid(photoGridReady) : photoGridReady ? photoGrid : null}
    </>
  );
}