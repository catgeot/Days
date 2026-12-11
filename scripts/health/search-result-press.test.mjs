import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SEARCH_RESULT_TAP_THRESHOLD_PX } from '../../src/pages/Home/components/SearchDiscovery/SearchResultPressButton.jsx';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

test('search result tap threshold is 10px', () => {
  assert.equal(SEARCH_RESULT_TAP_THRESHOLD_PX, 10);
});

test('search result cards, MOONi row, and chips do not select on pointerdown', () => {
  const files = [
    'src/pages/Home/components/SearchDiscovery/SearchSuggestionList.jsx',
    'src/pages/Home/components/SearchDiscovery/HomonymChoiceChips.jsx',
    'src/pages/Home/components/SearchDiscoveryModal.jsx',
  ];
  for (const file of files) {
    const src = readFileSync(join(root, file), 'utf8');
    assert.match(src, /SearchResultPressButton/, file);
    assert.doesNotMatch(src, /onPointerDown=\{[^}]*onSelect/, file);
    assert.doesNotMatch(src, /onPointerDown=\{[^}]*activateSearchSuggestion/, file);
    assert.doesNotMatch(src, /onPointerDown=\{[^}]*commitSearchSuggestion/, file);
  }
  const list = readFileSync(
    join(root, 'src/pages/Home/components/SearchDiscovery/SearchSuggestionList.jsx'),
    'utf8',
  );
  assert.match(list, /data-search-mooni-row/);
  assert.match(list, /data-search-result-more/);
  const chips = readFileSync(
    join(root, 'src/pages/Home/components/SearchDiscovery/HomonymChoiceChips.jsx'),
    'utf8',
  );
  assert.match(chips, /data-homonym-choice-chip/);
  const modal = readFileSync(
    join(root, 'src/pages/Home/components/SearchDiscoveryModal.jsx'),
    'utf8',
  );
  assert.match(modal, /data-search-quick-chip="searches"/);
});
