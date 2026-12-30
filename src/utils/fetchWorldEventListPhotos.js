import { supabase } from '../shared/api/supabase';
import {
  pickWorldEventListPhoto,
  pickWorldEventStaticListPhoto,
  readWorldEventListPhotoCache,
  writeWorldEventListPhotoCache,
} from './worldEventListPhoto';

/**
 * Hub list thumbs — session cache (Unsplash only), then event_hero_gallery, then SSOT Unsplash hero URLs.
 * No live Unsplash API on hub load. Wikimedia seeds are not list card photos.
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
  const missing = list.filter((event) => !photosById[event.id]?.url);

  if (missing.length) {
    try {
      const { data, error } = await supabase
        .from('event_hero_gallery')
        .select('event_id, images')
        .in(
          'event_id',
          missing.map((event) => event.id),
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
      // offline / blocked supabase — icon placeholders below
    }
  }

  let ssotFilled = false;
  const stillMissing = list.filter((event) => !photosById[event.id]?.url);
  for (const event of stillMissing) {
    const ssotUnsplash = pickWorldEventStaticListPhoto(event);
    if (ssotUnsplash) {
      photosById[event.id] = ssotUnsplash;
      ssotFilled = true;
    }
  }
  if (ssotFilled) emit();

  writeWorldEventListPhotoCache(photosById);
  return photosById;
}