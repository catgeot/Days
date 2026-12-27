import { getMrtAccommodationSearchUrl } from './affiliate.js';
import { isMrtDomesticLocation } from './mrtStayQuery.js';

const BOLD_PLACEHOLDER_PREFIX = '\uE000B';
const BOLD_PLACEHOLDER_SUFFIX = '\uE000';

const BLOCKED_SCHEME = /^(?:javascript|data|vbscript|file|blob):/i;
const HEADING_RE = /^(#{1,3})\s+(\S.*)$/;
const BOLD_HEADING_RE = /^\*\*([^*].*?)\*\*$/;
const UL_RE = /^[ \t]*[-*•]\s+(\S.*)$/;
const OL_RE = /^[ \t]*\d+[.)]\s+(\S.*)$/;
const INLINE_RE =
  /\[@([^@\n]{1,80})@\]|\[([^\]\n]+)\]\(([^()\s]*(?:\([^()\s]*\)[^()\s]*)*)\)|\*\*([^*\n]+)\*\*|(https?:\/\/[^\s<]+)/gi;

/**
 * http(s) only. javascript:, data:, protocol-relative, and broken URLs are blocked.
 * @param {unknown} raw
 * @returns {{ kind: 'external', href: string } | { kind: 'blocked' }}
 */
/**
 * 단일 `*기울임*` 마크다운 구분자만 제거. `**굵게**`는 유지.
 * @param {unknown} text
 */
export function stripSingleAsteriskEmphasis(text) {
  const source = String(text ?? '');
  /** @type {string[]} */
  const boldSegments = [];
  const protectedText = source.replace(/\*\*([^*\n]+)\*\*/g, (match) => {
    const id = boldSegments.length;
    boldSegments.push(match);
    return `${BOLD_PLACEHOLDER_PREFIX}${id}${BOLD_PLACEHOLDER_SUFFIX}`;
  });
  const stripped = protectedText.replace(/\*([^*\n]+)\*/g, '$1');
  return stripped.replace(
    new RegExp(`${BOLD_PLACEHOLDER_PREFIX}(\\d+)${BOLD_PLACEHOLDER_SUFFIX}`, 'g'),
    (_, index) => boldSegments[Number(index)] ?? '',
  );
}

export function classifyHref(raw) {
  const value = String(raw ?? '').trim();
  if (!value || BLOCKED_SCHEME.test(value) || value.startsWith('//') || /\s/.test(value)) {
    return { kind: 'blocked' };
  }
  let url;
  try {
    url = new URL(value);
  } catch {
    return { kind: 'blocked' };
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return { kind: 'blocked' };
  if (url.username || url.password) return { kind: 'blocked' };
  return { kind: 'external', href: url.href };
}

function trimUrlTail(raw) {
  let url = String(raw || '');
  let rest = '';
  while (url && /[),.;:!?\]>'"]$/.test(url)) {
    const last = url.slice(-1);
    if (last === ')') {
      const opens = (url.match(/\(/g) || []).length;
      const closes = (url.match(/\)/g) || []).length;
      if (opens >= closes) break;
    }
    rest = last + rest;
    url = url.slice(0, -1);
  }
  return { url, rest };
}

function splitTableCells(line) {
  let raw = String(line || '').trim();
  if (raw.startsWith('|')) raw = raw.slice(1);
  if (raw.endsWith('|')) raw = raw.slice(0, -1);
  return raw.split('|').map((cell) => cell.trim());
}

function isSeparatorCells(cells) {
  return cells.length >= 2 && cells.every((cell) => /^:?-{3,}:?$/.test(cell.replace(/\s/g, '')));
}

function isTableRow(line) {
  const trimmed = String(line || '').trim();
  if (!trimmed.includes('|')) return false;
  return splitTableCells(trimmed).length >= 2;
}

function matchHeading(line) {
  const trimmed = String(line || '').trim();
  const hash = HEADING_RE.exec(trimmed);
  if (hash) return { level: hash[1].length, text: hash[2].trim() };
  const bold = BOLD_HEADING_RE.exec(trimmed);
  if (!bold) return null;
  const text = bold[1].trim();
  if (!text || text.length > 28 || /[.!?。]$/.test(text)) return null;
  return { level: 3, text };
}

function listBody(line) {
  const ordered = OL_RE.exec(line);
  if (ordered) return ordered[1];
  const bullet = UL_RE.exec(line);
  return bullet ? bullet[1] : '';
}

/**
 * @param {string} line
 * @param {{ extractStayMarkers?: boolean }} options
 * @param {number} depth
 */
function parseInlineLine(line, options, depth = 0) {
  if (depth > 4) return [{ type: 'text', text: String(line || '') }];
  const source = String(line || '');
  const extractStay = options.extractStayMarkers === true;
  /** @type {Array<Record<string, unknown>>} */
  const inlines = [];
  const re = new RegExp(INLINE_RE.source, 'gi');
  let last = 0;
  let match = re.exec(source);
  while (match) {
    if (match.index > last) {
      inlines.push({ type: 'text', text: source.slice(last, match.index) });
    }
    if (match[1] != null) {
      const label = match[1].trim();
      if (extractStay && label) inlines.push({ type: 'stay', label });
      else if (options.keepStaySyntax) inlines.push({ type: 'text', text: match[0] });
      else inlines.push({ type: 'text', text: label || match[0] });
    } else if (match[2] != null) {
      const children = parseInlineLine(match[2], options, depth + 1);
      const href = classifyHref(match[3]);
      if (href.kind === 'blocked') inlines.push(...children);
      else inlines.push({ type: 'link', href: href.href, external: true, inlines: children });
    } else if (match[4] != null) {
      inlines.push({
        type: 'strong',
        inlines: parseInlineLine(match[4], options, depth + 1),
      });
    } else if (match[5] != null) {
      const { url, rest } = trimUrlTail(match[5]);
      const href = classifyHref(url);
      if (href.kind === 'external') {
        inlines.push({ type: 'link', href: href.href, external: true, inlines: [{ type: 'text', text: url }] });
      } else {
        inlines.push({ type: 'text', text: url });
      }
      if (rest) inlines.push({ type: 'text', text: rest });
    }
    last = re.lastIndex;
    match = re.exec(source);
  }
  if (last < source.length) inlines.push({ type: 'text', text: source.slice(last) });
  return inlines.length ? inlines : [{ type: 'text', text: '' }];
}

/**
 * Long local-info and planner copy that should leave the single pre-line paragraph.
 * @param {unknown} text
 */
export function placeInfoNeedsStructure(text) {
  const value = String(text ?? '');
  if (!value) return false;
  if (/\n/.test(value)) return true;
  if (/\[[^\]\n]+\]\([^()\s]*(?:\([^()\s]*\)[^()\s]*)*\)/.test(value)) return true;
  if (/\[@[^@\n]+@\]/.test(value)) return true;
  if (/\*\*[^*\n]+\*\*/.test(value)) return true;
  if (/https?:\/\//i.test(value)) return true;
  if (/^#{1,3}\s+\S/m.test(value)) return true;
  if (/^[ \t]*([-*•]|\d+[.)])\s+\S/m.test(value)) return true;
  if (/\|.+\|/.test(value) && /\|?\s*:?-{3,}:?\s*\|/.test(value)) return true;
  return false;
}

/**
 * @param {unknown} markdown
 * @param {{ extractStayMarkers?: boolean }} [options]
 */
export function parsePlaceInfoDocument(markdown, options = {}) {
  const lines = stripSingleAsteriskEmphasis(markdown).replace(/\r\n/g, '\n').split('\n');
  /** @type {Array<Record<string, unknown>>} */
  const blocks = [];
  /** @type {string[]} */
  let paragraph = [];

  const flushParagraph = () => {
    if (!paragraph.length) return;
    /** @type {Array<Record<string, unknown>>} */
    const inlines = [];
    paragraph.forEach((line, index) => {
      if (index) inlines.push({ type: 'break' });
      inlines.push(...parseInlineLine(line, options));
    });
    blocks.push({ type: 'p', inlines });
    paragraph = [];
  };

  let index = 0;
  while (index < lines.length) {
    const line = lines[index];
    if (!String(line).trim()) {
      flushParagraph();
      index += 1;
      continue;
    }
    if (isTableRow(line) && index + 1 < lines.length && isSeparatorCells(splitTableCells(lines[index + 1]))) {
      flushParagraph();
      const headers = splitTableCells(line).map((cell) => parseInlineLine(cell, options));
      index += 2;
      /** @type {Array<Array<Array<Record<string, unknown>>>>} */
      const rows = [];
      while (index < lines.length && String(lines[index]).trim() && isTableRow(lines[index]) && !isSeparatorCells(splitTableCells(lines[index]))) {
        const cells = splitTableCells(lines[index]).map((cell) => parseInlineLine(cell, options));
        while (cells.length < headers.length) cells.push([{ type: 'text', text: '' }]);
        rows.push(cells.slice(0, headers.length));
        index += 1;
      }
      blocks.push({ type: 'table', headers, rows });
      continue;
    }
    const heading = matchHeading(line);
    if (heading && !UL_RE.test(line) && !OL_RE.test(line)) {
      flushParagraph();
      blocks.push({
        type: 'heading',
        level: heading.level,
        inlines: parseInlineLine(heading.text, options),
      });
      index += 1;
      continue;
    }
    if (UL_RE.test(line) || OL_RE.test(line)) {
      flushParagraph();
      const ordered = OL_RE.test(line);
      /** @type {Array<Array<Record<string, unknown>>>} */
      const items = [];
      while (index < lines.length && (UL_RE.test(lines[index]) || OL_RE.test(lines[index]))) {
        const itemOrdered = OL_RE.test(lines[index]);
        if (itemOrdered !== ordered) break;
        items.push(parseInlineLine(listBody(lines[index]), options));
        index += 1;
      }
      blocks.push({ type: ordered ? 'ol' : 'ul', items });
      continue;
    }
    paragraph.push(line);
    index += 1;
  }
  flushParagraph();
  return blocks;
}

/**
 * Same neighborhood search the planner builds from `[@지역@]`.
 * @param {object | null | undefined} location
 * @param {unknown} region
 * @param {string} [suffix]
 */
export function buildStayRegionSearchUrl(location, region, suffix = '숙소') {
  const label = String(region ?? '').trim();
  if (!label || label.length > 40) return '';
  const placeName = String(location?.name || location?.name_ko || '').trim();
  const overlapping = Boolean(placeName) && (label.includes(placeName) || placeName.includes(label));
  const term = !placeName || overlapping ? label : `${label} ${placeName}`;
  const tail = String(suffix || '').trim();
  const keyword = tail ? `${term} ${tail}` : term;
  return getMrtAccommodationSearchUrl(keyword, {
    isDomestic: isMrtDomesticLocation(location),
  });
}
