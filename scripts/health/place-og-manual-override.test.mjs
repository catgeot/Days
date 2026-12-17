import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { pickPoolImage } from '../generate-place-og-images.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const scriptPath = join(root, 'scripts/generate-place-og-images.mjs');

const NEW_YORK_OG =
  'https://images.unsplash.com/photo-1661564728515-52b7c51da9cd?auto=format&fit=crop&w=1200&h=630&q=80';

const POOL_CHECK_SLUGS = ['london', 'paris', 'kyoto', 'tokyo'];

function readGeneratedOverrides(file) {
  const text = readFileSync(file, 'utf8');
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  assert.ok(start >= 0 && end > start, 'generated overrides object missing');
  return JSON.parse(text.slice(start, end + 1));
}

test('생성 스크립트를 돌려도 new-york 값이 수동 값으로 유지된다', () => {
  const dir = mkdtempSync(join(tmpdir(), 'place-og-'));
  const outFile = join(dir, 'placeSeoOgImageOverrides.js');
  const result = spawnSync(process.execPath, [scriptPath], {
    cwd: root,
    env: { ...process.env, PLACE_OG_IMAGE_OVERRIDES_OUT: outFile },
    encoding: 'utf8',
  });
  assert.equal(result.status, 0, result.stderr || result.stdout);

  const overrides = readGeneratedOverrides(outFile);
  assert.equal(overrides['new-york'], NEW_YORK_OG);
  assert.notEqual(overrides['new-york'], pickPoolImage('new-york'));
  for (const slug of POOL_CHECK_SLUGS) {
    assert.equal(overrides[slug], pickPoolImage(slug), slug);
  }
});
