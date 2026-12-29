import { supabase } from '../../../shared/api/supabase';

export const LOGBOOK_PRIVATE_BUCKET = 'logbook-private';
export const LOGBOOK_PRIVATE_PREFIX = 'gateo-private:logbook-private/';
const SIGNED_TTL_SEC = 60 * 30;

export function isPrivateLogbookRef(value) {
  return typeof value === 'string' && value.startsWith(LOGBOOK_PRIVATE_PREFIX);
}

export function privateLogbookObjectPath(value) {
  if (!isPrivateLogbookRef(value)) return '';
  return value.slice(LOGBOOK_PRIVATE_PREFIX.length);
}

export function makePrivateLogbookRef(objectPath) {
  return `${LOGBOOK_PRIVATE_PREFIX}${objectPath}`;
}

function collectPrivateRefsFromText(text) {
  const source = String(text || '');
  const found = [];
  const re = /gateo-private:logbook-private\/[^\s)"']+/g;
  let match = re.exec(source);
  while (match) {
    found.push(match[0]);
    match = re.exec(source);
  }
  return found;
}

async function signPath(objectPath) {
  const { data, error } = await supabase.storage
    .from(LOGBOOK_PRIVATE_BUCKET)
    .createSignedUrl(objectPath, SIGNED_TTL_SEC);
  if (error || !data?.signedUrl) return '';
  return data.signedUrl;
}

export async function resolvePrivateLogbookUrl(value) {
  if (!isPrivateLogbookRef(value)) return value;
  const signed = await signPath(privateLogbookObjectPath(value));
  return signed || value;
}

export async function signLogbookImageList(images) {
  if (!Array.isArray(images) || !images.length) return images || [];
  const out = [];
  for (const item of images) {
    if (typeof item === 'string') {
      out.push(await resolvePrivateLogbookUrl(item));
      continue;
    }
    if (item && typeof item === 'object') {
      const raw = item.url || item.publicUrl || '';
      if (isPrivateLogbookRef(raw)) {
        const signed = await resolvePrivateLogbookUrl(raw);
        out.push({ ...item, url: signed, publicUrl: signed });
        continue;
      }
    }
    out.push(item);
  }
  return out;
}

export async function signLogbookContent(content) {
  const source = String(content || '');
  const refs = [...new Set(collectPrivateRefsFromText(source))];
  if (!refs.length) return source;
  let next = source;
  for (const ref of refs) {
    const signed = await resolvePrivateLogbookUrl(ref);
    if (signed && signed !== ref) next = next.split(ref).join(signed);
  }
  return next;
}

export async function hydrateLogbookReportMedia(report) {
  if (!report) return report;
  const images = await signLogbookImageList(report.images);
  const content = await signLogbookContent(report.content);
  return { ...report, images, content };
}

export async function hydrateLogbookReportList(rows) {
  if (!Array.isArray(rows) || !rows.length) return rows || [];
  const out = [];
  for (const row of rows) {
    out.push(await hydrateLogbookReportMedia(row));
  }
  return out;
}

export async function publishPrivateLogbookMedia(report) {
  if (!report) return report;
  const mapping = new Map();

  const promoteRef = async (ref) => {
    if (!isPrivateLogbookRef(ref) || mapping.has(ref)) return mapping.get(ref) || ref;
    const objectPath = privateLogbookObjectPath(ref);
    const { data: blob, error: downloadError } = await supabase.storage
      .from(LOGBOOK_PRIVATE_BUCKET)
      .download(objectPath);
    if (downloadError || !blob) {
      mapping.set(ref, ref);
      return ref;
    }
    const fileName = `logbook/${Date.now()}_${Math.random().toString(36).slice(2, 11)}_${objectPath.split('/').pop()}`;
    const { error: uploadError } = await supabase.storage.from('images').upload(fileName, blob);
    if (uploadError) {
      mapping.set(ref, ref);
      return ref;
    }
    const { data } = supabase.storage.from('images').getPublicUrl(fileName);
    mapping.set(ref, data.publicUrl);
    return data.publicUrl;
  };

  const nextImages = [];
  for (const item of report.images || []) {
    if (typeof item === 'string') nextImages.push(await promoteRef(item));
    else nextImages.push(item);
  }

  let nextContent = String(report.content || '');
  for (const ref of collectPrivateRefsFromText(nextContent)) {
    const published = await promoteRef(ref);
    nextContent = nextContent.split(ref).join(published);
  }

  return {
    ...report,
    images: nextImages,
    content: nextContent,
  };
}
