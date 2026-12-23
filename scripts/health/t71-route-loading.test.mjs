import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

test('App route Suspense uses an accessible loading fallback', () => {
  const app = readFileSync(join(root, 'src/App.jsx'), 'utf8');
  const loading = readFileSync(join(root, 'src/shared/components/AppRouteLoading.jsx'), 'utf8');
  assert.equal(app.includes('fallback={null}'), false);
  assert.match(app, /AppRouteLoading/);
  assert.match(app, /path="place\/:slug"/);
  assert.match(loading, /data-testid="app-route-loading"/);
  assert.match(loading, /aria-busy="true"/);
  assert.match(loading, /layout\.routeLoading/);
});

test('home globe adapter Suspense fallback stays untouched', () => {
  const adapter = readFileSync(join(root, 'src/pages/Home/components/HomeGlobeAdapter.jsx'), 'utf8');
  assert.match(adapter, /Suspense fallback=\{null\}/);
});
