import { trackEvent } from '../analytics/trackEvent.js';

const SHARE_ORIGIN = 'https://www.gateo.kr';

/**
 * Prod share URL. Host is always www.gateo.kr.
 * @param {{ surface: 'festival' | 'place', id: string, method?: 'share' | 'copy' }} input
 */
export function buildShareToFriendUrl({ surface, id, method }) {
  const itemId = String(id ?? '').trim();
  if (!itemId || (surface !== 'festival' && surface !== 'place')) return '';
  const medium = method === 'copy' ? 'copy' : 'webshare';
  const params = new URLSearchParams();
  if (surface === 'festival') params.set('festival', itemId);
  params.set('utm_source', 'share');
  params.set('utm_medium', medium);
  params.set('utm_campaign', surface === 'festival' ? `festival_${itemId}` : `place_${itemId}`);
  const path = surface === 'festival' ? '/korea' : `/place/${encodeURIComponent(itemId)}`;
  return `${SHARE_ORIGIN}${path}?${params.toString()}`;
}

async function copyText(text, nav, doc) {
  try {
    if (typeof nav?.clipboard?.writeText === 'function') {
      await nav.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* textarea fallback */
  }
  try {
    if (!doc?.body) return false;
    const area = doc.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.left = '-9999px';
    doc.body.appendChild(area);
    area.select();
    const ok = doc.execCommand('copy');
    area.remove();
    return Boolean(ok);
  } catch {
    return false;
  }
}

function trackShare(surface, itemId, method) {
  trackEvent('share_click', {
    surface,
    item_id: itemId,
    method,
  });
}

/**
 * Mobile share sheet when navigator.share exists. Otherwise copy.
 * A dismissed sheet (AbortError) is cancel, not a failure.
 * @param {{ surface: 'festival' | 'place', id: string, title?: string }} input
 * @param {{ navigator?: Navigator, document?: Document }} [env]
 */
export async function shareToFriend({ surface, id, title }, env = {}) {
  const itemId = String(id ?? '').trim();
  if (!itemId || (surface !== 'festival' && surface !== 'place')) return { method: 'fail' };
  const nav = env.navigator !== undefined ? env.navigator : globalThis.navigator;
  const doc = env.document !== undefined ? env.document : globalThis.document;
  const shareUrl = buildShareToFriendUrl({ surface, id: itemId, method: 'share' });
  const copyUrl = buildShareToFriendUrl({ surface, id: itemId, method: 'copy' });
  const canShare = typeof nav?.share === 'function';
  if (canShare) {
    try {
      await nav.share({ title: title || 'GATEO', url: shareUrl });
      trackShare(surface, itemId, 'share');
      return { method: 'share', url: shareUrl };
    } catch (error) {
      if (error?.name === 'AbortError') {
        trackShare(surface, itemId, 'cancel');
        return { method: 'cancel' };
      }
    }
  }
  const copied = await copyText(copyUrl, nav, doc);
  if (!copied) return { method: 'fail' };
  trackShare(surface, itemId, 'copy');
  return { method: 'copy', url: copyUrl };
}
