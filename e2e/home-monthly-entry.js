/** Mobile + desktop chrome both mount the link; interact with the visible one. */
export function homeMonthlyEntryLink(page) {
  return page.locator('[data-testid="home-monthly-entry-link"]:visible').first();
}