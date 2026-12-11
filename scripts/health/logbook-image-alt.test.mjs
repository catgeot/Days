import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import {
  resolveLogbookContentImageAlt,
  resolveLogbookPhotoAlt,
} from '../../src/utils/logbookImageAlt.js';
import { splitLogbookPhotoPlaceholders } from '../../src/pages/DailyReport/utils/logbookMarkdownSnippet.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

const SINGAPORE_BODY = [
  '유리 지붕 아래에 구름 낀 산이 서 있고, 그 가운데로 폭포가 쏟아져요.',
  '',
  '[사진 1]',
  '',
  '## 안개가 걷히지 않는 산이 유리 지붕 아래 서 있어요',
  '',
  '낮의 **슈퍼트리 그로브(Supertree Grove)**에서 슈퍼트리는 그늘을 드리우는 거대한 기둥처럼 보여요. 하지만 나무가 아니라 수직 정원이에요.',
  '',
  '[사진 2]',
  '',
  '같은 저녁에 만 건너 마리나 베이 샌즈 앞 이벤트 플라자로 가면, 눈앞이 물이에요. 이 수면이 **스펙트라(Spectra)**의 무대예요.',
  '',
  '[사진 3]',
].join('\n');

test('singapore travelogue alts use the photo description, not 첨부 N', () => {
  const images = [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/4/4d/Cloud_Forest.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ad/Supertree_Grove.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/8/81/Spectra.jpg',
  ];
  const alts = [0, 1, 2].map((index) =>
    resolveLogbookContentImageAlt(SINGAPORE_BODY, images, index, `첨부 ${index + 1}`),
  );
  assert.deepEqual(alts, [
    '유리 지붕 아래에 구름 낀 산이 서 있고, 그 가운데로 폭포가 쏟아져요.',
    '낮의 슈퍼트리 그로브(Supertree Grove)에서 슈퍼트리는 그늘을 드리우는 거대한 기둥처럼 보여요. 하지만 나무가 아니라 수직 정원이에요.',
    '같은 저녁에 만 건너 마리나 베이 샌즈 앞 이벤트 플라자로 가면, 눈앞이 물이에요. 이 수면이 스펙트라(Spectra)의 무대예요.',
  ]);
  for (const alt of alts) {
    assert.doesNotMatch(alt, /^첨부 /);
  }
});

test('travel tip blocks are not used as photo alt', () => {
  const content = [
    '산마루에 낮은 구름이 걸리는 밤이면, 도시 불빛이 안개 속에서 부드럽게 번져요.',
    '',
    '**여행 팁 · 전망**',
    '- 위치: 마리나 베이',
    '- 시간: 19:45',
    '',
    '[사진 1]',
  ].join('\n');
  const alt = resolveLogbookContentImageAlt(content, ['https://example.com/a.jpg'], 0, '첨부 1');
  assert.equal(alt, '산마루에 낮은 구름이 걸리는 밤이면, 도시 불빛이 안개 속에서 부드럽게 번져요.');
  assert.doesNotMatch(alt, /여행 팁|위치:/);
});

test('stored photo caption wins over the preceding paragraph', () => {
  const parts = splitLogbookPhotoPlaceholders('앞 문단이에요. 폭포가 보여요.\n\n[사진 1]');
  const alt = resolveLogbookPhotoAlt(parts, 1, {
    caption: '클라우드 포레스트 실내 폭포',
    alt_description: 'indoor waterfall',
  }, '첨부 1');
  assert.equal(alt, '클라우드 포레스트 실내 폭포');
});

test('string images with no description fall back to the attachment label', () => {
  const alt = resolveLogbookPhotoAlt(['본문 없음'], -1, 'https://example.com/a.jpg', '첨부 1');
  assert.equal(alt, '첨부 1');
});

test('logbook renderers use the photo alt helper', () => {
  const body = readFileSync(join(root, 'src/pages/DailyReport/components/LogbookBody.jsx'), 'utf8');
  const viewer = readFileSync(join(root, 'src/pages/DailyReport/PublicViewer.jsx'), 'utf8');
  const detail = readFileSync(join(root, 'src/pages/DailyReport/Detail.jsx'), 'utf8');
  assert.match(body, /resolveLogbookPhotoAlt\(/);
  assert.match(viewer, /resolveLogbookContentImageAlt\(/);
  assert.match(detail, /resolveLogbookContentImageAlt\(/);
  assert.doesNotMatch(body, /alt=\{t\('logbook\.common\.attachment'/);
});
