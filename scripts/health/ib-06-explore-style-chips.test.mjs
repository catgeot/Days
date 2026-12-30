import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import ko from '../../src/i18n/locales/ko.json' with { type: 'json' };
import en from '../../src/i18n/locales/en.json' with { type: 'json' };

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

test('IB-06 — menu labels and explore style section placement', () => {
  assert.equal(ko.home.sitemapMenu.items.themePicks.label, '스타일별 여행지');
  assert.equal(en.home.sitemapMenu.items.themePicks.label, 'Trips by style');

  const modal = readFileSync(
    join(root, 'src/pages/Home/components/SearchDiscoveryModal.jsx'),
    'utf8',
  );
  assert.match(modal, /renderExploreStylePicksSection/);
  assert.match(modal, /id=\{GATEO_SITEMAP_ANCHOR\.EXPLORE_THEMES\}/);
  assert.match(modal, /data-testid="explore-style-picks-heading"/);
  assert.match(modal, /home\.sitemapMenu\.items\.themePicks\.label/);
  assert.doesNotMatch(modal, /\{\/\* 2단 분류 탭 영역 \*\/\}/);

  const styleIdx = modal.indexOf('renderExploreStylePicksSection()');
  const monthlyIdx = modal.indexOf('renderExploreMonthlyBlock()');
  assert.ok(styleIdx > 0 && monthlyIdx > 0);
  const curationBlock = modal.slice(modal.indexOf('if (isCurationMode && curationData)'));
  assert.ok(curationBlock.indexOf('renderExploreMonthlyBlock()') < curationBlock.indexOf('renderExploreStylePicksSection()'));
});