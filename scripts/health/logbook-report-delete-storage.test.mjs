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
const PUBLIC_URL = 'https://abc.supabase.co/storage/v1/object/public/images/logbook/1700000000_x.jpg';
const EXTERNAL = 'https://example.com/photo.jpg';

test('groupOwnedLogbookStorageRemovals keeps only own private paths and app logbook/ urls', () => {
  const ownPrivate = makePrivateLogbookRef(`${OWNER}/a.jpg`);
  const otherPrivate = makePrivateLogbookRef(`${OTHER}/b.jpg`);
  const groups = groupOwnedLogbookStorageRemovals({
    userId: OWNER,
    images: [ownPrivate, otherPrivate, PUBLIC_URL, EXTERNAL],
    content: `inline ${makePrivateLogbookRef(`${OWNER}/c.jpg`)} ${otherPrivate} ${PUBLIC_URL} ${EXTERNAL}`,
  });

  assert.equal(groups.length, 2);
  const privateGroup = groups.find((g) => g.bucket === 'logbook-private');
  const publicGroup = groups.find((g) => g.bucket === 'images');
  assert.deepEqual(
    [...privateGroup.paths].sort(),
    [`${OWNER}/a.jpg`, `${OWNER}/c.jpg`].sort(),
  );
  assert.deepEqual(publicGroup.paths, ['logbook/1700000000_x.jpg']);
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
  await removeOwnedLogbookStorage(client, {
    userId: OWNER,
    images: [makePrivateLogbookRef(`${OWNER}/d.jpg`)],
    content: '',
  });
  const { error } = await client.from('reports').delete();
  reportDeleted = !error;

  assert.equal(calls.length, 1);
  assert.equal(reportDeleted, true);
});

test('Detail owner view shows body once — no content-derived dek under title', () => {
  const detail = readFileSync(join(ROOT, 'src/pages/DailyReport/Detail.jsx'), 'utf8');
  assert.match(detail, /includeContentLeadDek=\{false\}/);
  const publicViewer = readFileSync(join(ROOT, 'src/pages/DailyReport/PublicViewer.jsx'), 'utf8');
  assert.equal(publicViewer.includes('includeContentLeadDek={false}'), false);
});