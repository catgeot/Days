import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { buildFestivalPanelListMetaSegments } from '../../src/pages/Korea/festivalPanelListMeta.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

test('festival hub hides region and period counts while the list is loading', () => {
  const index = readFileSync(join(root, 'src/pages/Korea/index.jsx'), 'utf8');
  assert.match(index, /countsPending=\{loading\}/);
  assert.match(index, /loading \? null : \(\s*<span\s*data-region-count=""/);
  assert.match(index, /: loading \? null : \(\s*<span\s*data-period-count=""/);
});

test('festival panel meta still omits count while loading', () => {
  const segments = buildFestivalPanelListMetaSegments({
    areaCode: 'all',
    cityName: 'all',
    count: 0,
    listLoading: true,
    t: (key, opts = {}) => (key === 'korea.common.countUnit' ? `${opts.count}건` : key),
    locale: 'ko',
  });
  const text = segments.map((s) => s.text).join(' · ');
  assert.equal(text.includes('0건'), false);
});
