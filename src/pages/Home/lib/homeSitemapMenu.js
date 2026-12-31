import { homeSitemapMenuHrefForItemKey } from './homeSitemapMenuArrivals.js';
import { GATEO_SOCIAL_ACCOUNTS } from '../../Social/socialAccounts.js';

/** @typedef {'navigate' | 'mooni' | 'logoPanel' | 'logout' | 'external'} HomeSitemapMenuAction */

/**
 * @typedef {object} HomeSitemapMenuItem
 * @property {string} itemKey — analytics `item`
 * @property {string} labelKey — i18n `home.sitemapMenu.items.*.label`
 * @property {string} [to]
 * @property {string} [href] — external navigate rows
 * @property {HomeSitemapMenuAction} action
 * @property {'bucketList' | 'connectedAgencies' | 'profile'} [logoFocus]
 * @property {boolean} [loginOnly]
 * @property {boolean} [guestOnly]
 * @property {boolean} [requiresSocialFlag]
 */

/**
 * @typedef {object} HomeSitemapMenuGroup
 * @property {string} groupKey — analytics `group` (find | festival | record | reels | my)
 * @property {string} titleKey — i18n `home.sitemapMenu.groups.*`
 * @property {HomeSitemapMenuItem[]} items
 */

/** @type {HomeSitemapMenuGroup[]} */
export const HOME_SITEMAP_MENU_GROUPS = [
  {
    groupKey: 'festival',
    titleKey: 'festival',
    items: [
      { itemKey: 'korea_festivals', action: 'navigate', to: homeSitemapMenuHrefForItemKey('korea_festivals'), labelKey: 'koreaFestivals' },
      { itemKey: 'world_events', action: 'navigate', to: homeSitemapMenuHrefForItemKey('world_events'), labelKey: 'worldEvents' },
      { itemKey: 'korea_scenic', action: 'navigate', to: homeSitemapMenuHrefForItemKey('korea_scenic'), labelKey: 'koreaScenic' },
      { itemKey: 'travel_courses', action: 'navigate', to: homeSitemapMenuHrefForItemKey('travel_courses'), labelKey: 'travelCourses' },
    ],
  },
  {
    groupKey: 'find',
    titleKey: 'find',
    items: [
      { itemKey: 'monthly_picks', action: 'navigate', to: homeSitemapMenuHrefForItemKey('monthly_picks'), labelKey: 'monthlyPicks' },
      { itemKey: 'theme_picks', action: 'navigate', to: homeSitemapMenuHrefForItemKey('theme_picks'), labelKey: 'themePicks' },
      { itemKey: 'explore_search', action: 'navigate', to: homeSitemapMenuHrefForItemKey('explore_search'), labelKey: 'exploreSearch' },
      { itemKey: 'mooni_ask', action: 'mooni', labelKey: 'mooniAsk' },
    ],
  },
  {
    groupKey: 'record',
    titleKey: 'record',
    items: [
      { itemKey: 'review_hub', action: 'navigate', to: homeSitemapMenuHrefForItemKey('review_hub'), labelKey: 'reviewHubLogbook' },
      { itemKey: 'travelogues', action: 'navigate', to: homeSitemapMenuHrefForItemKey('travelogues'), labelKey: 'travelogues' },
      { itemKey: 'how_reviews_made', action: 'navigate', to: homeSitemapMenuHrefForItemKey('how_reviews_made'), labelKey: 'howReviewsMade' },
      { itemKey: 'write_entry', action: 'navigate', to: homeSitemapMenuHrefForItemKey('write_entry'), labelKey: 'writeEntry', loginOnly: true },
      { itemKey: 'curation', action: 'navigate', to: homeSitemapMenuHrefForItemKey('curation'), labelKey: 'curation' },
      { itemKey: 'calendar', action: 'navigate', to: homeSitemapMenuHrefForItemKey('calendar'), labelKey: 'calendar', loginOnly: true },
    ],
  },
  {
    groupKey: 'reels',
    titleKey: 'reels',
    items: [
      { itemKey: 'social_places', action: 'navigate', to: homeSitemapMenuHrefForItemKey('social_places'), labelKey: 'socialPlaces', requiresSocialFlag: true },
      ...GATEO_SOCIAL_ACCOUNTS.map((account) => ({
        itemKey: account.menuItemKey,
        action: 'external',
        href: account.href,
        labelKey: account.labelKey,
      })),
    ],
  },
  {
    groupKey: 'my',
    titleKey: 'my',
    items: [
      {
        itemKey: 'my_bucket_list',
        action: 'logoPanel',
        logoFocus: 'bucketList',
        labelKey: 'myBucketList',
        loginOnly: true,
      },
      {
        itemKey: 'connected_agencies',
        action: 'logoPanel',
        logoFocus: 'connectedAgencies',
        labelKey: 'connectedAgencies',
      },
      {
        itemKey: 'edit_profile',
        action: 'logoPanel',
        logoFocus: 'profile',
        labelKey: 'editProfile',
        loginOnly: true,
      },
      {
        itemKey: 'my_travel_log',
        action: 'navigate',
        to: homeSitemapMenuHrefForItemKey('my_travel_log'),
        labelKey: 'myTravelLog',
        loginOnly: true,
      },
      { itemKey: 'sign_out', action: 'logout', labelKey: 'signOut', loginOnly: true },
    ],
  },
];

/** Guest-only pinned row under the accordion; not listed inside «내 정보». */
export const HOME_SITEMAP_MENU_GUEST_AUTH_ITEMS = [
  { itemKey: 'sign_in', action: 'navigate', to: homeSitemapMenuHrefForItemKey('sign_in'), labelKey: 'signIn', guestOnly: true },
  { itemKey: 'sign_up', action: 'navigate', to: homeSitemapMenuHrefForItemKey('sign_up'), labelKey: 'signUp', guestOnly: true },
];

/** Accordion open on menu expand unless a caller sets another initial group. */
export const HOME_SITEMAP_MENU_DEFAULT_EXPANDED_GROUP = 'festival';

/**
 * @param {{ loggedIn: boolean, socialLinksEnabled: boolean }} options
 * @returns {HomeSitemapMenuGroup[]}
 */
export function filterHomeSitemapMenuGroups({ loggedIn, socialLinksEnabled }) {
  return HOME_SITEMAP_MENU_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => {
      if (item.requiresSocialFlag && !socialLinksEnabled) return false;
      if (item.loginOnly && !loggedIn) return false;
      if (item.guestOnly && loggedIn) return false;
      return true;
    }),
  })).filter((group) => group.items.length > 0);
}