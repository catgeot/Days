#!/usr/bin/env node
/**
 * 2027 역사 기념일 52건 SSOT JSON 생성
 *   node scripts/generate-history-anniversaries-2027.mjs
 */
import { writeFileSync, readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import {
  parseStudyBodies,
  parseStudyOverviewRows,
} from './lib/parse-history-anniversary-study.mjs';
import { PUBLISHED_BLOG_SLUG_BY_DATE_TITLE } from './data/history-anniversary-2027-published-blogs.mjs';
import { titleEnForAnniversary } from './data/history-anniversary-2027-title-en.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const EDITORIAL_PATH = join(__dirname, '../src/data/logbookEditorialPublished.json');
const STUDY_PATH = join(__dirname, 'data/2027-history-anniversary-study.txt');
const OUT_PATH = join(__dirname, '../src/pages/Calendar/data/historyAnniversaries2027.json');

function parseOverviewFromStudyTable(text) {
  return parseStudyOverviewRows(text);
}

function main() {
  const studyText = readFileSync(STUDY_PATH, 'utf8');
  const overview = parseOverviewFromStudyTable(studyText);
  if (overview.length !== 52) {
    throw new Error(`expected 52 overview rows, got ${overview.length}`);
  }

  const editorialSlugs = new Set(
    JSON.parse(readFileSync(EDITORIAL_PATH, 'utf8')).map((row) => row.slug),
  );

  const items = parseStudyBodies(STUDY_PATH, overview).map((row) => {
    const key = `${row.date}|${row.title}`;
    const candidateBlog = PUBLISHED_BLOG_SLUG_BY_DATE_TITLE.get(key) || null;
    const blogSlug =
      candidateBlog && editorialSlugs.has(candidateBlog) ? candidateBlog : null;
    const id = `ann-${String(row.num).padStart(2, '0')}`;
    return {
      id,
      num: row.num,
      date: row.date,
      title: row.title,
      titleEn: titleEnForAnniversary(row.date, row.title),
      country: row.country,
      city: row.city,
      placeSlug: row.slug,
      note: row.note || '',
      historicalBackground: row.historicalBackground,
      todaysMeaning: row.todaysMeaning,
      koreaReflection: row.koreaReflection || '',
      blogSlug,
    };
  });

  const payload = {
    meta: {
      version: 1,
      generatedAt: new Date().toISOString(),
      count: items.length,
      sourceStudy: 'scripts/data/2027-history-anniversary-study.txt',
    },
    items,
  };

  writeFileSync(OUT_PATH, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  console.log(`Wrote ${items.length} anniversaries to ${OUT_PATH}`);
}

main();