#!/usr/bin/env node
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

import ko from '../../src/i18n/locales/ko.json' with { type: 'json' };
import en from '../../src/i18n/locales/en.json' with { type: 'json' };

const root = join(import.meta.dirname, '../..');

test('editorial missing post — page title i18n (ko/en)', () => {
  assert.equal(ko.logbook.public.notFoundPageTitle, '글을 찾을 수 없어요');
  assert.equal(en.logbook.public.notFoundPageTitle, 'Post not found');
});

test('PublicViewer sets SEO title on editorial not-found', () => {
  const src = readFileSync(join(root, 'src/pages/DailyReport/PublicViewer.jsx'), 'utf8');
  assert.match(src, /logbook\.public\.notFoundPageTitle/);
  assert.match(src, /editorialSlug/);
  assert.ok(src.includes('robotsNoIndex'));
});