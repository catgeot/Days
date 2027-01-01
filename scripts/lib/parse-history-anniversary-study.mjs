import { readFileSync } from 'fs';

const SKIP_LINE =
  /^(?:\d+\s*\/\s*\d+|---|\d{4} 역사|G A T E O|2027 역사|이 문서는|대상은|구성|읽는 방법|날짜 옆|«GATEO|한국 독자|월별 건수|날짜와 사건|기념식의|작성 2026|1~12월 한눈에|월\t번호|에요\.?$)/;

/**
 * @param {string} text
 */
export function parseStudyOverviewRows(text) {
  const lines = text.replace(/\r\n/g, '\n').split('\n').map((l) => l.trim());
  const rows = [];
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (!line.startsWith('날짜 2027년')) continue;
    const title = lines[i - 1]?.startsWith('날짜') ? '' : lines[i - 1]?.trim();
    if (!title) continue;
    const dateM = line.match(/2027년\s*(\d+)월\s*(\d+)일/);
    if (!dateM) continue;
    const date = `2027-${dateM[1].padStart(2, '0')}-${dateM[2].padStart(2, '0')}`;
    const slugM = line.match(/GATEO 연결\s+([a-z0-9-]+)/i);
    const slug = slugM ? slugM[1] : '';
    const locM = line.match(/국가·도시\s+(.+?)\s*·\s*GATEO/i);
    const locRaw = locM ? locM[1] : '';
    const locParts = locRaw.split('·').map((s) => s.trim()).filter(Boolean);
    const country = locParts[0] || '';
    const city = locParts.slice(1).join(' · ') || '';
    rows.push({
      num: rows.length + 1,
      date,
      title,
      country,
      city,
      slug,
    });
  }
  return rows;
}

function normalizeLines(text) {
  return text
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

function isJunkLine(line) {
  if (SKIP_LINE.test(line)) return true;
  if (/^-- \d+ of \d+ --$/.test(line)) return true;
  if (/^\d{4} 역사 기념일/.test(line)) return true;
  if (/^\d+월\s+\d+건$/.test(line)) return true;
  if (/^\d+$/.test(line)) return true;
  if (line === '역사적 배경' || line === '오늘날의 의미' || line === '한국에서 떠올려 보면') {
    return true;
  }
  return false;
}

/**
 * @param {string} paragraph
 */
function isKoreaCompareParagraph(paragraph) {
  return /견주어|닮았|가깝|비교해|한국에서|한국의 .+과 함께|한국의 .+와 함께/.test(paragraph);
}

/**
 * @param {string} text
 */
export function toHaeyoStyle(text) {
  return text
    .replace(/았습니다\./g, '았어요.')
    .replace(/었습니다\./g, '었어요.')
    .replace(/입니다\./g, '이에요.')
    .replace(/습니다\./g, '어요.')
    .replace(/됩니다\./g, '돼요.')
    .replace(/없습니다\./g, '없어요.')
    .replace(/있습니다\./g, '있어요.')
    .replace(/했습니다\./g, '했어요.')
    .replace(/습니다,/g, '어요,')
    .replace(/입니다,/g, '이에요,');
}

/**
 * @param {string[]} paragraphs
 */
function linesToParagraphs(bodyLines) {
  let current = '';
  const paras = [];
  for (const line of bodyLines) {
    current += line;
    const trimmed = line.trim();
    if (/[.?!]$/.test(trimmed) || trimmed.endsWith('다.') || trimmed.endsWith('요.')) {
      paras.push(current);
      current = '';
    }
  }
  if (current.trim()) paras.push(current);
  return paras;
}

function splitBodySections(paragraphs) {
  if (!paragraphs.length) {
    return { historicalBackground: '', todaysMeaning: '', koreaReflection: '' };
  }
  let koreaIdx = -1;
  for (let i = paragraphs.length - 1; i >= 0; i -= 1) {
    if (isKoreaCompareParagraph(paragraphs[i])) {
      koreaIdx = i;
      break;
    }
  }
  const koreaReflection = koreaIdx >= 0 ? paragraphs[koreaIdx] : '';
  const core = koreaIdx >= 0 ? paragraphs.filter((_, i) => i !== koreaIdx) : paragraphs;
  const historicalBackground = core[0] || '';
  const todaysMeaning = core.slice(1).join('\n\n');
  return {
    historicalBackground: toHaeyoStyle(historicalBackground),
    todaysMeaning: toHaeyoStyle(todaysMeaning),
    koreaReflection: koreaReflection ? toHaeyoStyle(koreaReflection) : '',
  };
}

/**
 * @param {string} filePath
 * @param {{ date: string, title: string }[]} overviewRows
 */
export function parseStudyBodies(filePath, overviewRows) {
  const text = readFileSync(filePath, 'utf8');
  const lines = normalizeLines(text);
  const byKey = new Map();

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (!line.startsWith('날짜 2027년')) continue;
    const titleLine = lines[i - 1];
    if (!titleLine || titleLine.startsWith('날짜')) continue;

    const dateM = line.match(/2027년 (\d+)월 (\d+)일/);
    if (!dateM) continue;
    const date = `2027-${dateM[1].padStart(2, '0')}-${dateM[2].padStart(2, '0')}`;
    const title = titleLine.trim();
    const key = `${date}|${title}`;

    let j = i + 1;
    let note = '';
    if (lines[j]?.startsWith('비고 ')) {
      note = lines[j].slice(3).trim();
      j += 1;
    }

    const bodyLines = [];
    while (j < lines.length) {
      const peek = lines[j];
      if (peek.startsWith('날짜 2027년')) break;
      if (/^\d+월\s+\d+건$/.test(peek)) break;
      if (lines[j + 1]?.startsWith('날짜 2027년')) break;
      if (isJunkLine(peek)) {
        j += 1;
        continue;
      }
      bodyLines.push(peek);
      j += 1;
    }

    const paragraphs = linesToParagraphs(bodyLines)
      .map((p) => p.replace(/\s+/g, ' ').trim())
      .filter((p) => p.length > 15);

    const sections = splitBodySections(paragraphs);
    byKey.set(key, { note, ...sections });
    i = j - 1;
  }

  return overviewRows.map((row) => {
    const key = `${row.date}|${row.title}`;
    const body = byKey.get(key);
    if (!body) {
      throw new Error(`study body missing for ${key}`);
    }
    return { ...row, ...body };
  });
}