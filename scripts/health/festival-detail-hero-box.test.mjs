import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  festivalDetailHeroBoxSize,
  festivalDetailHeroPaintedWidthShare,
} from '../../src/pages/Korea/lib/festivalDetailHeroBox.js';

test('festivalDetailHeroBoxSize — portrait caps height first', () => {
  const size = festivalDetailHeroBoxSize(443, 627, 1246, 448);
  assert.ok(size);
  assert.ok(size.widthPx > 260);
  assert.ok(size.widthPx < 400);
  assert.equal(size.heightPx, 448);
});

test('festivalDetailHeroBoxSize — wide landscape fills width when height-limited first', () => {
  const size = festivalDetailHeroBoxSize(1200, 630, 1246, 448);
  assert.ok(size);
  assert.ok(size.widthPx > 800);
  assert.equal(size.heightPx, 448);
});

test('festivalDetailHeroBoxSize — very wide short image caps by width', () => {
  const size = festivalDetailHeroBoxSize(2000, 400, 1246, 448);
  assert.ok(size);
  assert.equal(size.widthPx, 1246);
  assert.ok(size.heightPx < 300);
});

test('festivalDetailHeroPaintedWidthShare — tight frame matches full width', () => {
  const share = festivalDetailHeroPaintedWidthShare(
    { width: 320, height: 448 },
    { naturalWidth: 443, naturalHeight: 627 },
  );
  assert.ok(share > 0.95);
});

test('festivalDetailHeroPaintedWidthShare — full-width letterbox is low', () => {
  const share = festivalDetailHeroPaintedWidthShare(
    { width: 1246, height: 368 },
    { naturalWidth: 443, naturalHeight: 627 },
  );
  assert.ok(share < 0.35);
});