import {
  isPrivateLogbookRef,
  LOGBOOK_PRIVATE_BUCKET,
  privateLogbookObjectPath,
} from './logbookPrivateImages.js';

const IMAGES_BUCKET = 'images';

function normalizeUserId(userId) {
  return String(userId || '').trim().toLowerCase();
}

function isOwnPrivateObjectPath(objectPath, userId) {
  const uid = normalizeUserId(userId);
  if (!uid || !objectPath) return false;
  const folder = String(objectPath).split('/')[0]?.toLowerCase();
  return folder === uid;
}

function imagesBucketLogbookPath(value) {
  if (typeof value !== 'string' || !value.trim() || isPrivateLogbookRef(value)) return '';
  try {
    const { pathname } = new URL(value);
    const match = pathname.match(/\/storage\/v1\/object\/(?:public|sign)\/images\/(logbook\/[^?]+)/i);
    if (match?.[1]) return decodeURIComponent(match[1]);
  } catch {
    return '';
  }
  return '';
}

/** App public uploads use logbook/{userId}/… when ownership is path-verifiable (see uploadLogbookStorageImage). */
function isOwnPublicLogbookObjectPath(objectPath, userId) {
  const uid = normalizeUserId(userId);
  if (!uid || !objectPath) return false;
  const parts = String(objectPath).split('/');
  if (parts[0] !== 'logbook' || parts.length < 3) return false;
  return parts[1].toLowerCase() === uid;
}

function maybeCollectPublicLogbookPath(publicPath, userId, publicPaths) {
  if (publicPath && isOwnPublicLogbookObjectPath(publicPath, userId)) publicPaths.add(publicPath);
}

function collectPrivateRef(ref, userId, privatePaths) {
  if (!isPrivateLogbookRef(ref)) return;
  const objectPath = privateLogbookObjectPath(ref);
  if (isOwnPrivateObjectPath(objectPath, userId)) privatePaths.add(objectPath);
}

function collectImageValue(value, userId, privatePaths, publicPaths) {
  if (typeof value === 'string') {
    collectPrivateRef(value, userId, privatePaths);
    maybeCollectPublicLogbookPath(imagesBucketLogbookPath(value), userId, publicPaths);
    return;
  }
  if (value && typeof value === 'object') {
    for (const key of ['url', 'publicUrl', 'src']) {
      if (value[key]) collectImageValue(value[key], userId, privatePaths, publicPaths);
    }
  }
}

function collectPrivateRefsFromText(text, userId, privatePaths, publicPaths) {
  const source = String(text || '');
  const re = /gateo-private:logbook-private\/[^\s)"']+/g;
  let match = re.exec(source);
  while (match) {
    collectPrivateRef(match[0], userId, privatePaths);
    match = re.exec(source);
  }
  const urlRe = /https?:\/\/[^\s)"']+/g;
  match = urlRe.exec(source);
  while (match) {
    maybeCollectPublicLogbookPath(imagesBucketLogbookPath(match[0]), userId, publicPaths);
    match = urlRe.exec(source);
  }
}

/**
 * @returns {{ bucket: string, paths: string[] }[]}
 */
export function groupOwnedLogbookStorageRemovals({ images, content, userId }) {
  const privatePaths = new Set();
  const publicPaths = new Set();

  if (!normalizeUserId(userId)) return [];

  for (const item of images || []) {
    collectImageValue(item, userId, privatePaths, publicPaths);
  }
  collectPrivateRefsFromText(content, userId, privatePaths, publicPaths);

  const groups = [];
  if (privatePaths.size) {
    groups.push({ bucket: LOGBOOK_PRIVATE_BUCKET, paths: [...privatePaths] });
  }
  if (publicPaths.size) {
    groups.push({ bucket: IMAGES_BUCKET, paths: [...publicPaths] });
  }
  return groups;
}

export async function removeOwnedLogbookStorage(client, { images, content, userId }) {
  const groups = groupOwnedLogbookStorageRemovals({ images, content, userId });
  for (const { bucket, paths } of groups) {
    if (!paths.length) continue;
    try {
      const { error } = await client.storage.from(bucket).remove(paths);
      if (error) {
        console.debug('logbookReportStorageCleanup: remove failed', { bucket, count: paths.length, message: error.message });
      }
    } catch (err) {
      console.debug('logbookReportStorageCleanup: remove threw', {
        bucket,
        count: paths.length,
        message: err?.message || String(err),
      });
    }
  }
}