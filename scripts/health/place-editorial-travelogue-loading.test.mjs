import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

test('editorial travelogue card does not wait on visit-stories loading', () => {
  const hook = readFileSync(
    join(root, 'src/components/PlaceCard/hooks/usePlaceEditorialTravelogues.js'),
    'utf8',
  );
  assert.doesNotMatch(hook, /isLoading:\s*isLoading\s*\|\|\s*storiesLoading/);
  const card = readFileSync(
    join(root, 'src/components/PlaceCard/common/PlaceEditorialTravelogueCard.jsx'),
    'utf8',
  );
  assert.match(card, /data-place-travelogue-loading/);
  assert.match(card, /PlaceEditorialTravelogueCardSkeleton/);
});