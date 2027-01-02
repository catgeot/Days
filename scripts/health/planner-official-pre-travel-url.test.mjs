import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import {
  getOfficialVisaLinkItems,
  isOfficialGovernmentHostname,
  resolveOfficialVisaDestinationIso2,
  resolveSafeOfficialPreTravelHref,
  resolveSafePreTravelBookingHref,
} from '../../src/components/PlaceCard/tabs/planner/officialPreTravelUrl.js';
import { OFFICIAL_VISA_LINKS } from '../../src/components/PlaceCard/tabs/planner/constants.js';
import { getMultiLinks } from '../../src/components/PlaceCard/tabs/planner/utils.js';
import { stripSingleAsteriskEmphasis } from '../../src/utils/placeInfoMarkdown.js';
import { mapEssentialGuideToLocalInfoCard } from '../../src/data/placeVerifiedFacts/plannerLocalInfo.js';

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

test('resolveSafePreTravelBookingHref — 검수 예매·정부 허용·OTA·http 차단', () => {
  assert.equal(
    resolveSafePreTravelBookingHref('https://iguazuargentina.com/'),
    'https://iguazuargentina.com/',
  );
  assert.equal(resolveSafePreTravelBookingHref('https://kr.trip.com/foo'), null);
  assert.equal(resolveSafePreTravelBookingHref('https://www.getyourguide.com/'), null);
  assert.equal(resolveSafePreTravelBookingHref('http://iguazuargentina.com/'), null);
  assert.equal(resolveSafePreTravelBookingHref('https://random-booking-scam.example/'), null);
  assert.equal(
    resolveSafePreTravelBookingHref('https://tdac.immigration.go.th/'),
    'https://tdac.immigration.go.th/',
  );
  assert.equal(resolveSafeOfficialPreTravelHref('https://iguazuargentina.com/'), null);
});

test('PreTravelChecklist — 출발 전 예매 URL 가드 import 사용', () => {
  const src = readFileSync(
    join(root, 'src/components/PlaceCard/tabs/planner/components/PreTravelChecklist.jsx'),
    'utf8',
  );
  assert.match(src, /resolveSafePreTravelBookingHref/);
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

test('OFFICIAL_VISA_LINKS — 모든 항목에 iso2 목적지 코드 존재', () => {
  for (const item of OFFICIAL_VISA_LINKS) {
    assert.ok(Array.isArray(item.iso2) && item.iso2.length > 0, item.label);
    for (const code of item.iso2) {
      assert.match(code, /^[A-Z]{2}$/);
    }
  }
});

test('getOfficialVisaLinkItems — 중국·태국 도시 매칭 및 https 공식 URL', () => {
  const chinaCities = [
    ['harbin', '하얼빈', '중국'],
    ['shanghai', '상하이', '중국'],
    ['beijing', '베이징', '중국'],
  ];
  for (const [slug, name, country] of chinaCities) {
    const items = getOfficialVisaLinkItems({ slug, country, searchTarget: `${name} ${country}` });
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
    ['bangkok', '방콕', '태국'],
    ['khao-lak', '카오락', '태국'],
    ['phuket', '푸껫', '태국'],
  ];
  for (const [slug, name, country] of thailandCities) {
    const items = getOfficialVisaLinkItems({ slug, country, searchTarget: `${name} ${country}` });
    assert.ok(items.some((item) => item.url === 'https://tdac.immigration.go.th/'), name);
    assert.ok(items.some((item) => item.url === 'https://www.thaievisa.go.th/'), name);
    for (const item of items) {
      assert.match(item.url, /^https:\/\//);
      assert.equal(isOfficialGovernmentHostname(new URL(item.url).hostname), true, item.url);
    }
  }
});

test('getOfficialVisaLinkItems — 오매핑 6건 (국가 ISO2 기준)', () => {
  const chinaEmbassyUrl = 'https://kr.china-embassy.gov.cn/';
  const chinaPortalUrl = 'https://www.visaforchina.cn/';
  const indiaEvisaUrl = 'https://indianvisaonline.gov.in/evisa/';
  const ukEtaUrl = 'https://www.gov.uk/eta';
  const kEtaUrl = 'https://www.k-eta.go.kr/';
  const thTdacUrl = 'https://tdac.immigration.go.th/';
  const nzEtaUrl = 'https://nzeta.immigration.govt.nz/';
  const auEtaHost = 'immi.homeaffairs.gov.au';

  const assertNoUrls = (items, urls, label) => {
    for (const bad of urls) {
      assert.ok(!items.some((item) => item.url.includes(bad)), `${label}: ${bad}`);
    }
  };

  for (const slug of ['hong-kong', 'macau']) {
    const items = getOfficialVisaLinkItems({ slug, country: '중국' });
    assertNoUrls(items, [chinaEmbassyUrl, chinaPortalUrl], slug);
    assert.equal(resolveOfficialVisaDestinationIso2({ slug, country: '중국' }), slug === 'hong-kong' ? 'HK' : 'MO');
  }

  const diegoItems = getOfficialVisaLinkItems({
    slug: 'diego-garcia',
    country: '영국령 인도양 지역',
    countryEn: 'Indian Ocean',
  });
  assert.equal(diegoItems.length, 0);
  assert.equal(
    resolveOfficialVisaDestinationIso2({
      slug: 'diego-garcia',
      country: '영국령 인도양 지역',
    }),
    null,
  );
  assertNoUrls(diegoItems, [indiaEvisaUrl, ukEtaUrl], 'diego-garcia');

  for (const row of [
    { slug: 'ascension', country: '영국령 어센션 섬' },
    { slug: 'st-helena', country: '영국령 세인트 헬레나' },
  ]) {
    const items = getOfficialVisaLinkItems(row);
    assertNoUrls(items, [ukEtaUrl], row.slug);
    assert.equal(resolveOfficialVisaDestinationIso2(row), 'SH');
  }

  const domestic = [
    { slug: 'seoul', country: '한국' },
    { slug: 'busan', country: '한국' },
    { slug: 'jeju', country: '한국' },
    { slug: 'seogwipo', country: '한국' },
    { slug: 'chuncheon', country: '한국' },
    { slug: 'pyeongchang', country: '한국' },
    { slug: 'hwacheon', country: '한국' },
    { slug: 'yanggu', country: '한국' },
  ];
  for (const row of domestic) {
    const items = getOfficialVisaLinkItems(row);
    assertNoUrls(items, [kEtaUrl], row.slug);
    assert.equal(resolveOfficialVisaDestinationIso2(row), null);
  }

  const kohLipe = getOfficialVisaLinkItems({ slug: 'koh-lipe', country: '태국' });
  assert.equal(resolveOfficialVisaDestinationIso2({ slug: 'koh-lipe', country: '태국' }), 'TH');
  assert.ok(kohLipe.some((item) => item.url === thTdacUrl), 'koh-lipe → 태국 TDAC');

  const samoaAdvice =
    '아피아 직항이 없어 오클랜드(AKL)·피지 난디(NAN) 등으로 경유하는 경우 뉴질랜드 NZeTA·호주 ETA가 필요할 수 있습니다.';
  const samoaItems = getOfficialVisaLinkItems({
    slug: 'samoa',
    country: '사모아',
    advice: samoaAdvice,
  });
  assert.equal(resolveOfficialVisaDestinationIso2({ slug: 'samoa', country: '사모아' }), 'WS');
  assertNoUrls(samoaItems, [nzEtaUrl, auEtaHost], 'samoa-transit-advice');
});

test('getMultiLinks visa — categories.visa.url 반영·비공식·누락 시 0404 홈 fallback', () => {
  const location = { name: '남극 기지', country: '남극' };

  const fromStoredUrl = getMultiLinks({
    type: 'visa',
    data: { advice: '비자 안내', url: 'https://www.k-eta.go.kr/' },
    location,
  });
  assert.equal(fromStoredUrl.length, 1);
  assert.equal(fromStoredUrl[0].url, 'https://www.k-eta.go.kr/');

  const fromOfficialUrlField = getMultiLinks({
    type: 'visa',
    data: { advice: '비자', official_url: 'https://www.k-eta.go.kr/portguide/visaslipIndex.do' },
    location,
  });
  assert.equal(fromOfficialUrlField[0].url, 'https://www.k-eta.go.kr/portguide/visaslipIndex.do');

  const unsafe = getMultiLinks({
    type: 'visa',
    data: { advice: '비자', url: 'https://www.welcomenepal.com/' },
    location,
  });
  assert.equal(unsafe[0].url, 'https://www.0404.go.kr/');

  const missing = getMultiLinks({
    type: 'visa',
    data: { advice: '비자만 있음' },
    location,
  });
  assert.equal(missing[0].url, 'https://www.0404.go.kr/');
});

test('stripSingleAsteriskEmphasis — 단일 별표 제거·굵게 유지', () => {
  assert.equal(
    stripSingleAsteriskEmphasis('*출발 전 확인 권장.*'),
    '출발 전 확인 권장.',
  );
  assert.equal(stripSingleAsteriskEmphasis('**굵게** 유지'), '**굵게** 유지');
  assert.equal(
    stripSingleAsteriskEmphasis(
      '*출발 전 외교부 해외안전여행 확인 권장.* **필수**',
    ),
    '출발 전 외교부 해외안전여행 확인 권장. **필수**',
  );
});

test('gallery local-info entry — 단일 별표 원문 미노출', () => {
  const card = mapEssentialGuideToLocalInfoCard(
    { slug: 'hanoi', name: '하노이' },
    {
      categories: {
        visa: { advice: '*출발 전 외교부 해외안전여행 확인 권장.* **중요**' },
      },
    },
    { checkedAt: '2026-12-27' },
  );
  const entry = card.slots.find((slot) => slot.id === 'entry')?.value || '';
  assert.doesNotMatch(entry, /^\*출발/u);
  assert.match(entry, /출발 전 외교부 해외안전여행 확인 권장/);
  assert.match(entry, /\*\*중요\*\*/);
});