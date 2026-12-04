export function computeGalleryFactsAndStoriesVisibility({
  hasFacts,
  stories,
  isLoading,
}) {
  const hasStories = Boolean(!isLoading && stories.length > 0);
  const showStoriesLoadingShell = Boolean(isLoading);
  const showStoriesBlock = hasStories || showStoriesLoadingShell;
  return {
    hasStories,
    showStoriesLoadingShell,
    showStoriesBlock,
    shouldRender: hasFacts || showStoriesBlock,
  };
}