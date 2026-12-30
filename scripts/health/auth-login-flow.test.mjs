import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { mapAuthErrorMessage } from '../../src/shared/Auth/authErrorMessage.js';
import {
  validateAuthCredentials,
  validateAuthEmail,
  validateAuthPassword,
} from '../../src/shared/Auth/authFormValidation.js';
import {
  isAuthRoutePath,
  isLoginGatePath,
  resolveAuthCloseAction,
} from '../../src/shared/Auth/authCloseNavigation.js';
import { sanitizeAuthPostLoginPath } from '../../src/shared/Auth/authPostLoginPath.js';
import { buildAuthLoginPath, readAuthReturnPath } from '../../src/shared/Auth/authReturnPath.js';

const ORIGIN = 'https://www.gateo.kr';

test('mapAuthErrorMessage always returns Korean copy for known English auth errors', () => {
  const ko = {
    'authPage.errors.invalidCredentials': '이메일 또는 비밀번호가 올바르지 않아요',
    'authPage.errors.emailRateLimit': '메일 발송이 잠시 제한되었어요. 잠시 뒤 다시 시도해 주세요.',
    'authPage.errors.rateLimit': '요청이 너무 많아요. 잠시 뒤 다시 시도해 주세요.',
    'authPage.errors.generic': '요청을 처리하지 못했어요. 잠시 뒤 다시 시도해 주세요.',
  };
  const translate = (key) => ko[key] || key;

  assert.equal(
    mapAuthErrorMessage({ message: 'Invalid login credentials' }, translate),
    '이메일 또는 비밀번호가 올바르지 않아요',
  );
  assert.equal(
    mapAuthErrorMessage({ code: 'invalid_credentials', message: 'Invalid login credentials' }, translate),
    '이메일 또는 비밀번호가 올바르지 않아요',
  );
  assert.equal(
    mapAuthErrorMessage({ message: 'email rate limit exceeded', status: 429 }, translate),
    '메일 발송이 잠시 제한되었어요. 잠시 뒤 다시 시도해 주세요.',
  );
  assert.equal(
    mapAuthErrorMessage({ code: 'over_email_send_rate_limit' }, translate),
    '메일 발송이 잠시 제한되었어요. 잠시 뒤 다시 시도해 주세요.',
  );
  assert.equal(
    mapAuthErrorMessage({ code: 'over_request_rate_limit', status: 429 }, translate),
    '요청이 너무 많아요. 잠시 뒤 다시 시도해 주세요.',
  );
  const unknown = mapAuthErrorMessage({ message: 'Unexpected upstream auth fault' }, translate);
  assert.equal(unknown, '요청을 처리하지 못했어요. 잠시 뒤 다시 시도해 주세요.');
  assert.doesNotMatch(unknown, /Unexpected upstream auth fault/);
});

test('sanitizeAuthPostLoginPath rejects open redirects used as login return paths', () => {
  assert.equal(sanitizeAuthPostLoginPath('/blog/write', '/', ORIGIN), '/blog/write');
  assert.equal(sanitizeAuthPostLoginPath('https://evil.example/steal', '/', ORIGIN), '/');
  assert.equal(sanitizeAuthPostLoginPath('//evil.example/path', '/', ORIGIN), '/');
  assert.equal(sanitizeAuthPostLoginPath('http://evil.example', '/', ORIGIN), '/');
});

test('readAuthReturnPath prefers state then query and sanitizes', () => {
  assert.equal(
    readAuthReturnPath({ state: { from: '/blog/write' }, search: '?from=/place/rome' }, '/'),
    '/blog/write',
  );
  assert.equal(
    readAuthReturnPath({ state: {}, search: '?from=%2Fblog%2Fwrite' }, '/'),
    '/blog/write',
  );
  assert.equal(
    readAuthReturnPath({ search: '?from=https://evil.example' }, '/'),
    '/',
  );
  assert.equal(
    readAuthReturnPath({ search: '?from=//evil.example' }, '/'),
    '/',
  );
  assert.equal(buildAuthLoginPath('/blog/write'), '/auth/login?from=%2Fblog%2Fwrite');
});

test('resolveAuthCloseAction sends gate close to logbook and auth/gate previous to home', () => {
  assert.deepEqual(
    resolveAuthCloseAction({ closeTo: '/blog', previousPath: '/blog/write', historyIdx: 2 }),
    { type: 'path', path: '/blog' },
  );
  assert.deepEqual(
    resolveAuthCloseAction({ previousPath: '/blog', historyIdx: 1 }),
    { type: 'back' },
  );
  assert.deepEqual(
    resolveAuthCloseAction({ previousPath: '/auth/login', historyIdx: 2 }),
    { type: 'path', path: '/' },
  );
  assert.deepEqual(
    resolveAuthCloseAction({ previousPath: '/blog/write', historyIdx: 2 }),
    { type: 'path', path: '/' },
  );
  assert.deepEqual(
    resolveAuthCloseAction({ historyIdx: 0 }),
    { type: 'path', path: '/' },
  );
  assert.equal(isAuthRoutePath('/auth/signup'), true);
  assert.equal(isLoginGatePath('/blog/write?date=2026-12-30'), true);
});

test('validateAuthCredentials flags empty, bad email, and short signup password', () => {
  assert.equal(validateAuthEmail(''), 'required');
  assert.equal(validateAuthEmail('not-an-email'), 'invalid');
  assert.equal(validateAuthEmail('ok@example.com'), null);
  assert.equal(validateAuthPassword('', { minLength: 8 }), 'required');
  assert.equal(validateAuthPassword('short', { minLength: 8 }), 'short');
  assert.deepEqual(
    validateAuthCredentials({ email: '', password: '', requirePasswordMin: true }),
    { email: 'required', password: 'required' },
  );
});

test('write gate replaces history and login close does not bounce to from', () => {
  const writeSource = readFileSync(
    fileURLToPath(new URL('../../src/pages/DailyReport/Write.jsx', import.meta.url)),
    'utf8',
  );
  const loginSource = readFileSync(
    fileURLToPath(new URL('../../src/shared/Auth/Login.jsx', import.meta.url)),
    'utf8',
  );
  const signupSource = readFileSync(
    fileURLToPath(new URL('../../src/shared/Auth/SignUp.jsx', import.meta.url)),
    'utf8',
  );
  assert.match(writeSource, /replace:\s*true/);
  assert.match(writeSource, /closeTo:\s*resolveGateCloseTo\('\/blog'\)/);
  assert.match(writeSource, /buildAuthLoginPath\(returnTo\)/);
  assert.match(loginSource, /closeAuthScreen\(navigate/);
  assert.match(loginSource, /navigate\(from\)/);
  assert.doesNotMatch(loginSource, /onClick=\{\(\) => navigate\(from\)\}/);
  assert.match(signupSource, /closeAuthScreen\(navigate/);
  assert.match(loginSource, /noValidate/);
  assert.match(signupSource, /noValidate/);
});

test('auth pages use mapAuthErrorMessage instead of raw error.message alerts', () => {
  const files = [
    '../../src/shared/Auth/Login.jsx',
    '../../src/shared/Auth/SignUp.jsx',
    '../../src/shared/Auth/ForgotPassWord.jsx',
    '../../src/shared/Auth/UpdatePassword.jsx',
  ];
  for (const rel of files) {
    const source = readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');
    assert.match(source, /mapAuthErrorMessage/, rel);
    assert.doesNotMatch(source, /alert\(error\.message\)/, rel);
  }
});
