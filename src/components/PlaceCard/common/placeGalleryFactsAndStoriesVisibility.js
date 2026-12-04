export function computeGalleryFactsAndStoriesVisibility({
  hasFacts,
  stories,
  isLoading,
  reviewsLoading = false,
  reviewCount = 0,
}) {
  const hasStories = Boolean(!isLoading && stories.length > 0);
  const showStoriesLoadingShell = Boolean(isLoading);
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