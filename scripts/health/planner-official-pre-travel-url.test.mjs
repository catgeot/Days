import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import {
  getOfficialVisaLinkItems,
  isOfficialGovernmentHostname,
  resolveSafeOfficialPreTravelHref,
} from '../../src/components/PlaceCard/tabs/planner/officialPreTravelUrl.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

test('resolveSafeOfficialPreTravelHref — https 공식 도메인 통과', () => {
  assert.equal(
    resolveSafeOfficialPreTravelHref('https://tdac.immigration.go.th/'),
    'https://tdac.immigration.go.th/',
  );
  assert.equal(
    resolveSafeOfficialPreTravelHref('https://kr.china-embassy.gov.cn/kor/lsfw/'),
    'https://kr.china-embassy.gov.cn/kor/lsfw/',
  );
  assert.equal(
    resolveSafeOfficialPreTravelHref('https://www.visaforchina.cn/'),
    'https://www.visaforchina.cn/',
  );
  assert.equal(
    resolveSafeOfficialPreTravelHref('https://lovebali.baliprov.go.id/'),
    'https://lovebali.baliprov.go.id/',
  );
  assert.equal(
    resolveSafeOfficialPreTravelHref('https://www.k-eta.go.kr/'),
    'https://www.k-eta.go.kr/',
  );
});

test('resolveSafeOfficialPreTravelHref — http·javascript·비공식 도메인 차단', () => {
  assert.equal(resolveSafeOfficialPreTravelHref('http://tdac.immigration.go.th/'), null);
  assert.equal(resolveSafeOfficialPreTravelHref('javascript:alert(1)'), null);
  assert.equal(resolveSafeOfficialPreTravelHref('https://www.welcomenepal.com/visa'), null);
  assert.equal(resolveSafeOfficialPreTravelHref('https://gov.evil.com/'), null);
  assert.equal(resolveSafeOfficialPreTravelHref('https://go.evil.com/'), null);
  assert.equal(resolveSafeOfficialPreTravelHref('https://www.go.com/'), null);
  assert.equal(resolveSafeOfficialPreTravelHref('not-a-url'), null);
  assert.equal(resolveSafeOfficialPreTravelHref(''), null);
});

test('PreTravelChecklist — 안전 URL 가드 import 사용', () => {
  const src = readFileSync(
    join(root, 'src/components/PlaceCard/tabs/planner/components/PreTravelChecklist.jsx'),
    'utf8',
  );
  assert.match(src, /resolveSafeOfficialPreTravelHref/);
  assert.doesNotMatch(src, /href=\{item\.url\}/);
});

test('isOfficialGovernmentHostname — gov·go·europa 패턴', () => {
  assert.equal(isOfficialGovernmentHostname('esta.cbp.dhs.gov'), true);
  assert.equal(isOfficialGovernmentHostname('www.gov.uk'), true);
  assert.equal(isOfficialGovernmentHostname('www.canada.ca'), false);
  assert.equal(isOfficialGovernmentHostname('travel-europe.europa.eu'), true);
  assert.equal(isOfficialGovernmentHostname('www.k-eta.go.kr'), true);
  assert.equal(isOfficialGovernmentHostname('gov.evil.com'), false);
  assert.equal(isOfficialGovernmentHostname('go.evil.com'), false);
  assert.equal(isOfficialGovernmentHostname('www.go.com'), false);
});

test('getOfficialVisaLinkItems — 중국·태국 도시 매칭 및 https 공식 URL', () => {
  const chinaCities = [
    ['하얼빈', '중국'],
    ['상하이', '중국'],
    ['베이징', '중국'],
  ];
  for (const [name, country] of chinaCities) {
    const items = getOfficialVisaLinkItems({ searchTarget: `${name} ${country}` });
    assert.ok(items.length >= 1, name);
    assert.ok(
      items.some((item) => item.url.startsWith('https://kr.china-embassy.gov.cn/')),
      `${name} embassy link`,
    );
    const visaPortal = items.find((item) => item.url.includes('visaforchina.cn'));
    if (visaPortal) {
      assert.equal(visaPortal.url, 'https://www.visaforchina.cn/');
    }
    for (const item of items) {
      assert.match(item.url, /^https:\/\//);
      assert.ok(
        isOfficialGovernmentHostname(new URL(item.url).hostname)
          || item.url.includes('visaforchina.cn'),
        item.url,
      );
    }
  }

  const thailandCities = [
    ['방콕', '태국'],
    ['카오락', '태국'],
    ['푸껫', '태국'],
  ];
  for (const [name, country] of thailandCities) {
    const items = getOfficialVisaLinkItems({ searchTarget: `${name} ${country}` });
    assert.ok(items.some((item) => item.url === 'https://tdac.immigration.go.th/'), name);
    assert.ok(items.some((item) => item.url === 'https://www.thaievisa.go.th/'), name);
    for (const item of items) {
      assert.match(item.url, /^https:\/\//);
      assert.equal(isOfficialGovernmentHostname(new URL(item.url).hostname), true, item.url);
    }
  }
});