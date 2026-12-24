import { stripHtmlAndMarkdown } from '../../edge/placeMetaDescription.js';
import { stripEditorialTrailingAiNotice } from '../../utils/stripEditorialTrailingAiNotice.js';

export const EDITORIAL_SSR_BODY_MAX_CHARS = 12000;
export const EDITORIAL_SSR_BODY_MAX_PARAS = 48;

const PHOTO_PLACEHOLDER_RE = /\[사진\s*\d+\]|\[LOGBOOK_PHOTO:\s*\d+\]/gi;

function cleanBlock(block) {
  const stripped = stripHtmlAndMarkdown(
    String(block || '')
      .replace(PHOTO_PLACEHOLDER_RE, ' ')
      .replace(/^---+$/gm, ' '),
  );
  return stripped.trim();
}

function editorialBodyBlocks(
  content,
  {
    maxChars = EDITORIAL_SSR_BODY_MAX_CHARS,
    maxParagraphs = EDITORIAL_SSR_BODY_MAX_PARAS,
    stripTrailingAiNotice = false,
  } = {},
) {
  const source = stripTrailingAiNotice
    ? stripEditorialTrailingAiNotice(String(content || ''))
    : String(content || '');
  const raw = source.replace(/\r\n/g, '\n').trim();
  if (!raw) return [];

  const blocks = raw
    .split(/\n\s*\n/)
    .map((block) => cleanBlock(block))
    .filter(Boolean);

  const paragraphs = [];
  let used = 0;
  for (const block of blocks) {
    if (paragraphs.length >= maxParagraphs || used >= maxChars) break;
    const room = maxChars - used;
    const text = block.length > room ? `${block.slice(0, Math.max(0, room - 1)).trim()}…` : block;
    if (!text) break;
    paragraphs.push(text);
    used += text.length;
  }
  return paragraphs;
}

/**
 * Markdown/HTML editorial body → plain paragraphs for crawler HTML.
 * Caps length so a long post cannot inflate the first response without bound.
 * Display HTML drops the legacy trailing AI notice; JSON-LD uses editorialBodyPlainText.
 */
export function editorialBodyParagraphs(content, options = {}) {
  return editorialBodyBlocks(content, { ...options, stripTrailingAiNotice: options.stripTrailingAiNotice ?? true });
}

export function editorialBodyPlainText(content, options = {}) {
  return editorialBodyBlocks(content, { ...options, stripTrailingAiNotice: options.stripTrailingAiNotice ?? false }).join(
    '\n\n',
  );
}
