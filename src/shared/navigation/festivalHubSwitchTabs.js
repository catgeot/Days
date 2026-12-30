/** @typedef {'festival' | 'worldEvents' | 'scenic' | 'courses'} FestivalHubSwitchPage */

/** @type {readonly FestivalHubSwitchPage[]} */
export const FESTIVAL_HUB_SWITCH_TAB_ORDER = Object.freeze([
  'festival',
  'worldEvents',
  'scenic',
  'courses',
]);

/** @type {readonly { id: FestivalHubSwitchPage; to: string; labelKey: string }[]} */
export const FESTIVAL_HUB_SWITCH_TABS = Object.freeze(
  FESTIVAL_HUB_SWITCH_TAB_ORDER.map((id) => {
    const toById = {
      festival: '/korea',
      worldEvents: '/world-events',
      scenic: '/korea/theme/scenic',
      courses: '/korea/theme/courses',
    };
    const labelKeyById = {
      festival: 'festivalHubSwitch.festival',
      worldEvents: 'festivalHubSwitch.worldEvents',
      scenic: 'festivalHubSwitch.scenic',
      courses: 'festivalHubSwitch.courses',
    };
    return Object.freeze({ id, to: toById[id], labelKey: labelKeyById[id] });
  }),
);