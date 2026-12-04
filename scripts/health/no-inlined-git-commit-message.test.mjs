import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  COMMIT_MESSAGE_ENV_NAME,
  findInlinedCommitMessageHits,
} from '../verify-no-inlined-git-commit-message-dist.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

test('build chain runs the commit-message dist check after existing verify scripts', () => {
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  const build = pkg.scripts.build;
  const markers = [
    'scripts/verify-sitemap-dist.mjs',
    'scripts/verify-rss-dist.mjs',
    'scripts/verify-globe-engine-build.mjs',
    'scripts/verify-preview-debug-chrome-dist.mjs',
    'scripts/verify-edge-middleware-bundle.mjs',
    'scripts/verify-no-inlined-git-commit-message-dist.mjs',
  ];
  let pos = -1;
  for (const marker of markers) {
    const index = build.indexOf(marker);
    assert.ok(index > pos, `build script missing or out of order: ${marker}`);
    pos = index;
  }
});

test('commit-message verify flags the env name and a non-trivial value only', () => {
  const poison = 'data-cloud-preview-work-log';
  const nameHit = findInlinedCommitMessageHits(
    [{ name: 'app.js', content: `prefix ${COMMIT_MESSAGE_ENV_NAME} suffix` }],
    {},
  );
  assert.deepEqual(nameHit, [{ file: 'app.js', kind: 'name' }]);

  const valueHit = findInlinedCommitMessageHits(
    [{ name: 'app.js', content: `bundle ${poison} end` }],
    { VITE_VERCEL_GIT_COMMIT_MESSAGE: poison },
  );
  assert.equal(valueHit.length, 1);
  assert.equal(valueHit[0].kind, 'value');
  assert.equal(valueHit[0].key, 'VITE_VERCEL_GIT_COMMIT_MESSAGE');
  assert.equal(valueHit[0].length, poison.length);
  assert.equal(JSON.stringify(valueHit).includes(poison), false);

  const trivial = findInlinedCommitMessageHits(
    [{ name: 'app.js', content: 'abcdefg' }],
    { VERCEL_GIT_COMMIT_MESSAGE: 'abcdefg' },
  );
  assert.deepEqual(trivial, []);

  const clean = findInlinedCommitMessageHits(
    [{ name: 'app.js', content: 'var x=1' }],
    { VITE_VERCEL_GIT_COMMIT_MESSAGE: poison },
  );
  assert.deepEqual(clean, []);
});

test('commit-message verify CLI fails on a dist probe and does not echo the value', () => {
  const poison = 'data-cloud-preview-work-log-probe';
  const assetsDir = join(root, 'dist/assets');
  mkdirSync(assetsDir, { recursive: true });
  const probeName = '__no-inlined-git-commit-message-probe__.js';
  const probePath = join(assetsDir, probeName);
  writeFileSync(probePath, `ok ${poison}`, 'utf8');
  try {
    const result = spawnSync(
      process.execPath,
      [join(root, 'scripts/verify-no-inlined-git-commit-message-dist.mjs')],
      {
        cwd: root,
        encoding: 'utf8',
        env: { ...process.env, VITE_VERCEL_GIT_COMMIT_MESSAGE: poison },
      },
    );
    assert.notEqual(result.status, 0);
    const combined = `${result.stdout}${result.stderr}`;
    assert.match(combined, /inlined VITE_VERCEL_GIT_COMMIT_MESSAGE value/);
    assert.match(combined, new RegExp(probeName.replace(/\./g, '\\.')));
    assert.doesNotMatch(combined, new RegExp(poison));
  } finally {
    unlinkSync(probePath);
  }
});

test('feature flags read Vite env by static name only', () => {
  const flags = readFileSync(join(root, 'src/shared/gateoFeatureFlags.js'), 'utf8');
  assert.doesNotMatch(flags, /import\.meta\.env\?\.\[/);
  assert.doesNotMatch(flags, /import\.meta\.env\[/);
  assert.doesNotMatch(flags, /Object\.keys\(\s*import\.meta\.env/);
  assert.doesNotMatch(flags, /hasOwnProperty\.call\(\s*import\.meta\.env/);

  const names = [...flags.matchAll(/:\s*'(VITE_GATEO_[A-Z0-9_]+)'/g)].map((match) => match[1]);
  assert.ok(names.length >= 11);
  for (const name of names) {
    assert.match(flags, new RegExp(`import\\.meta\\.env\\.${name}\\b`), name);
  }

  function walk(dir, out = []) {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path, out);
      else if (/\.(js|jsx)$/.test(name)) out.push(path);
    }
    return out;
  }
  const dynamic = [];
  for (const path of walk(join(root, 'src'))) {
    const lines = readFileSync(path, 'utf8').split('\n');
    lines.forEach((line, index) => {
      const code = line.replace(/\/\*.*\*\//g, '').replace(/\/\/.*$/, '');
      if (/import\.meta\.env\s*(\?\.)?\[/.test(code) || /import\.meta\.env\s*(\?\.)?\s*$/.test(code)) {
        dynamic.push(`${path}:${index + 1}`);
      }
    });
  }
  assert.deepEqual(dynamic, []);
});
