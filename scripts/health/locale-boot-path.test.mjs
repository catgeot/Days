import test from 'node:test';
import assert from 'node:assert/strict';

import { resolveLocaleBootPathname } from '../../src/i18n/localeBootPath.js';

test('known shell paths keep pathname', () => {
  assert.equal(resolveLocaleBootPathname('/'), '/');
  assert.equal(resolveLocaleBootPathname('/korea'), '/korea');
  assert.equal(resolveLocaleBootPathname('/explore/asia/paradise'), '/explore/asia/paradise');
  assert.equal(resolveLocaleBootPathname('/place/tokyo'), '/place/tokyo');
  assert.equal(resolveLocaleBootPathname('/blog'), '/blog');
  assert.equal(resolveLocaleBootPathname('/social'), '/social');
});

test('/reels legacy path normalizes to social', () => {
  assert.equal(resolveLocaleBootPathname('/reels'), '/social');
  assert.equal(resolveLocaleBootPathname('/reels/foo'), '/social');
});

test('/login legacy path normalizes to auth login', () => {
  assert.equal(resolveLocaleBootPathname('/login'), '/auth/login');
});

test('unknown paths normalize to home', () => {
  assert.equal(resolveLocaleBootPathname('/not-a-route'), '/');
});
