import { editorialLogbookBadgeLocale } from './logbookEditorial.js';

export const LOGBOOK_EDITORIAL_WRITING_NOTE_KO = {
  title: '작성 안내',
  notice: 'GATEO 에디터 · AI 보조 · 실제 방문기 아님',
  body: '이 글은 공개된 자료와 현지 정보를 바탕으로 GATEO 에디터가 AI의 도움을 받아 썼어요. 방문 전 현지 정보는 공식 안내로 한 번 더 확인해 주세요.',
};

export const LOGBOOK_EDITORIAL_WRITING_NOTE_EN = {
  title: 'Writing note',
  notice: 'GATEO Editor · AI-assisted · not a personal trip report',
  body: 'Written by GATEO Editor with generative AI assistance based on publicly available materials and local information. Please verify local details with official sources before visiting.',
};

export const LOGBOOK_EDITORIAL_TERMS_CLAUSE_KO =
  'GATEO 기행문(/blog)은 운영자가 공개된 자료와 현지 정보를 바탕으로 생성형 인공지능의 도움을 받아 작성한 편집 콘텐츠이며, 작성자가 직접 방문한 기록(실제 방문기)이 아닙니다. 각 기행문 본문 끝의 «작성 안내»에서 이를 알려 드립니다.';

export const LOGBOOK_EDITORIAL_TERMS_CLAUSE_EN =
  'GATEO travelogues (/blog) are editorial content written by the operator with the assistance of generative AI, based on publicly available materials and local information, and are not records of a personal visit.';

export function editorialWritingNoteCopy(reportOrLocale) {
  const locale =
    reportOrLocale != null && typeof reportOrLocale === 'object'
      ? editorialLogbookBadgeLocale(reportOrLocale)
      : String(reportOrLocale || 'ko');
  return String(locale).toLowerCase().startsWith('en')
    ? LOGBOOK_EDITORIAL_WRITING_NOTE_EN
    : LOGBOOK_EDITORIAL_WRITING_NOTE_KO;
}
