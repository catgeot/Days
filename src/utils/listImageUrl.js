/**
 * List/thumbnail image URLs — keep detail/hero on full resolution.
 */

const VISITKOREA_HOSTS = ['tong.visitkorea.or.kr', 'cdn.visitkorea.or.kr'];

const WIKIMEDIA_IMAGE_HOSTS = [
  'upload.wikimedia.org',
  'commons.wikimedia.org',
  'thumb.wikimedia.org',
];

function isVisitKoreaHost(hostname) {
  return VISITKOREA_HOSTS.some(
    (host) => hostname === host || hostname.endsWith(`.${host}`),
  );
}

function isWikimediaImageHost(hostname) {
  return WIKIMEDIA_IMAGE_HOSTS.some(
    (host) => hostname === host || hostname.endsWith(`.${host}`),
  );
}

/**
 * @param {string | null | undefined} url
 * @param {{ role?: 'list' | 'hero', width?: number }} [opts]
 * @returns {string}
 */
export function resolveListImageUrl(url, opts = {}) {
  let raw = String(url || '').trim();
  if (!raw) return '';
  if (raw.startsWith('//')) raw = `https:${raw}`;
  else if (/^http:\/\//i.test(raw)) raw = raw.replace(/^http:\/\//i, 'https://');
  const role = opts.role || 'list';
  if (role === 'hero') return raw;

  const maxWidth = opts.width ?? 192;

  try {
    const parsed = new URL(raw.startsWith('//') ? `https:${raw}` : raw);
    if (role === 'list' && isVisitKoreaHost(parsed.hostname)) {
      const cms2 = parsed.pathname.match(
        /\/cms2\/website\/(\d+)\/(\d+)\.(\w+)$/i,
      );
      if (cms2) {
        parsed.pathname = `/cms/resource/${cms2[1]}/${cms2[2]}_image1_1.${cms2[3]}`;
        return parsed.toString();
      }
      if (/_image2_1\./i.test(parsed.pathname)) {
        parsed.pathname = parsed.pathname.replace(/_image2_1\./gi, '_image1_1.');
      }
      return parsed.toString();
    }
    if (parsed.hostname === 'images.unsplash.com') {
      parsed.searchParams.set('auto', 'format');
      parsed.searchParams.set('fit', 'crop');
      parsed.searchParams.set('w', String(maxWidth));
      parsed.searchParams.set('q', '80');
      return parsed.toString();
    }
    if (isWikimediaImageHost(parsed.hostname)) {
      return raw;
    }
  } catch {
    return raw;
  }
  return raw;
}
