export function computePlaceEditorialTravelogueVisibility({
  isLoading,
  itemCount,
  travelogueCountHint = null,
}) {
  const knowsNoTravelogue = !isLoading && itemCount === 0;
  const showLoadingShell = Boolean(isLoading && travelogueCountHint !== 0);
  const showCard = itemCount > 0;
  return {
    knowsNoTravelogue,
    showLoadingShell,
    showCard,
    shouldRender: showLoadingShell || showCard,
  };
}