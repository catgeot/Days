import imageCompression from 'browser-image-compression';
import { supabase } from '../../../shared/api/supabase';
import {
  LOGBOOK_PRIVATE_BUCKET,
  makePrivateLogbookRef,
} from './logbookPrivateImages.js';

const COMPRESS_OPTIONS = { maxSizeMB: 1, maxWidthOrHeight: 1920, useWebWorker: true };

export async function uploadLogbookStorageImage(file, options = {}) {
  const compressed = await imageCompression(file, COMPRESS_OPTIONS);
  const fileExt = (compressed.name.split('.').pop() || 'jpg').replace(/[^\w]/g, '') || 'jpg';
  const stamp = `${Date.now()}_${Math.random().toString(36).slice(2, 11)}.${fileExt}`;
  const isPublic = Boolean(options.isPublic);
  const userId = String(options.userId || '').trim();

  if (!isPublic && userId) {
    const objectPath = `${userId}/${stamp}`;
    const { error } = await supabase.storage.from(LOGBOOK_PRIVATE_BUCKET).upload(objectPath, compressed);
    if (error) throw error;
    return makePrivateLogbookRef(objectPath);
  }

  const fileName = `logbook/${stamp}`;
  const { error } = await supabase.storage.from('images').upload(fileName, compressed);
  if (error) throw error;
  const { data } = supabase.storage.from('images').getPublicUrl(fileName);
  return data.publicUrl;
}
