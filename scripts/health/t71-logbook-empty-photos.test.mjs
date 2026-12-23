import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { logbookHeroImageUrl, logbookImageUrlList } from '../../src/utils/logbookImageSrc.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

test('logbook image helpers skip empty and null attachment slots', () => {
  assert.deepEqual(logbookImageUrlList(['', null, '  ']), []);
  assert.equal(logbookHeroImageUrl(['', null, 'https://example.com/ok.jpg']), 'https://example.com/ok.jpg');
  assert.deepEqual(
    logbookImageUrlList(['', 'https://example.com/a.jpg', null]),
    ['https://example.com/a.jpg'],
  );
});

test('mine and public logbook detail hide failed attachment frames', () => {
  const detail = readFileSync(join(root, 'src/pages/DailyReport/Detail.jsx'), 'utf8');
  const viewer = readFileSync(join(root, 'src/pages/DailyReport/PublicViewer.jsx'), 'utf8');
  const feed = readFileSync(join(root, 'src/pages/DailyReport/components/RecentList.jsx'), 'utf8');
  assert.match(detail, /logbookImageUrlList/);
  assert.match(detail, /failedGallerySrcs/);
  assert.match(detail, /LogbookResolvedImage/);
  assert.match(viewer, /failedGallerySrcs/);
  assert.match(feed, /LogbookFeedThumb/);
  assert.match(feed, /onError=\{\(\) => setFailed\(true\)\}/);
});
