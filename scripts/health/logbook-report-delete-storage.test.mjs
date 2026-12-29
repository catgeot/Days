import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  groupOwnedLogbookStorageRemovals,
  removeOwnedLogbookStorage,
} from '../../src/pages/DailyReport/utils/logbookReportStorageCleanup.js';
import { makePrivateLogbookRef } from '../../src/pages/DailyReport/utils/logbookPrivateImages.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const OWNER = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
const OTHER = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
const PUBLIC_URL_NO_OWNER = 'https://abc.supabase.co/storage/v1/object/public/images/logbook/1700000000_x.jpg';
const PUBLIC_URL_OWN = `https://abc.supabase.co/storage/v1/object/public/images/logbook/${OWNER}/1700000000_x.jpg`;
const PUBLIC_URL_OTHER = `https://abc.supabase.co/storage/v1/object/public/images/logbook/${OTHER}/1700000000_x.jpg`;
const EXTERNAL = 'https://example.com/photo.jpg';

test('groupOwnedLogbookStorageRemovals keeps only own private paths and app logbook/ urls', () => {
  const ownPrivate = makePrivateLogbookRef(`${OWNER}/a.jpg`);
  const otherPrivate = makePrivateLogbookRef(`${OTHER}/b.jpg`);
  const groups = groupOwnedLogbookStorageRemovals({
    userId: OWNER,
    images: [ownPrivate, otherPrivate, PUBLIC_URL_NO_OWNER, PUBLIC_URL_OWN, PUBLIC_URL_OTHER, EXTERNAL],
    content: `inline ${makePrivateLogbookRef(`${OWNER}/c.jpg`)} ${otherPrivate} ${PUBLIC_URL_NO_OWNER} ${PUBLIC_URL_OWN} ${EXTERNAL}`,
  });

  assert.equal(groups.length, 2);
  const privateGroup = groups.find((g) => g.bucket === 'logbook-private');
  const publicGroup = groups.find((g) => g.bucket === 'images');
  assert.deepEqual(
    [...privateGroup.paths].sort(),
    [`${OWNER}/a.jpg`, `${OWNER}/c.jpg`].sort(),
  );
  assert.deepEqual(publicGroup.paths, [`logbook/${OWNER}/1700000000_x.jpg`]);
});

test('groupOwnedLogbookStorageRemovals skips images bucket logbook/ paths without owner user id segment', () => {
  const groups = groupOwnedLogbookStorageRemovals({
    userId: OWNER,
    images: [PUBLIC_URL_NO_OWNER],
    content: '',
  });
  assert.equal(groups.length, 0);
});

test('groupOwnedLogbookStorageRemovals ignores empty user id', () => {
  assert.deepEqual(
    groupOwnedLogbookStorageRemovals({
      userId: '',
      images: [makePrivateLogbookRef(`${OWNER}/a.jpg`)],
      content: '',
    }),
    [],
  );
});

test('removeOwnedLogbookStorage continues when storage remove fails', async () => {
  const calls = [];
  const client = {
    storage: {
      from(bucket) {
        return {
          async remove(paths) {
            calls.push({ bucket, paths });
            return { error: { message: 'rls denied' } };
          },
        };
      },
    },
    from() {
      return {
        delete() {
          return Promise.resolve({ error: null });
        },
      };
    },
  };

  let reportDeleted = false;
  const { error } = await client.from('reports').delete();
  reportDeleted = !error;
  await removeOwnedLogbookStorage(client, {
    userId: OWNER,
    images: [makePrivateLogbookRef(`${OWNER}/d.jpg`)],
    content: '',
  });

  assert.equal(reportDeleted, true);
  assert.equal(calls.length, 1);
});

test('Detail deletes report row before fire-and-forget storage cleanup', () => {
  const detail = readFileSync(join(ROOT, 'src/pages/DailyReport/Detail.jsx'), 'utf8');
  const handleDelete = detail.slice(detail.indexOf('const handleDelete'));
  const deleteIdx = handleDelete.indexOf(".from('reports').delete()");
  const cleanupIdx = handleDelete.indexOf('void removeOwnedLogbookStorage');
  assert.ok(deleteIdx > 0 && cleanupIdx > deleteIdx, 'reports DELETE must precede storage cleanup');
  assert.match(detail, /void removeOwnedLogbookStorage/);
  assert.match(detail, /imagesForCleanup/);
  assert.match(detail, /contentForCleanup/);
});

test('Detail owner view shows body once — no content-derived dek under title', () => {
  const detail = readFileSync(join(ROOT, 'src/pages/DailyReport/Detail.jsx'), 'utf8');
  assert.match(detail, /includeContentLeadDek=\{false\}/);
  const publicViewer = readFileSync(join(ROOT, 'src/pages/DailyReport/PublicViewer.jsx'), 'utf8');
  assert.equal(publicViewer.includes('includeContentLeadDek={false}'), false);
});