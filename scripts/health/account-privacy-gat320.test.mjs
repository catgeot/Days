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
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { reportAuthorLabel } from '../../src/pages/DailyReport/utils/reportAuthor.js';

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
