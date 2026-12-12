import assert from 'node:assert/strict';
import { test } from 'node:test';
import { smokeSiteOrigin } from './smoke-site-origin.mjs';

test('SMOKE_SITE_URL query string does not break sitemap paths', () => {
  assert.equal(smokeSiteOrigin('https://www.gateo.kr/?qa=1'), 'https://www.gateo.kr');
  assert.equal(smokeSiteOrigin('https://www.gateo.kr/'), 'https://www.gateo.kr');
});