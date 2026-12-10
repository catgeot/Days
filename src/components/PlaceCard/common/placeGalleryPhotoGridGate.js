import { computeGalleryFactsAndStoriesVisibility } from './placeGalleryFactsAndStoriesVisibility.js';
import { computePlaceEditorialTravelogueVisibility } from './placeEditorialTravelogueVisibility.js';

/** Stories·기행문 스켈레톤이 접히기 전에는 사진 열(로더·타일)을 그리지 않음 — 갤러리 앵커 0px CLS */
export function computePlaceGalleryPhotoGridReady({
  mountInGallery,
  hasFacts,
  stories,
  isLoading,
  reviewsLoading,
  reviewCount,
  reviewsCountHint,
  travelogueEnabled,
  travelogueLoading,
  travelogueItemCount,
  travelogueCountHint,
}) {
  if (mountInGallery) {
    const { showStoriesLoadingShell } = computeGalleryFactsAndStoriesVisibility({
      hasFacts,
      stories,
      isLoading,
      reviewsLoading,
      reviewCount,
      reviewsCountHint,
    });
    if (showStoriesLoadingShell) return false;
  }
  if (travelogueEnabled) {
    const { showLoadingShell } = computePlaceEditorialTravelogueVisibility({
      isLoading: travelogueLoading,
      itemCount: travelogueItemCount,
      travelogueCountHint,
    });
    if (showLoadingShell) return false;
  }
  return true;
}