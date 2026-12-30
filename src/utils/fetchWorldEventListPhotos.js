import { supabase } from '../shared/api/supabase';
import {
  isUnsplashListPhoto,
  pickWorldEventListPhoto,
  pickWorldEventStaticListPhoto,
  readWorldEventListPhotoCache,
  writeWorldEventListPhotoCache,
} from './worldEventListPhoto';

/**
 * Hub list thumbs — session cache (Unsplash only), then event_hero_gallery Unsplash, then SSOT heroImage/heroImages.
 * SSOT paints immediately; DB Unsplash upgrades async so a slow gallery fetch still shows curated thumbs.
 * No live Unsplash API on hub load.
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

  let ssotFilled = false;
  for (const event of list) {
    if (isUnsplashListPhoto(photosById[event.id])) continue;
    const ssot = pickWorldEventStaticListPhoto(event);
    if (!ssot) continue;
    photosById[event.id] = ssot;
    ssotFilled = true;
  }
  if (ssotFilled) emit();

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
      // offline / blocked supabase — SSOT thumbs already painted
    }
  }

  writeWorldEventListPhotoCache(photosById);
  return photosById;
}