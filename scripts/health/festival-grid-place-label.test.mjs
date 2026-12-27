import assert from 'node:assert/strict';
import test from 'node:test';

import {
  festivalItemThumbCandidateUrls,
  festivalThumbCandidatesPreferLarger,
  visitKoreaSamePhotoLargerUrl,
} from '../../src/pages/Korea/festivalListThumb.js';
import { festivalGridPlaceLabel } from '../../src/pages/Korea/festivalGridPlaceLabel.js';
import {
  FESTIVAL_HUB_GRID_CLASS,
  FESTIVAL_HUB_GRID_WIDE_COMPANION_CLASS,
  FESTIVAL_HUB_GRID_WIDE_SLOT_CLASS,
  FESTIVAL_HUB_PHOTO_WIDE_MIN_RATIO,
  distributeFestivalHubMasonryColumns,
  festivalHubPhotoLayout,
  festivalHubGridEagerThumbCount,
  partitionFestivalHubSegments,
  planFestivalHubGridRender,
} from '../../src/pages/Korea/festivalHubGridLayout.js';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
import {
  readFestivalHubLegacyListFromSession,
  writeFestivalHubLegacyListToSession,
} from '../../src/pages/Korea/festivalListViewSession.js';

test('festivalHubGridEagerThumbCount scales with column count', () => {
  assert.equal(festivalHubGridEagerThumbCount(2), 12);
  assert.equal(festivalHubGridEagerThumbCount(4), 24);
});

test('festival hub grid class — 2 col mobile, 3 md, 4 lg, items-start masonry wrapper', () => {
  assert.match(FESTIVAL_HUB_GRID_CLASS, /grid-cols-2/);
  assert.match(FESTIVAL_HUB_GRID_CLASS, /md:grid-cols-3/);
  assert.match(FESTIVAL_HUB_GRID_CLASS, /lg:grid-cols-4/);
  assert.match(FESTIVAL_HUB_GRID_CLASS, /min-\[1280px\]:grid-cols-5/);
  assert.match(FESTIVAL_HUB_GRID_CLASS, /items-start/);
  assert.doesNotMatch(FESTIVAL_HUB_GRID_CLASS, /columns-/);
});

test('festival hub wide landscape card — full width below lg, col-span-2 on lg grid', () => {
  assert.match(FESTIVAL_HUB_GRID_WIDE_SLOT_CLASS, /col-span-2/);
  assert.match(FESTIVAL_HUB_GRID_WIDE_SLOT_CLASS, /md:col-span-3/);
  assert.match(FESTIVAL_HUB_GRID_WIDE_SLOT_CLASS, /lg:col-span-2/);
  assert.match(FESTIVAL_HUB_GRID_WIDE_COMPANION_CLASS, /lg:grid/);
  assert.match(FESTIVAL_HUB_GRID_WIDE_COMPANION_CLASS, /lg:grid-cols-2/);
  assert.match(FESTIVAL_HUB_GRID_WIDE_COMPANION_CLASS, /min-\[1280px\]:col-span-3/);
  assert.match(FESTIVAL_HUB_GRID_WIDE_COMPANION_CLASS, /min-\[1280px\]:grid-cols-3/);
  const hub = readFileSync(join(root, 'src/pages/Korea/index.jsx'), 'utf8');
  assert.match(hub, /data-festival-grid-wide-slot/);
  assert.match(hub, /data-festival-grid-wide-row/);
  assert.match(hub, /planFestivalHubGridRender/);
  assert.match(hub, /FESTIVAL_HUB_GRID_WIDE_SLOT_CLASS/);
  assert.doesNotMatch(hub, /seg\.type === 'wide'[\s\S]*className="w-full"/);
});

test('planFestivalHubGridRender pairs wide row companions at 4+ columns', () => {
  const segments = [
    { type: 'wide', entry: { item: { id: 'w' }, index: 0 } },
    {
      type: 'columns',
      entries: [
        { item: { id: 'a' }, index: 1 },
        { item: { id: 'b' }, index: 2 },
        { item: { id: 'c' }, index: 3 },
        { item: { id: 'd' }, index: 4 },
      ],
    },
  ];
  const mobile = planFestivalHubGridRender(segments, 2);
  assert.equal(mobile.length, 2);
  assert.equal(mobile[0].type, 'segment');
  assert.equal(mobile[0].seg.type, 'wide');
  const desktop = planFestivalHubGridRender(segments, 4);
  assert.equal(desktop.length, 2);
  assert.equal(desktop[0].type, 'wideRow');
  assert.equal(desktop[0].companions.length, 2);
  assert.equal(desktop[1].type, 'segment');
  assert.equal(desktop[1].seg.entries.length, 2);
  const fiveCol = planFestivalHubGridRender(segments, 5);
  assert.equal(fiveCol.length, 2);
  assert.equal(fiveCol[0].type, 'wideRow');
  assert.equal(fiveCol[0].companions.length, 3);
  assert.equal(fiveCol[1].type, 'segment');
  assert.equal(fiveCol[1].seg.entries.length, 1);
});

test('partitionFestivalHubSegments and distributeFestivalHubMasonryColumns avoid lone-card holes and column-span fragmentation', () => {
  const items = [
    { id: 'w0', wide: true },
    { id: 'p1', wide: false },
    { id: 'w2', wide: true },
    { id: 'p3', wide: false },
    { id: 'p4', wide: false },
    { id: 'w5', wide: true },
  ];
  const segs = partitionFestivalHubSegments(items, (item) => item.wide, 2);
  assert.deepEqual(
    segs.map((s) =>
      s.type === 'wide'
        ? { type: 'wide', id: s.entry.item.id }
        : { type: 'columns', ids: s.entries.map((e) => e.item.id) },
    ),
    [
      { type: 'wide', id: 'w0' },
      { type: 'columns', ids: ['p1', 'w2', 'p3', 'p4'] },
      { type: 'wide', id: 'w5' },
    ],
  );
  const cols = distributeFestivalHubMasonryColumns(segs[1].entries, 2);
  assert.deepEqual(
    cols.map((col) => col.map((e) => e.item.id)),
    [
      ['p1', 'p3'],
      ['w2', 'p4'],
    ],
  );
  const balanced = distributeFestivalHubMasonryColumns(
    segs[1].entries,
    2,
    (entry) => (entry.item.id === 'p1' ? 3 : 1),
  );
  assert.deepEqual(
    balanced.map((col) => col.map((e) => e.item.id)),
    [
      ['p1'],
      ['w2', 'p3', 'p4'],
    ],
  );
});

test('festival hub masonry — layout follows each photo natural aspect ratio in columns', () => {
  assert.deepEqual(festivalHubPhotoLayout(800, 1000), {
    aspectRatio: '0.8 / 1',
    wide: false,
    enlargedLandscape: false,
  });
  assert.deepEqual(festivalHubPhotoLayout(1000, 1000), {
    aspectRatio: '1 / 1',
    wide: false,
    enlargedLandscape: false,
  });
  assert.deepEqual(festivalHubPhotoLayout(1040, 800), {
    aspectRatio: `${FESTIVAL_HUB_PHOTO_WIDE_MIN_RATIO} / 1`,
    wide: true,
    enlargedLandscape: false,
  });
  assert.deepEqual(festivalHubPhotoLayout(1200, 800), {
    aspectRatio: '1.5 / 1',
    wide: true,
    enlargedLandscape: false,
  });
  assert.deepEqual(festivalHubPhotoLayout(1600, 900), {
    aspectRatio: `${1600 / 900} / 1`,
    wide: true,
    enlargedLandscape: false,
  });
  assert.deepEqual(festivalHubPhotoLayout(3000, 1000), {
    aspectRatio: '2 / 1',
    wide: true,
    enlargedLandscape: false,
  });
  assert.deepEqual(festivalHubPhotoLayout(400, 2000), {
    aspectRatio: '0.5 / 1',
    wide: false,
    enlargedLandscape: false,
  });
  assert.deepEqual(festivalHubPhotoLayout(940, 705, { inColumn: true, slotIndex: 0 }), {
    aspectRatio: `${940 / 705} / 1`,
    wide: true,
    enlargedLandscape: false,
  });
  assert.deepEqual(festivalHubPhotoLayout(940, 627, { inColumn: true, slotIndex: 1 }), {
    aspectRatio: `${940 / 627} / 1`,
    wide: true,
    enlargedLandscape: false,
  });
  assert.deepEqual(festivalHubPhotoLayout(0, 100), {
    aspectRatio: null,
    wide: false,
    enlargedLandscape: false,
  });
  assert.deepEqual(festivalHubPhotoLayout(undefined, undefined), {
    aspectRatio: null,
    wide: false,
    enlargedLandscape: false,
  });
});

test('festivalGridPlaceLabel — nationwide uses short sido + city', () => {
  const item = { addr1: '경상남도 진주시 중앙동' };
  assert.equal(festivalGridPlaceLabel(item, { areaCode: 'all', cityName: 'all' }), '경남 진주');
});

test('festivalGridPlaceLabel — sido filter shows city only', () => {
  const item = { addr1: '경상남도 진주시 중앙동' };
  assert.equal(festivalGridPlaceLabel(item, { areaCode: '36', cityName: 'all' }), '진주');
});

test('festivalGridPlaceLabel — EN nationwide short sido + city', () => {
  const item = { addr1: '대구광역시 수성구 범어동' };
  const label = festivalGridPlaceLabel(item, {
    areaCode: 'all',
    cityName: 'all',
    locale: 'en',
  });
  assert.match(label, /^Daegu /);
  assert.equal(/[가-힣]/u.test(label), false);
});

test('festivalGridPlaceLabel — EN sido filter city only', () => {
  const item = { addr1: '경상남도 진주시 중앙동' };
  assert.equal(
    festivalGridPlaceLabel(item, { areaCode: '36', cityName: 'all', locale: 'en' }),
    'Jinju',
  );
});

test('festivalItemThumbCandidateUrls upgrades http and dedupes', () => {
  const urls = festivalItemThumbCandidateUrls({
    firstimage: 'http://example.com/a.jpg',
    firstimage2: 'https://example.com/a.jpg',
    imageUrl: 'https://example.com/b.jpg',
  });
  assert.equal(urls.length, 2);
  assert.equal(urls[0], 'https://example.com/a.jpg');
  assert.equal(urls[1], 'https://example.com/b.jpg');
});

test('visitKorea larger url is the same photo _image1_1, not a different file', () => {
  const small = 'https://tong.visitkorea.or.kr/cms/resource/46/4071246_image2_1.jpg';
  assert.equal(
    visitKoreaSamePhotoLargerUrl(small),
    'https://tong.visitkorea.or.kr/cms/resource/46/4071246_image1_1.jpg',
  );
  assert.equal(visitKoreaSamePhotoLargerUrl('https://example.com/a_image2_1.jpg'), '');
  assert.equal(visitKoreaSamePhotoLargerUrl(small.replace('_image2_1', '_image1_1')), '');
  const list = festivalItemThumbCandidateUrls({ firstimage: small });
  assert.equal(list[0], small);
  const preferred = festivalThumbCandidatesPreferLarger(list);
  assert.equal(preferred[0], visitKoreaSamePhotoLargerUrl(small));
  assert.equal(preferred[1], small);
  assert.deepEqual(festivalThumbCandidatesPreferLarger(['https://example.com/a.jpg']), [
    'https://example.com/a.jpg',
  ]);
});

test('festival hub list view session — grid default, legacy round-trip', () => {
  const store = new Map();
  const prev = globalThis.sessionStorage;
  globalThis.sessionStorage = {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, String(v)),
  };
  try {
    writeFestivalHubLegacyListToSession(false);
    assert.equal(readFestivalHubLegacyListFromSession(), false);
    writeFestivalHubLegacyListToSession(true);
    assert.equal(readFestivalHubLegacyListFromSession(), true);
    writeFestivalHubLegacyListToSession(false);
  } finally {
    globalThis.sessionStorage = prev;
  }
});
