import { PLACE_GALLERY_PHOTO_ORDER_OVERRIDES } from '../../scripts/data/place-gallery-photo-order-overrides.mjs';
import { galleryImageDisplayUrl } from './galleryKoreanOfficialStock.js';

function galleryImageCaption(img) {
  return String(
    img?.alt_description || img?.tourApi?.title || img?.alt || img?.photo_note || '',
  ).trim();
}

function urlMatchesAny(url, fragments) {
  const list = Array.isArray(fragments) ? fragments : [];
  return list.some((frag) => frag && url.includes(String(frag).trim()));
}

function scoreGalleryImage(img, rule) {
  const caption = galleryImageCaption(img);
  const url = galleryImageDisplayUrl(img);
  let score = 0;
  const leadHint = String(rule.leadImageUrlIncludes || '').trim();
  if (leadHint && url.includes(leadHint)) score += 200;
  if (urlMatchesAny(url, rule.promoteUrlIncludes)) score += 80;
  if (urlMatchesAny(url, rule.demoteUrlIncludes)) score -= 250;
  if (rule.promoteCaptionRe?.test(caption)) score += 50;
  if (rule.demoteCaptionRe?.test(caption)) score -= 100;
  return score;
}

function galleryHasLeadInList(images, leadHint) {
  const hint = String(leadHint || '').trim();
  if (!hint) return false;
  return images.some((img) => galleryImageDisplayUrl(img).includes(hint));
}

function applyLeadAlt(images, rule, locale) {
  if (!Array.isArray(images) || !images.length || !rule?.leadAlt) return images;
  const alt =
    rule.leadAlt[locale === 'en' ? 'en' : 'ko'] ||
    rule.leadAlt.ko ||
    '';
  if (!alt) return images;
  const [first, ...rest] = images;
  const nextFirst = {
    ...first,
    alt_description: alt,
  };
  if (first?.tourApi && typeof first.tourApi === 'object') {
    nextFirst.tourApi = { ...first.tourApi, title: alt };
  }
  return [nextFirst, ...rest];
}

/**
 * @param {string} slug
 * @param {unknown[]} images
 * @param {{ locale?: string }} [opts]
 */
export function applyPlaceGalleryPhotoOrderOverrides(slug, images, opts = {}) {
  const list = Array.isArray(images) ? images.filter(Boolean) : [];
  if (!list.length) return list;

  const key = String(slug || '').trim().toLowerCase();
  const rule = PLACE_GALLERY_PHOTO_ORDER_OVERRIDES[key];
  if (!rule) return list;

  const locale = opts.locale === 'en' ? 'en' : 'ko';
  const leadHint = String(rule.leadImageUrlIncludes || '').trim();
  const leadInList = galleryHasLeadInList(list, leadHint);

  if (list.length < 2) {
    return applyLeadAlt(list, rule, locale);
  }

  const ranked = list
    .map((img, index) => {
      let score = scoreGalleryImage(img, rule);
      if (!leadInList && leadHint) {
        const url = galleryImageDisplayUrl(img);
        if (urlMatchesAny(url, rule.demoteUrlIncludes)) score -= 100;
      }
      return { img, index, score };
    })
    .sort((a, b) => b.score - a.score || a.index - b.index);

  const ordered = ranked.map((row) => row.img);
  return applyLeadAlt(ordered, rule, locale);
}

export function hasPlaceGalleryPhotoOrderOverride(slug) {
  const key = String(slug || '').trim().toLowerCase();
  return Boolean(PLACE_GALLERY_PHOTO_ORDER_OVERRIDES[key]);
}