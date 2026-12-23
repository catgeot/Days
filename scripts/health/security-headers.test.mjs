import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const vercel = JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8'));

function headersFor(source) {
  const blocks = vercel.headers.filter((entry) => entry.source === source);
  assert.ok(blocks.length > 0, `missing vercel.json headers source ${source}`);
  return Object.fromEntries(
    blocks.flatMap((block) => block.headers.map((header) => [header.key, header.value])),
  );
}

test('vercel.json keeps cursor/* deployments disabled', () => {
  assert.equal(vercel.git.deploymentEnabled['cursor/*'], false);
});

test('security headers apply to every path', () => {
  const headers = headersFor('/(.*)');
  assert.equal(headers['X-Frame-Options'], 'DENY');
  assert.equal(headers['X-Content-Type-Options'], 'nosniff');
  assert.equal(headers['Referrer-Policy'], 'strict-origin-when-cross-origin');
  assert.match(headers['Permissions-Policy'], /(?:^|,\s*)geolocation=\(self\)(?:,|$)/);
  assert.match(headers['Permissions-Policy'], /camera=\(\)/);
  assert.match(headers['Permissions-Policy'], /microphone=\(\)/);
  assert.equal(headers['Content-Security-Policy'], undefined);
  const csp = headers['Content-Security-Policy-Report-Only'];
  assert.match(csp, /frame-ancestors 'none'/);
  assert.match(csp, /worker-src 'self' blob:/);
  assert.match(csp, /https:\/\/\*\.supabase\.co/);
  assert.match(csp, /https:\/\/api\.mapbox\.com/);
  assert.match(csp, /https:\/\/www\.youtube\.com/);
  assert.match(csp, /https:\/\/reels\.findable\.kr/);
  assert.match(csp, /https:\/\/www\.googletagmanager\.com/);
  assert.doesNotMatch(csp, /report-uri|report-to/);
});

test('HTML CORS wildcard is overridden to the production origin', () => {
  assert.equal(headersFor('/')['Access-Control-Allow-Origin'], 'https://www.gateo.kr');
  assert.equal(headersFor('/index.html')['Access-Control-Allow-Origin'], 'https://www.gateo.kr');
  assert.equal(
    headersFor('/((?!assets/)(?!.*\\.).*)')['Access-Control-Allow-Origin'],
    'https://www.gateo.kr',
  );
  const assets = headersFor('/assets/(.*)');
  assert.equal(assets['Access-Control-Allow-Origin'], undefined);
});

test('auth session stays in localStorage without custom cookies', () => {
  const authSession = readFileSync(join(root, 'src/shared/api/authSession.js'), 'utf8');
  const supabase = readFileSync(join(root, 'src/shared/api/supabase.js'), 'utf8');
  assert.match(authSession, /persistSession:\s*true/);
  assert.match(authSession, /window\.localStorage/);
  assert.match(supabase, /gateoAuthOptions\(authStorage\)/);
  assert.doesNotMatch(authSession, /document\.cookie|HttpOnly|SameSite/);
});
