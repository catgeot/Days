import { supabase } from '../shared/api/supabase';
import {
  isUnsplashListPhoto,
  pickWorldEventListPhoto,
  pickWorldEventStaticListPhoto,
  readWorldEventListPhotoCache,
  writeWorldEventListPhotoCache,
} from './worldEventListPhoto';

/**
 * Hub list thumbs — session cache, then event_hero_gallery (Unsplash only), then SSOT heroImage.
 * Live Unsplash search is intentionally not called on hub load (rate limits / CORS noise).
 * @param {import('./worldEvents').WorldEvent[]} events
 * @param {string} [locale]
 * @param {{ onPhotos?: (photos: Record<string, { url: string, source: string, photographer?: string }>) => void }} [options]
 * @returns {Promise<Record<string, { url: string, source: string, photographer?: string }>>}
 */
export async function fetchWorldEventListPhotos(events, _locale = 'ko', options = {}) {
  const onPhotos = typeof options?.onPhotos === 'function' ? options.onPhotos : null;
  const photosById = { ...readWorldEventListPhotoCache() };
  const emit = () => {
    if (onPhotos) onPhotos({ ...photosById });
  };
  const list = Array.isArray(events) ? events.filter((event) => event?.id) : [];
  const withoutUrl = list.filter((event) => !photosById[event.id]?.url);
  if (withoutUrl.length) {
    for (const event of withoutUrl) {
      const staticPhoto = pickWorldEventStaticListPhoto(event);
      if (staticPhoto) {
        photosById[event.id] = staticPhoto;
      }
    }
    emit();
  }

  const needsDbUnsplash = list.filter((event) => !isUnsplashListPhoto(photosById[event.id]));
  if (needsDbUnsplash.length) {
    try {
      const { data, error } = await supabase
        .from('event_hero_gallery')
        .select('event_id, images')
        .in(
          'event_id',
          needsDbUnsplash.map((event) => event.id),
        );

      if (!error && Array.isArray(data)) {
        let upgraded = false;
        for (const row of data) {
          const picked = pickWorldEventListPhoto(row?.images);
          if (!picked) continue;
          photosById[row.event_id] = picked;
          upgraded = true;
        }
        if (upgraded) emit();
      }
    } catch {
      // offline / blocked supabase — SSOT hero thumbs already painted
    }
  }

  writeWorldEventListPhotoCache(photosById);
  return photosById;
}