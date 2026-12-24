const HORIZONTAL_RULE_RE = /^(?:-{3,}|\*{3,}|_{3,})$/;
const TRAILING_NOTICE_MAX_CHARS = 240;
const TRAILING_NOTICE_SCAN_NONEMPTY = 4;

function normalizeNoticeLine(line) {
  return String(line || '')
    .trim()
    .replace(/^>+\s*/, '')
    .replace(/[*_~`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function isHorizontalRuleLine(line) {
  return HORIZONTAL_RULE_RE.test(String(line || '').trim());
}

export function isEditorialTrailingAiNoticeLine(line) {
  const text = normalizeNoticeLine(line);
  if (!text || text.length > TRAILING_NOTICE_MAX_CHARS) return false;

  const korean =
    /GATEO\s*에디터/.test(text) &&
    (/AI\s*보조/.test(text) || /실제\s*방문기\s*아님/.test(text));
  const english =
    /GATEO\s*Editor/i.test(text) &&
    (/AI-assisted/i.test(text) || /not a personal trip report/i.test(text));
  return korean || english;
}

/**
 * Drop the legacy trailing AI disclosure (and an isolated HR immediately above it)
 * from editorial travelogue markdown/plain text. Scan only the last few nonempty
 * lines so a following place-link line can stay. Mid-body sentences stay.
 */
export function stripEditorialTrailingAiNotice(content) {
  const raw = String(content ?? '');
  if (!raw.trim()) return raw;

  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  const nonempty = [];
  for (let i = 0; i < lines.length; i += 1) {
    if (String(lines[i] || '').trim()) nonempty.push(i);
  }
  if (nonempty.length === 0) return '';

  const scanFrom = Math.max(0, nonempty.length - TRAILING_NOTICE_SCAN_NONEMPTY);
  let noticeLine = -1;
  for (let k = nonempty.length - 1; k >= scanFrom; k -= 1) {
    if (isEditorialTrailingAiNoticeLine(lines[nonempty[k]])) {
      noticeLine = nonempty[k];
      break;
    }
  }
  if (noticeLine < 0) return raw;

  let beforeEnd = noticeLine;
  while (beforeEnd > 0 && !String(lines[beforeEnd - 1] || '').trim()) beforeEnd -= 1;
  if (beforeEnd > 0 && isHorizontalRuleLine(lines[beforeEnd - 1])) {
    beforeEnd -= 1;
    while (beforeEnd > 0 && !String(lines[beforeEnd - 1] || '').trim()) beforeEnd -= 1;
  }

  let afterStart = noticeLine + 1;
  while (afterStart < lines.length && !String(lines[afterStart] || '').trim()) afterStart += 1;

  const before = lines.slice(0, beforeEnd);
  const after = lines.slice(afterStart);
  if (after.length === 0) {
    return before.join('\n').replace(/\s+$/, '');
  }

  const beforeText = before.join('\n').replace(/\s+$/, '');
  const afterText = after.join('\n').replace(/\s+$/, '');
  if (!beforeText) return afterText;
  return `${beforeText}\n\n${afterText}`;
}
