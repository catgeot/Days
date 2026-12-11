import { resolveGalleryImageAltText } from '../components/PlaceCard/common/galleryPhotoNote.js';
import { resolveEditorialReviewPhotoNoteText } from './editorialReviewPhotoNote.js';
import {
  parseLogbookPhotoIndex,
  splitLogbookPhotoPlaceholders,
} from '../pages/DailyReport/utils/logbookMarkdownSnippet.js';

const TIP_HEADING = /^\*{0,2}\s*여행 팁/;
const PHOTO_TOKEN = /^\[사진\s*\d+\]$/;

function stripInlineMarkdown(text) {
  return String(text || '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[-*]\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function isSkippableAltBlock(block) {
  const raw = String(block || '').trim();
  if (!raw) return true;
  if (TIP_HEADING.test(raw)) return true;
  const lines = raw.split('\n').map((line) => line.trim()).filter(Boolean);
  if (!lines.length) return true;
  if (lines.length === 1 && /^#{1,6}\s/.test(lines[0])) return true;
  const bullets = lines.filter((line) => /^[-*]\s+/.test(line)).length;
  return bullets >= 2 || (bullets >= 1 && bullets === lines.length);
}

function clipAlt(text) {
  const max = 220;
  if (text.length <= max) return text;
  const slice = text.slice(0, max);
  const sentenceEnd = Math.max(slice.lastIndexOf('요.'), slice.lastIndexOf('다.'), slice.lastIndexOf('. '));
  if (sentenceEnd >= 40) {
    const end = slice[sentenceEnd] === '.' ? sentenceEnd + 1 : sentenceEnd + 2;
    return slice.slice(0, end).trim();
  }
  return `${slice.trim()}…`;
}

/** 사진 토큰 바로 앞 문단. 여행 팁·목록·제목만 있는 덩어리는 사진 설명이 아니다. */
export function logbookAltFromPrecedingMarkdown(markdown) {
  const blocks = String(markdown || '')
    .split(/\n\s*\n+/)
    .map((block) => block.trim())
    .filter(Boolean);
  for (let i = blocks.length - 1; i >= 0; i -= 1) {
    if (isSkippableAltBlock(blocks[i])) continue;
    const text = stripInlineMarkdown(blocks[i]);
    if (text.length < 8) continue;
    return clipAlt(text);
  }
  return '';
}

/**
 * 기행문 사진 alt.
 * 이미지 객체의 설명·캡션이 있으면 그것을 쓰고, 없으면 `[사진 N]` 앞 본문을 쓴다.
 */
export function resolveLogbookPhotoAlt(parts, photoPartIndex, image, fallback = '') {
  if (image && typeof image === 'object') {
    const note = resolveEditorialReviewPhotoNoteText(image);
    if (note) return note;
    const described = resolveGalleryImageAltText(image);
    if (described) return described;
  }
  if (Array.isArray(parts) && photoPartIndex >= 0) {
    for (let i = photoPartIndex - 1; i >= 0; i -= 1) {
      const part = String(parts[i] ?? '');
      if (PHOTO_TOKEN.test(part.trim())) continue;
      const prose = logbookAltFromPrecedingMarkdown(part);
      if (prose) return prose;
    }
  }
  return String(fallback ?? '').trim();
}

export function resolveLogbookContentImageAlt(content, images, imageIndex, fallback = '') {
  const parts = splitLogbookPhotoPlaceholders(content || '');
  const photoPartIndex = parts.findIndex((part) => parseLogbookPhotoIndex(part) === imageIndex);
  const image = Array.isArray(images) ? images[imageIndex] : undefined;
  return resolveLogbookPhotoAlt(parts, photoPartIndex, image, fallback);
}
