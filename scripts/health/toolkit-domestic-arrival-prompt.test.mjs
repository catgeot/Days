import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { buildToolkitPrompts } from '../../supabase/functions/_shared/toolkitPrompts.js';
import {
  isToolkitDomesticKoreaPlace,
  resolveToolkitDomesticArrivalAirport,
} from '../../supabase/functions/_shared/toolkitDomesticArrivalAirport.js';
import { resolveRentalAirport } from '../../src/utils/rentalAirportMatch.js';
import { buildCatalogToolkitInvokeBody } from '../../supabase/functions/_shared/plannerRefreshApply.js';

const ASOF = '2026-12-31';

const PLACES = [
  {
    slug: 'hwacheon',
    name: '화천',
    country: '대한민국',
    lat: 38.1063,
    lng: 127.7082,
    iata: 'ICN',
    officialKo: '인천국제공항',
  },
  {
    slug: 'chuncheon',
    name: '춘천',
    country: '대한민국',
    lat: 37.8811,
    lng: 127.7298,
    iata: 'ICN',
    officialKo: '인천국제공항',
  },
  {
    slug: 'jeju',
    name: '제주',
    country: '한국',
    lat: 33.4996,
    lng: 126.5312,
    iata: 'CJU',
    officialKo: '제주국제공항',
  },
  {
    slug: 'busan',
    name: '부산',
    country: '대한민국',
    lat: 35.1796,
    lng: 129.0756,
    iata: 'PUS',
    officialKo: '김해국제공항',
  },
  {
    slug: 'gyeongju',
    name: '경주',
    country: '대한민국',
    lat: 35.8562,
    lng: 129.2247,
    iata: 'PUS',
    officialKo: '김해국제공항',
  },
];

test('domestic arrival helper matches resolveRentalAirport for sample Korea places', () => {
  for (const place of PLACES) {
    const location = {
      slug: place.slug,
      name: place.name,
      country: place.country,
      lat: place.lat,
      lng: place.lng,
    };
    const rental = resolveRentalAirport(location);
    const toolkit = resolveToolkitDomesticArrivalAirport(location);
    assert.deepEqual(toolkit, { officialKo: place.officialKo, iata: place.iata }, place.slug);
    assert.equal(rental?.iata, place.iata, place.slug);
    assert.equal(rental?.officialKo, place.officialKo, place.slug);
    assert.deepEqual(toolkit, { officialKo: rental.officialKo, iata: rental.iata }, place.slug);
  }
});

test('overseas prompts stay unchanged when domesticArrival is omitted', () => {
  const before = buildToolkitPrompts('ko', '하얼빈', '', 'harbin', ASOF, null);
  const after = buildToolkitPrompts('ko', '하얼빈', '', 'harbin', ASOF, null, null);
  assert.equal(after.systemPrompt, before.systemPrompt);
  assert.equal(after.userPrompt, before.userPrompt);
  assert.doesNotMatch(before.systemPrompt, /국내 장소 · 상세 여정 첫날/);
  const en = buildToolkitPrompts('en', 'Harbin', '', 'harbin', ASOF);
  assert.doesNotMatch(en.systemPrompt, /Domestic place · first day of the detailed journey/);
});

test('domestic prompts add only the first-day two-branch block', () => {
  for (const place of PLACES.filter((row) => ['hwacheon', 'jeju', 'busan'].includes(row.slug))) {
    const overseas = buildToolkitPrompts('ko', place.name, '', place.slug, ASOF, null);
    const domestic = buildToolkitPrompts('ko', place.name, '', place.slug, ASOF, null, {
      officialKo: place.officialKo,
      iata: place.iata,
    });
    assert.equal(domestic.userPrompt, overseas.userPrompt);
    assert.match(domestic.systemPrompt, /국내 장소 · 상세 여정 첫날/);
    assert.match(domestic.systemPrompt, /국내 출발/);
    assert.match(domestic.systemPrompt, /해외 도착/);
    assert.match(domestic.systemPrompt, /서로 다른 출발점의 대안/);
    assert.match(domestic.systemPrompt, /연속 단계가 아닙니다/);
    assert.match(domestic.systemPrompt, /journey_timeline 본체는 하나의 기준\(국내 출발\)/);
    assert.match(domestic.systemPrompt, /해외 도착은 첫날에만, 본체와 분리된 대안 한 덩어리/);
    assert.match(domestic.systemPrompt, /한 줄에 「또는」으로 섞지 마세요/);
    assert.match(domestic.systemPrompt, /국제선 직항이 있으면 그 공항으로의 직항 도착을 먼저/);
    assert.match(domestic.systemPrompt, /인천 입국 후 환승은 보조/);
    assert.match(domestic.systemPrompt, /근거 없는 고유명은 넣지 마세요/);
    assert.match(domestic.systemPrompt, /춘천까지 열차·버스 후 시외버스/);
    assert.match(domestic.systemPrompt, new RegExp(`${place.officialKo} \\(${place.iata}\\)`));
    assert.match(domestic.systemPrompt, /기존 도착 공항\(예: ICN\)은 primary_arrival_airports_iata에서 비우지 않고 그대로 두시면 정확해요/);
    if (place.slug === 'jeju') {
      assert.match(domestic.systemPrompt, /별도 무사증 제도가 있는 곳\(예: 제주\)/);
      assert.match(domestic.systemPrompt, /무사증 제외국, K-ETA 필요 여부, 공식 출처/);
      assert.match(domestic.systemPrompt, /제외국은 국가 이름을 모두 적고/);
      assert.match(domestic.systemPrompt, /제주 직항이어도 K-ETA가 필요해요/);
      assert.match(domestic.systemPrompt, /제주 무사증만 해당하는 국가 국민은 K-ETA가 필요 없어요/);
      assert.match(overseas.systemPrompt, /별도 무사증 제도가 있는 곳\(예: 제주\)/);
    } else {
      assert.doesNotMatch(domestic.systemPrompt, /별도 무사증 제도가 있는 곳/);
      assert.doesNotMatch(domestic.systemPrompt, /제주 직항/);
      assert.doesNotMatch(domestic.systemPrompt, /제주 무사증/);
      assert.doesNotMatch(overseas.systemPrompt, /별도 무사증 제도가 있는 곳/);
    }
    const stripped = domestic.systemPrompt.replace(
      /\*\*\[국내 장소 · 상세 여정 첫날\]\*\*[\s\S]*?기존 도착 공항\(예: ICN\)은 primary_arrival_airports_iata에서 비우지 않고 그대로 두시면 정확해요\.\n/,
      '',
    );
    assert.equal(stripped, overseas.systemPrompt);
  }
});

test('english domestic prompt keeps alternatives, direct arrival, and unverified-name guard', () => {
  const domestic = buildToolkitPrompts('en', 'Jeju', '', 'jeju', ASOF, null, {
    officialKo: '제주국제공항',
    iata: 'CJU',
  });
  const overseas = buildToolkitPrompts('en', 'Harbin', '', 'harbin', ASOF);
  assert.match(domestic.systemPrompt, /alternatives from different starting points, not consecutive steps/);
  assert.match(domestic.systemPrompt, /journey_timeline body on one baseline: domestic departure/);
  assert.match(domestic.systemPrompt, /separate alternative block/);
  assert.match(domestic.systemPrompt, /direct arrival at that airport first/);
  assert.match(domestic.systemPrompt, /Do not mix both cases on one line with "or"/);
  assert.match(domestic.systemPrompt, /Do not invent unverified proper names/);
  assert.match(domestic.systemPrompt, /separate visa-waiver scheme \(for example Jeju\)/);
  assert.match(domestic.systemPrompt, /excluded nationalities, whether K-ETA is needed, and the official source/);
  assert.match(domestic.systemPrompt, /List every excluded country by name/);
  assert.match(
    domestic.systemPrompt,
    /Keeping existing arrival airports \(for example ICN\) in primary_arrival_airports_iata without emptying that array reads more accurately/,
  );
  assert.doesNotMatch(overseas.systemPrompt, /Domestic place · first day of the detailed journey/);
  assert.doesNotMatch(overseas.systemPrompt, /separate visa-waiver scheme/);
});

test('edge wires domestic arrival airport into buildToolkitPrompts', () => {
  const src = readFileSync(new URL('../../supabase/functions/update-place-toolkit/index.ts', import.meta.url), 'utf8');
  assert.match(src, /resolveToolkitDomesticArrivalAirport/);
  assert.match(src, /isToolkitDomesticKoreaPlace/);
  assert.match(src, /countryEntry,\s*domesticArrival,/);
  assert.match(src, /slugNorm \|\| slug \|\| canonicalPlaceId \|\| null/);
});

test('empty country still counts as domestic when slug is a korea origin city', () => {
  assert.equal(isToolkitDomesticKoreaPlace('대한민국'), true);
  assert.equal(isToolkitDomesticKoreaPlace('', null, 'hwacheon'), true);
  assert.equal(isToolkitDomesticKoreaPlace(null, null, 'chuncheon'), true);
  assert.equal(isToolkitDomesticKoreaPlace('', null, 'harbin'), false);
  assert.equal(isToolkitDomesticKoreaPlace('일본', null, 'hwacheon'), false);
});

test('periodic refresh catalog body for hwacheon can resolve ICN from slug geo SSOT', () => {
  const body = buildCatalogToolkitInvokeBody('hwacheon', undefined, 'ko');
  assert.equal(body.country, '');
  assert.equal(body.lat, undefined);
  assert.equal(body.lng, undefined);
  assert.equal(body.slug, 'hwacheon');
  assert.equal(isToolkitDomesticKoreaPlace(body.country, null, body.slug), true);
  assert.deepEqual(
    resolveToolkitDomesticArrivalAirport({
      slug: body.slug,
      name: body.locationName,
      country: body.country,
      lat: body.lat,
      lng: body.lng,
    }),
    { officialKo: '인천국제공항', iata: 'ICN' },
  );
});
