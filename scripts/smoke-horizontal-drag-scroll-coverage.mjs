#!/usr/bin/env node
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(fileURLToPath(import.meta.url), '..', '..');
const src = join(root, 'src');

const IGNORE_FILES = new Set([
  'src/pages/WorldEvents/eventStripCardLayout.js',
]);

const IGNORE_LINE_PATTERNS = [
  /tableWrap:\s*'/,
  /overflow-x-hidden/,
  /md:overflow-visible/,
  /xl:overflow-x-visible/,
  /max-\[389px\]:overflow-x-visible/,
];

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    const st = statSync(path);
    if (st.isDirectory()) walk(path, out);
    else if (/\.(jsx|js|tsx|ts)$/.test(name)) out.push(path);
  }
  return out;
}

const offenders = [];
for (const file of walk(src)) {
  const rel = relative(root, file).replaceAll('\\', '/');
  if (IGNORE_FILES.has(rel)) continue;
  const text = readFileSync(file, 'utf8');
  if (!text.includes('overflow-x-auto')) continue;
  const usesHook =
    text.includes('HorizontalDragScrollRow') ||
    text.includes('useHorizontalPointerDragScroll') ||
    text.includes('FestivalHeroThumbsScroller');
  const lines = text.split('\n');
  lines.forEach((line, i) => {
    if (!line.includes('overflow-x-auto')) return;
    if (IGNORE_LINE_PATTERNS.some((re) => re.test(line))) return;
    if (usesHook) return;
    offenders.push(`${rel}:${i + 1}: ${line.trim()}`);
  });
}

assert.equal(
  offenders.length,
  0,
  `horizontal drag scroll missing:\n${offenders.join('\n')}`,
);

const hook = readFileSync(join(src, 'hooks/useHorizontalPointerDragScroll.js'), 'utf8');
assert.match(hook, /pointerType !== 'mouse'/);
assert.match(hook, /scrollSnapType = 'none'/);

console.log('smoke:horizontal-drag-scroll-coverage PASS');