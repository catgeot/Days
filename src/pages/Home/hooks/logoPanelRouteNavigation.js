let pendingRouteNavigation = false;

export function markLogoPanelRouteNavigation() {
  pendingRouteNavigation = true;
}

export function consumeLogoPanelRouteNavigationSkip() {
  const skip = pendingRouteNavigation;
  pendingRouteNavigation = false;
  return skip;
}