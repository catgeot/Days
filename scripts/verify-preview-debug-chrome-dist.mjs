#!/usr/bin/env node
/**
 * Production deploy build (CI `npm run build`) must not ship Preview-only debug UI strings.
 * Vercel Preview (`VERCEL_ENV=preview`)는 작업 로그 패널을 포함하므로 검증 생략.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { isGateoVercelPreviewBuild } from './lib/gateo-vercel-build-env.mjs';
import { needleHitContexts } from './lib/preview-debug-chrome-dist-diag.mjs';

// Do not forbid the bare phrase «작업 로그».
// #1007 added it and production index-*.js failed: placeIntroLocked imported the full
// synced logbookEditorialPublished.json (only place_slug is needed) so article bodies
// landed in the entry chunk. A sentence such as «현장 작업 로그를 남겼다» matches that
// needle and does not match «작업 로그 닫기». The chip attribute is debug-only and survives minify.
const FORBIDDEN = ['모바일 위젯 로그', 'data-cloud-preview-work-log', '작업 로그 닫기', 'cloud-preview-work-log-panel'];

if (isGateoVercelPreviewBuild()) {
  console.log('OK  preview debug chrome check skipped (Vercel Preview build)');
  process.exit(0);
}

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const assetsDir = join(root, 'dist/assets');

if (!existsSync(assetsDir)) {
  console.error('FAIL  dist/assets missing — run vite build first');
  process.exit(1);
}

const hits = [];
const fileContents = new Map();
for (const name of readdirSync(assetsDir)) {
  if (!name.endsWith('.js')) continue;
  const filePath = join(assetsDir, name);
  const content = readFileSync(filePath, 'utf8');
  fileContents.set(name, content);
  for (const needle of FORBIDDEN) {
    if (content.includes(needle)) {
      hits.push({ file: name, needle });
    }
  }
}

if (hits.length > 0) {
  console.error('FAIL  Preview debug chrome strings in production dist/assets:');
  for (const { file, needle } of hits) {
    console.error(`  ${file}: "${needle}"`);
    const content = fileContents.get(file);
    const size = statSync(join(assetsDir, file)).size;
    const contexts = needleHitContexts(content, needle);
    for (const { offset, context } of contexts) {
      console.error(`    size=${size} bytes  offset=${offset}  context="${context}"`);
    }
  }
  process.exit(1);
}

console.log(
  `OK  preview debug chrome absent from dist/assets (${FORBIDDEN.length} forbidden needles)`,
);