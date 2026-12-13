import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveLogbookReviewPersonaTagline } from '../../src/logbookOfficialReviews/logbookReviewPersonaTagline.js';

test('resolveLogbookReviewPersonaTagline prefers row fields', () => {
  assert.equal(
    resolveLogbookReviewPersonaTagline(
      { persona_label: '느린산책', persona_subtitle: '  커스텀 한 줄  ' },
      'ko',
    ),
    '커스텀 한 줄',
  );
  assert.equal(
    resolveLogbookReviewPersonaTagline(
      { persona_label: '야경렌즈', persona_intro: 'Intro line' },
      'en',
    ),
    'Intro line',
  );
});

test('resolveLogbookReviewPersonaTagline falls back to SSOT map', () => {
  assert.match(
    resolveLogbookReviewPersonaTagline({ persona_label: 'GATEO 리뷰어 · 미식갑니다' }, 'ko'),
    /맛집/,
  );
  assert.match(
    resolveLogbookReviewPersonaTagline({ persona_label: '야경렌즈' }, 'en'),
    /Night views/i,
  );
  assert.equal(resolveLogbookReviewPersonaTagline({ persona_label: '이틀컷' }, 'ko'), '');
  assert.equal(resolveLogbookReviewPersonaTagline(null, 'ko'), '');
});