export const CALENDAR_HUB_TABS = [
  { id: 'anniversaries', query: 'anniversaries' },
  { id: 'korea-festivals', query: 'korea-festivals' },
  { id: 'world-events', query: 'world-events' },
];

/** @param {string | null} raw */
export function normalizeCalendarHubTab(raw) {
  const key = String(raw || '').trim();
  const match = CALENDAR_HUB_TABS.find((tab) => tab.query === key || tab.id === key);
  return match?.id ?? 'anniversaries';
}