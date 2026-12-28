import { REVIEW_HUB_HREF } from '../../../logbookOfficialReviews/logbookReviewHubArrival.js';

/** @typedef {'navigate' | 'mooni' | 'logoPanel'} HomeSitemapMenuAction */

/**
 * @typedef {object} HomeSitemapMenuItem
 * @property {string} itemKey — analytics `item`
 * @property {string} labelKey — i18n `home.sitemapMenu.items.*.label`
 * @property {string} [to]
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
    groupKey: 'find',
    titleKey: 'find',
    items: [
      { itemKey: 'explore_search', action: 'navigate', to: '/explore', labelKey: 'exploreSearch' },
      { itemKey: 'monthly_picks', action: 'navigate', to: '/explore', labelKey: 'monthlyPicks' },
      { itemKey: 'theme_picks', action: 'navigate', to: '/explore', labelKey: 'themePicks' },
      { itemKey: 'mooni_ask', action: 'mooni', labelKey: 'mooniAsk' },
    ],
  },
  {
    groupKey: 'festival',
    titleKey: 'festival',
    items: [
      { itemKey: 'korea_festivals', action: 'navigate', to: '/korea', labelKey: 'koreaFestivals' },
      { itemKey: 'world_events', action: 'navigate', to: '/world-events', labelKey: 'worldEvents' },
      { itemKey: 'korea_scenic', action: 'navigate', to: '/korea/theme/scenic', labelKey: 'koreaScenic' },
      { itemKey: 'travel_courses', action: 'navigate', to: '/korea/theme/courses', labelKey: 'travelCourses' },
    ],
  },
  {
    groupKey: 'record',
    titleKey: 'record',
    items: [
      { itemKey: 'review_hub', action: 'navigate', to: REVIEW_HUB_HREF, labelKey: 'reviewHubLogbook' },
      { itemKey: 'reviews', action: 'navigate', to: '/blog?type=review', labelKey: 'reviews' },
      { itemKey: 'travelogues', action: 'navigate', to: '/blog?type=travelogue', labelKey: 'travelogues' },
      { itemKey: 'how_reviews_made', action: 'navigate', to: '/blog/how-reviews-are-made', labelKey: 'howReviewsMade' },
      { itemKey: 'ai_curation', action: 'navigate', to: '/blog', labelKey: 'aiCuration' },
      { itemKey: 'calendar', action: 'navigate', to: '/blog', labelKey: 'calendar' },
      { itemKey: 'write_entry', action: 'navigate', to: '/blog/write', labelKey: 'writeEntry' },
    ],
  },
  {
    groupKey: 'reels',
    titleKey: 'reels',
    items: [
      { itemKey: 'social_places', action: 'navigate', to: '/social', labelKey: 'socialPlaces', requiresSocialFlag: true },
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
      },
      { itemKey: 'sign_in', action: 'navigate', to: '/auth/login', labelKey: 'signIn', guestOnly: true },
    ],
  },
];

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