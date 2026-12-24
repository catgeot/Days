const HORIZONTAL_RULE_RE = /^(?:-{3,}|\*{3,}|_{3,})$/;
const TRAILING_NOTICE_MAX_CHARS = 240;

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
 * from editorial travelogue markdown/plain text. Mid-body sentences stay.
 */
export function stripEditorialTrailingAiNotice(content) {
  const raw = String(content ?? '');
  if (!raw.trim()) return raw;

  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  let end = lines.length;
  while (end > 0 && !String(lines[end - 1] || '').trim()) end -= 1;
  if (end === 0) return '';

  if (!isEditorialTrailingAiNoticeLine(lines[end - 1])) return raw;

  end -= 1;
  while (end > 0 && !String(lines[end - 1] || '').trim()) end -= 1;
  if (end > 0 && isHorizontalRuleLine(lines[end - 1])) {
    end -= 1;
    while (end > 0 && !String(lines[end - 1] || '').trim()) end -= 1;
  }

  return lines.slice(0, end).join('\n').replace(/\s+$/, '');
}
