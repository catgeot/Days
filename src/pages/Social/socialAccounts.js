/** @typedef {'instagram' | 'facebook'} GateoSocialAccountId */

/**
 * @typedef {object} GateoSocialAccount
 * @property {GateoSocialAccountId} id
 * @property {string} href — verified outbound profile URL
 * @property {string} menuItemKey — home sitemap `itemKey`
 * @property {string} labelKey — `home.sitemapMenu.items.*.label`
 */

/** Seneca-verified GATEO promo channels (do not use facebook.com/gateo). */
export const GATEO_SOCIAL_ACCOUNTS = Object.freeze([
  Object.freeze({
    id: 'instagram',
    href: 'https://www.instagram.com/gateo_travel/',
    menuItemKey: 'social_instagram',
    labelKey: 'socialInstagram',
  }),
  Object.freeze({
    id: 'facebook',
    href: 'https://www.facebook.com/profile.php?id=61594317396907',
    menuItemKey: 'social_facebook',
    labelKey: 'socialFacebook',
  }),
]);

/** @param {GateoSocialAccountId} id */
export function gateoSocialAccountHref(id) {
  const row = GATEO_SOCIAL_ACCOUNTS.find((a) => a.id === id);
  return row?.href ?? '';
}