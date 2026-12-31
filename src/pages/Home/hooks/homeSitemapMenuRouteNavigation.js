let pendingRouteNavigation = false;

export function markHomeSitemapMenuRouteNavigation() {
  pendingRouteNavigation = true;
}

export function consumeHomeSitemapMenuRouteNavigationSkip() {
  const skip = pendingRouteNavigation;
  pendingRouteNavigation = false;
  return skip;
}