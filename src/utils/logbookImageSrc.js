import { commonsSpecialFileThumbUrl } from './commonsSpecialFileThumb.js';
import { resolveListImageUrl } from './listImageUrl.js';
import { resolveReviewImageSrc } from './placeReviewContentBlocks.js';

export function resolveLogbookImageSrc(img) {
  return resolveReviewImageSrc(img);
}

const UNSPLASH_HOST = 'images.unsplash.com';

function isUnsplashSrc(src) {
  return typeof src === 'string' && src.includes(UNSPLASH_HOST);
}

/**
 * @param {string} src
 * @param {{ width: number, fit?: string, quality?: number, forceWidth?: boolean }} opts
 */
function withUnsplashSizing(src, { width, fit = 'crop', quality = 80, forceWidth = false }) {
  if (!isUnsplashSrc(src)) return src;
  try {
    const parsed = new URL(src);
    const hasWidth = parsed.searchParams.has('w');

    if (!forceWidth && hasWidth) {
      if (!parsed.searchParams.has('auto')) parsed.searchParams.set('auto', 'format');
      if (!parsed.searchParams.has('q')) parsed.searchParams.set('q', String(quality));
      return parsed.toString();
    }

    parsed.searchParams.set('auto', 'format');
    parsed.searchParams.set('fit', fit);
    parsed.searchParams.set('w', String(width));
    parsed.searchParams.set('q', String(quality));
    return parsed.toString();
  } catch {
    return src;
  }
}

/** In-page body / gallery: cap Unsplash at w=1200 when `w` is absent. */
export function resolveLogbookDisplaySrc(img, opts = {}) {
  const raw = resolveLogbookImageSrc(img);
  if (!raw) return null;
  const src = commonsSpecialFileThumbUrl(raw, opts.role === 'thumb' ? 960 : (opts.maxWidth ?? 1280)) || raw;

  if (opts.role === 'thumb') {
    const listSrc = resolveListImageUrl(src, { role: 'list', width: 400 });
    return withUnsplashSizing(listSrc, { width: 400, fit: 'crop', quality: 80, forceWidth: true });
  }

  const width = opts.maxWidth ?? 1200;
  const displaySrc = resolveListImageUrl(src, { role: 'hero' });
  return withUnsplashSizing(displaySrc, {
    width,
    fit: 'crop',
    quality: opts.quality ?? 80,
    forceWidth: Boolean(opts.forceWidth),
  });
}

function firstResolvableLogbookImage(images) {
  if (!Array.isArray(images) || images.length === 0) return null;
  for (const img of images) {
    if (resolveLogbookDisplaySrc(img)) return img;
  }
  return null;
}

export function logbookHeroImageUrl(images, opts = {}) {
  const first = firstResolvableLogbookImage(images);
  if (!first) return null;
  if (opts.thumbnail || opts.role === 'thumb') {
    return resolveLogbookDisplaySrc(first, { role: 'thumb' });
  }
  return resolveLogbookDisplaySrc(first, { maxWidth: 1200 });
}

function buildUnsplashThumbSrcSet(baseSrc, widths) {
  if (!isUnsplashSrc(baseSrc)) return null;
  return widths
    .map((w) => `${withUnsplashSizing(baseSrc, { width: w, forceWidth: true })} ${w}w`)
    .join(', ');
}

/**
 * Feed card thumbnail `src` / `srcSet` / `sizes` for archive layouts.
 *
 * @param {unknown[] | null | undefined} images
 * @param {{ viewMode: 'list' | 'column' | 'grid'; isCompact: boolean }} opts
 */
export function logbookFeedThumbImageProps(images, { viewMode, isCompact }) {
  const base = logbookHeroImageUrl(images, { thumbnail: true });
  if (!base) return { src: null, srcSet: undefined, sizes: undefined };

  const cardDense = viewMode === 'grid' && isCompact;
  let widths;
  let sizes;

  if (viewMode === 'list') {
    widths = [128, 256];
    sizes = '112px';
  } else if (viewMode === 'column') {
    widths = [400, 640, 960];
    sizes = '(min-width: 1024px) 680px, 100vw';
  } else if (cardDense) {
    widths = [320, 480, 640];
    sizes = '(min-width: 1024px) 24vw, (min-width: 640px) 32vw, 50vw';
  } else {
    widths = [480, 640, 800];
    sizes = '(min-width: 1024px) 48vw, 100vw';
  }

  const srcSet = buildUnsplashThumbSrcSet(base, widths);
  const src = srcSet
    ? withUnsplashSizing(base, { width: widths[widths.length - 1], forceWidth: true })
    : base;

  return {
    src,
    srcSet: srcSet || undefined,
    sizes: srcSet ? sizes : undefined,
  };
}

export function logbookImageUrlList(images, opts = {}) {
  if (!Array.isArray(images)) return [];
  const maxWidth = opts.maxWidth ?? 1200;
  return images
    .map((img) => resolveLogbookDisplaySrc(img, { maxWidth }))
    .filter(Boolean);
}
