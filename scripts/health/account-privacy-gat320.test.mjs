import assert from 'node:assert/strict';
import test from 'node:test';
import {
  maskEmailAddress,
  passwordResetWaitSeconds,
  validateNewPassword,
} from '../../src/shared/Auth/passwordChange.js';
import {
  isPrivateLogbookRef,
  makePrivateLogbookRef,
  privateLogbookObjectPath,
} from '../../src/pages/DailyReport/utils/logbookPrivateImages.js';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter } from 'react-router-dom';
import { reportAuthorLabel } from '../../src/pages/DailyReport/utils/reportAuthor.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const AUTHOR_UUID = '79b2c0d8-1111-4222-8333-abcdef012345';
const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
const AUTHOR_DOM_ATTR_RE = /\b(?:title|aria-label|alt|data-[A-Za-z0-9_-]+)\s*=\s*(?:\{[^}]*\}|"[^"]*"|'[^']*')/g;
const AUTHOR_ID_TOKEN_RE = /user_id|userId|author_id|authorId|\buuid\b|\bUUID\b/;

test('maskEmailAddress hides most of the local part', () => {
  assert.equal(maskEmailAddress('hello@example.com'), 'he○○@e…');
  assert.equal(maskEmailAddress(''), '○○@…');
});

test('validateNewPassword rejects blanks, short values, and mismatch', () => {
  assert.equal(validateNewPassword('        ', '        ').code, 'blank');
  assert.equal(validateNewPassword('short', 'short').code, 'short');
  assert.equal(validateNewPassword('longenough', 'different1').code, 'mismatch');
  assert.equal(validateNewPassword('longenough', 'longenough').ok, true);
});

test('passwordResetWaitSeconds reads supabase wait text', () => {
  assert.equal(passwordResetWaitSeconds({ message: 'For security purposes, you can only request this after 12 seconds.' }), 12);
  assert.equal(passwordResetWaitSeconds({ message: 'email rate limit exceeded' }), 60);
});

test('private logbook refs round-trip', () => {
  const ref = makePrivateLogbookRef('user-1/photo.jpg');
  assert.equal(isPrivateLogbookRef(ref), true);
  assert.equal(privateLogbookObjectPath(ref), 'user-1/photo.jpg');
  assert.equal(isPrivateLogbookRef('https://example.com/a.jpg'), false);
});

test('privacy migration and auth config stay in the repo', () => {
  const migration = readFileSync(fileURLToPath(new URL('../../supabase/migrations/20261229120000_account_privacy_gat320.sql', import.meta.url)), 'utf8');
  const config = readFileSync(fileURLToPath(new URL('../../supabase/config.toml', import.meta.url)), 'utf8');
  assert.match(migration, /profile_author_cards/);
  assert.match(migration, /여행자/);
  assert.match(migration, /logbook-private/);
  assert.match(migration, /profiles_select_own_public_or_ops/);
  assert.match(migration, /SET search_path = ''/);
  assert.match(migration, /handle_new_user[\s\S]*VALUES \(NEW\.id, pen, '', 'active'\)/);
  assert.match(config, /secure_password_change = true/);
  assert.match(config, /require_current_password = true/);
  assert.match(config, /minimum_password_length = 8/);
  assert.match(config, /\[auth\.email\.notification\.password_changed\]/);
});

test('profile_author_cards write privileges stay revoked for anon and authenticated', () => {
  const revokeMigration = readFileSync(
    fileURLToPath(new URL('../../supabase/migrations/20270102071000_revoke_profile_author_cards_writes.sql', import.meta.url)),
    'utf8',
  );
  const viewMigration = readFileSync(
    fileURLToPath(new URL('../../supabase/migrations/20261229120000_account_privacy_gat320.sql', import.meta.url)),
    'utf8',
  );
  assert.match(
    revokeMigration,
    /REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN ON public\.profile_author_cards FROM anon, authenticated;/,
  );
  assert.match(viewMigration, /security_invoker = false/);
  assert.match(viewMigration, /GRANT SELECT ON public\.profile_author_cards TO anon, authenticated, service_role;/);
  assert.equal(/security_invoker\s*=\s*true/.test(revokeMigration), false);
});

test('public.users view privileges stay revoked for anon and authenticated', () => {
  const revokeMigration = readFileSync(
    fileURLToPath(new URL('../../supabase/migrations/20270102082300_revoke_public_users_view.sql', import.meta.url)),
    'utf8',
  );
  assert.match(revokeMigration, /to_regclass\('public\.users'\)/);
  assert.match(revokeMigration, /REVOKE ALL ON public\.users FROM anon, authenticated/);
});

test('reportAuthorLabel never shows a user id fragment', () => {
  const userId = '79b2c0d8-1111-4222-8333-abcdef012345';
  assert.equal(reportAuthorLabel(userId, ''), '여행자');
  assert.equal(reportAuthorLabel(userId, '   '), '여행자');
  assert.equal(reportAuthorLabel(userId, null), '여행자');
  assert.equal(reportAuthorLabel(userId, '비공개필명A'), '비공개필명A');
  assert.equal(reportAuthorLabel(userId, '').includes(userId.slice(0, 8)), false);
  const source = readFileSync(fileURLToPath(new URL('../../src/pages/DailyReport/utils/reportAuthor.js', import.meta.url)), 'utf8');
  assert.equal(source.includes('userId.slice(0, 8)'), false);
});

test('visit stories select user_id and place review embeds hint the profiles FK', () => {
  const visitStories = readFileSync(fileURLToPath(new URL('../../src/components/PlaceCard/hooks/useVisitStories.js', import.meta.url)), 'utf8');
  const placeReviews = readFileSync(fileURLToPath(new URL('../../src/hooks/usePlaceReviews.js', import.meta.url)), 'utf8');
  assert.match(visitStories, /user_id/);
  assert.match(visitStories, /user:profiles!user_id\(display_name\)/);
  assert.equal((placeReviews.match(/user:profiles!user_id/g) || []).length, 3);
  assert.equal(placeReviews.includes('user:profiles('), false);
  assert.equal(visitStories.includes('user:profiles('), false);
});

function walkSrcFiles(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    const stat = statSync(path);
    if (stat.isDirectory()) {
      walkSrcFiles(path, out);
      continue;
    }
    if (/\.(jsx?|tsx?)$/.test(name)) out.push(path);
  }
  return out;
}

function renderWithI18n(locale, node) {
  return import('../../src/i18n/config.js').then(({ ensureI18n }) => {
    const i18n = ensureI18n(locale);
    return renderToStaticMarkup(
      createElement(
        MemoryRouter,
        null,
        createElement(I18nextProvider, { i18n }, node),
      ),
    );
  });
}

test('public viewer author title uses the pen name, not the user id', () => {
  const source = readFileSync(join(ROOT, 'src/pages/DailyReport/PublicViewer.jsx'), 'utf8');
  assert.equal(source.includes('title={report.user_id'), false);
  assert.equal((source.match(/title=\{authorLabel\}/g) || []).length, 2);
});

test('visit stories and reviews fall back to traveler, not anonymous', () => {
  const stories = readFileSync(join(ROOT, 'src/components/PlaceCard/common/PlaceVisitStoryCards.jsx'), 'utf8');
  const reviews = readFileSync(join(ROOT, 'src/components/PlaceCard/tabs/ReviewsTab.jsx'), 'utf8');
  assert.equal(stories.includes("t('place.reviews.anonymous')"), false);
  assert.equal(reviews.includes("t('place.reviews.anonymous')"), false);
  assert.match(stories, /t\('logbook\.common\.traveler'\)/);
  assert.match(reviews, /t\('logbook\.common\.traveler'\)/);
});

test('src title aria-label alt and data attributes do not carry author ids', () => {
  const hits = [];
  for (const path of walkSrcFiles(join(ROOT, 'src'))) {
    const lines = readFileSync(path, 'utf8').split('\n');
    lines.forEach((line, index) => {
      const attrs = line.match(AUTHOR_DOM_ATTR_RE) || [];
      for (const attr of attrs) {
        if (AUTHOR_ID_TOKEN_RE.test(attr) || UUID_RE.test(attr)) {
          hits.push(`${path.slice(ROOT.length + 1)}:${index + 1}:${attr}`);
        }
      }
    });
  }
  assert.deepEqual(hits, []);
});

test('visit story cards hide author uuid and show traveler when pen is empty', async () => {
  const { PlaceVisitStoryCardScroller } = await import('../../src/components/PlaceCard/common/PlaceVisitStoryCards.jsx');
  const html = await renderWithI18n('ko', createElement(PlaceVisitStoryCardScroller, {
    location: { slug: 'seoul', name: '서울' },
    stories: [{
      kind: 'review',
      id: 'rev-empty-pen',
      title: 'A 후기',
      source: {
        id: 'rev-empty-pen',
        user_id: AUTHOR_UUID,
        content: 'A 후기',
        user: { id: AUTHOR_UUID, display_name: '' },
      },
    }],
  }));
  assert.match(html, /여행자/);
  assert.equal(html.includes('익명 사용자'), false);
  assert.equal(html.includes(AUTHOR_UUID), false);
  assert.equal(UUID_RE.test(html), false);
});

test('review item hides author uuid and show traveler when pen is empty', async () => {
  const { ReviewItem } = await import('../../src/components/PlaceCard/tabs/ReviewsTab.jsx');
  const html = await renderWithI18n('ko', createElement(ReviewItem, {
    review: {
      id: 'rev-empty-pen',
      content: 'A 후기',
      content_blocks: null,
      is_public: true,
      is_editorial: false,
      created_at: '2026-12-01T00:00:00.000Z',
      rating: 5,
      user_id: AUTHOR_UUID,
      user: { id: AUTHOR_UUID, display_name: '   ', avatar_url: null },
      likes_count: 0,
      views_count: 0,
      images: [],
    },
    user: null,
    onEdit() {},
    onDelete() {},
    onImageClick() {},
    onToggleLike() {},
    onRequireLogin() {},
  }));
  assert.match(html, /여행자/);
  assert.equal(html.includes('익명 사용자'), false);
  assert.equal(html.includes(AUTHOR_UUID), false);
  assert.equal(UUID_RE.test(html), false);
});
