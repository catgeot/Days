export function computeGalleryFactsAndStoriesVisibility({
  hasFacts,
  stories,
  isLoading,
  reviewsLoading = false,
  reviewCount = 0,
  reviewsCountHint = null,
}) {
  const hasStories = Boolean(stories.length > 0);
  const showStoriesLoadingShell = Boolean(
    reviewsLoading && reviewsCountHint !== 0 && !hasStories,
  );
  const knowsNoReviewCards = !reviewsLoading && reviewCount === 0;
  const showStoriesBlock =
    (hasStories || showStoriesLoadingShell) && !(knowsNoReviewCards && stories.length === 0);
  return {
    hasStories,
    showStoriesLoadingShell,
    showStoriesBlock,
    shouldRender: hasFacts || showStoriesBlock,
  };
}