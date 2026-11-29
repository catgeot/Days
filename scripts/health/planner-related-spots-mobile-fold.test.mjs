import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

test('RelatedTravelSpots collapses multi-gateway region card below md', () => {
  const related = readFileSync(
    join(root, 'src/components/PlaceCard/RelatedTravelSpots.jsx'),
    'utf8',
  );
  const ko = readFileSync(join(root, 'src/i18n/locales/ko.json'), 'utf8');
  const en = readFileSync(join(root, 'src/i18n/locales/en.json'), 'utf8');

  assert.match(related, /data-testid="related-spots-mobile-toggle"/);
  assert.match(related, /aria-expanded/);
  assert.match(related, /max-width: 767px/);
  assert.match(related, /min-h-\[44px\]/);
  assert.match(related, /related-spots-region/);

  for (const blob of [ko, en]) {
    assert.match(blob, /relatedSpotsMobileSummary/);
    assert.match(blob, /relatedSpotsExpandAria/);
    assert.match(blob, /relatedSpotsCollapseAria/);
  }
});